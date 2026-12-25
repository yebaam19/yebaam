#!/usr/bin/env bash
# Disposable Next routes and Supabase stack. Never sources the app's .env.local.
set -euo pipefail
umask 077
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cli="$(command -v "${SUPABASE_CLI:-supabase}")"
docker info >/dev/null
for port in 3431 54321 54322; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
    echo "Local port $port is already in use" >&2
    exit 1
  fi
done
lab="$(mktemp -d "${TMPDIR:-/tmp}/ybperfXXXXXXXX")"
stack="$lab/$(basename "$lab")"
mkdir "$stack" "$lab/app"
cd "$stack"
"$cli" init >/dev/null
# This disposable project provisions synthetic accounts through GoTrue's passwordless verification API.
node "$root/scripts/perf/local/lab-config.mjs" auth supabase
project="$(basename "$stack")"
db="supabase_db_$project"
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi
  (cd "$stack" && "$cli" stop --no-backup) > "$lab/stop.log" 2>&1 || true
  rm -f "$lab/manifest.json" "$lab/manifest.json.tmp" "$lab/status.env" "$lab/start.log" "$lab/seed-namespace"
}
trap cleanup EXIT
"$cli" start -x storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor >"$lab/start.log" 2>&1
"$cli" status -o env >"$lab/status.env"
docker exec -i "$db" psql -U postgres -v ON_ERROR_STOP=1 <"$root/scripts/perf/local/schema.sql" >/dev/null
docker exec -i "$db" psql -U postgres -v ON_ERROR_STOP=1 \
  <"$root/supabase/migrations/20261212213049_clear_my_conversation.sql" >/dev/null
quota_sql="$(node "$root/scripts/perf/local/lab-config.mjs" tenant)"
if [[ -n "$quota_sql" ]]; then
  # Before opening sockets, show the quotas actually applied to the disposable tenant.
  docker exec "$db" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -c "$quota_sql"
fi
if [[ "${LOCAL_SOCKET_LIMIT:-0}" -gt 7000 ]]; then
  # Each proxied WebSocket occupies both a downstream and an upstream connection.
  docker exec "supabase_kong_$project" sh -ec '
    sed -i -E "s/(worker_connections|worker_rlimit_nofile) [0-9]+;/\1 65536;/g" /usr/local/kong/nginx.conf
    /usr/local/openresty/nginx/sbin/nginx -t -p /usr/local/kong -c nginx.conf
    kill -HUP 1
  '
fi
cd "$lab"
node --env-file=status.env "$root/scripts/perf/local/seed.mjs" "$db"
if [[ "${LOCAL_FEED_RPS:-0}" -gt 0 ]]; then
  node "$root/scripts/perf/local/seed-feed.mjs"
fi
cd "$lab/app"
for path in package.json tsconfig.json src/app/api/auth/me/route.ts 'src/app/api/conversations/[id]/messages/route.ts' src/features/chat/constants.ts src/lib/server/{chat-crypto,chat-attachment-access}.ts src/utils/supabase/{server,claims,cookie-options}.ts; do
  mkdir -p "$(dirname "$path")"
  cp "$root/$path" "$path"
done
if [[ "${LOCAL_FEED_RPS:-0}" -gt 0 ]]; then
  mkdir -p src/app/api/posts/timeline
  cp "$root/src/app/api/posts/route.ts" src/app/api/posts/
  cp "$root/src/app/api/posts/timeline/route.ts" src/app/api/posts/timeline/
  ln -s "$root/src" source
  ln -s "$root/messages" messages
  node -e 'const t = require("./tsconfig.json"); t.compilerOptions.paths["@/*"] = ["./source/*"];
    t.include = ["src/**/*.ts", "next-env.d.ts", ".next/types/**/*.ts"];
    require("node:fs").writeFileSync("tsconfig.json", JSON.stringify(t))'
fi
ln -s "$root/node_modules" node_modules
source "$lab/status.env"
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$ANON_KEY"
export NEXT_TELEMETRY_DISABLED=1
CHAT_ENCRYPTION_KEY="$(openssl rand -base64 32)"
export CHAT_ENCRYPTION_KEY
node_modules/.bin/next build --webpack >"$lab/build.log" 2>&1
node_modules/.bin/next start -H 127.0.0.1 -p 3431 >"$lab/next.log" 2>&1 &
pid=$!
for _ in {1..60}; do
  if [[ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3431/api/auth/me)" == 401 ]]; then break; fi
  sleep 1
done
echo "Local measurements: $lab/results.jsonl"
node "$root/scripts/perf/local/cluster.mjs" "$lab/manifest.json" | tee "$lab/results.jsonl"
