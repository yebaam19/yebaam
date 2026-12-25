// One disposable database, no network, credentials, host mounts or production URLs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const migrations = '../../../supabase/migrations/';
const image = 'public.ecr.aws/supabase/postgres:17.12.0.002';
const docker = (args, input) => execFileSync('docker', args, {
  encoding: 'utf8', input, maxBuffer: 16 * 1024 * 1024,
}).trim();

const id = docker([
  'run', '--pull=never', '--network=none', '--user=postgres', '--cpus=4', '--memory=3g',
  '--shm-size=256m', '-d', '--entrypoint=sh', image, '-ec', 'exec sleep 1800',
]);
const run = (cmd, input) => docker(['exec', '-i', id, 'sh', '-ec', cmd], input);
const sql = input => run('psql -XAtq -h /tmp -U postgres -v ON_ERROR_STOP=1', input);
const cursor = "'2026-11-30 00:00:00+00', 'ffffffff-ffff-ffff-ffff-ffffffffffff'";
const viewers = [1, 50, 500];
const session = i => `set role authenticated; set request.jwt.claim.sub = '${sql(`select md5('user${i}')::uuid`)}';`;
const page = (name, before) => `select * from ${name}(21,${before})`;

function timed(query, settings = '') {
  const plan = JSON.parse(sql(`${session(2)} ${settings} explain (analyze, buffers, format json) ${query}`))[0];
  return { ms: plan['Execution Time'], blocks: plan.Plan['Shared Hit Blocks'] + plan.Plan['Shared Read Blocks'] };
}

function comparePages() {
  for (const [index, friends] of viewers.entries()) {
    for (const before of ['null,null', cursor]) {
      const results = ['baseline_page', 'get_timeline_posts_page'].map(name =>
        sql(`${session(index + 1)} select row_to_json(t) from (${page(name, before)}) t;`));
      assert.equal(results[1], results[0], `Timeline changed at ${friends} friends and cursor ${before}`);
      console.log({ friends, before, matched: results[0] ? results[0].split('\n').length : 0 });
    }
  }
}

function measure(label, query, clients, transactions, viewer = '2') {
  const script = `\\set viewer ${viewer}
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('user' || :viewer::int)::uuid::text,true);
${query};
commit;`;
  const output = run(`
    cd /tmp
    cat > /tmp/workload
    pgbench -h /tmp -U postgres -n --random-seed=42 -c ${clients} -j ${Math.min(clients, 4)} -t ${transactions} \
      -M prepared -f workload -l --log-prefix=${label} postgres > /tmp/summary
    grep '^tps =' /tmp/summary
    awk '{print $3}' ${label}.*
  `, script).split('\n');
  const tps = Number(output.shift().split(' ')[2]);
  const times = output.map(Number).sort((a, b) => a - b);
  assert.equal(times.length, clients * transactions);
  assert.ok(times.every(Number.isFinite) && tps > 0);
  const percentile = p => times[Math.ceil(p * times.length) - 1] / 1000;
  console.log(JSON.stringify({ label, clients, samples: times.length, tps,
    p50ms: percentile(0.50), p95ms: percentile(0.95), p99ms: percentile(0.99) }));
}

try {
  run(`initdb --no-locale --encoding=UTF8 --auth-local=trust -D /tmp/pgdata >/dev/null
    pg_ctl -D /tmp/pgdata -l /tmp/pg.log -o "-k /tmp -c listen_addresses='' -c max_connections=48 -c shared_buffers=512MB -c jit=off -c work_mem=8MB" -w start`);
  sql(read('../../../supabase/tests/timeline/schema.sql') +
    read(migrations + '20261011082601_add_timeline_cursor_pagination.sql') + read('feed-scale.sql'));
  console.log(sql(`select version(), pg_size_pretty(pg_database_size(current_database())),
    (select count(*) from actors), (select count(*) from posts), (select count(*) from friendships);`));

  const first = page('get_timeline_posts_page', 'null,null');
  const deep = page('get_timeline_posts_page', cursor);
  console.log('Baseline', timed(first), timed(deep));
  measure('before', first, 4, 25);
  sql(`begin;
    alter function public.get_timeline_posts_page(integer,timestamptz,uuid) rename to baseline_page;
    ${read(migrations + '20261224233515_scale_feed_reads.sql')}
    ${read(migrations + '20261224235827_plan_suggestions_by_page_size.sql')}
    commit; analyze posts;`);
  comparePages();
  const suggestions = 'select * from get_suggested_posts(10, 0)';
  const excluded = sql(`${session(2)}
    select count(*), count(*) filter (where author_id in (
      select user_id from club_members where club_id = md5('large')::uuid
    )) from get_suggested_posts(10, 0)`);
  assert.equal(excluded, '10|0');
  const plans = [first, deep, suggestions].map(query => timed(query));
  plans.push(timed(suggestions, "set effective_cache_size = '128MB'; set work_mem = '4MB';"));
  console.log('Updated: first, deep, suggestions, suggestions with small cache estimate', ...plans);
  assert.ok(plans.every(plan => plan.blocks < 10000), 'Unexpectedly broad scan before load test');
  measure('after', first, 4, 25);
  measure('timeline', first, 8, 125);
  measure('deep', deep, 8, 125);
  measure('suggestions', suggestions, 8, 125);
  measure('large', first, 8, 125, '3');
  measure('mixed', first + ';\n' + suggestions, 8, 1250, 'random(1,100000)');
} finally {
  docker(['rm', '-fv', id]);
}
