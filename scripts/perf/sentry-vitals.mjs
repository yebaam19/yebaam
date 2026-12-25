// Aggregates only. Never print the DSN, event payloads, user IDs or arbitrary route names.
const { SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN, NEXT_PUBLIC_SENTRY_DSN } = process.env;
if (!SENTRY_ORG || !SENTRY_PROJECT || !SENTRY_AUTH_TOKEN) throw new Error('Missing Sentry project configuration');

async function read(path) {
  const res = await fetch('https://sentry.io/api/0/' + path, {
    headers: { Authorization: 'Bearer ' + SENTRY_AUTH_TOKEN },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Sentry returned HTTP ${res.status}`);
  return res.json();
}

const org = encodeURIComponent(SENTRY_ORG);
const project = await read(`projects/${org}/${encodeURIComponent(SENTRY_PROJECT)}/`);
if (NEXT_PUBLIC_SENTRY_DSN && new URL(NEXT_PUBLIC_SENTRY_DSN).pathname.split('/').at(-1) !== project.id) {
  throw new Error('Configured Sentry project differs from browser DSN');
}
const server = process.argv.includes('--server');
const routes = server
  ? ['GET /feed', 'GET /api/posts', 'GET /api/posts/timeline', 'GET /musica',
    'GET /musica/albumes/[slug]', 'GET /api/conversations/[id]/messages']
  : ['/feed', '/watch', '/musica'];
const params = new URLSearchParams({
  project: project.id,
  dataset: 'spans',
  environment: 'production',
  statsPeriod: '7d',
  query: `is_transaction:true transaction:${JSON.stringify(routes)}`,
});
params.append('field', 'transaction');
const metrics = server
  ? ['count()', 'p50(span.duration)', 'p95(span.duration)', 'p99(span.duration)']
  : ['lcp', 'inp', 'cls'].flatMap(metric => [`p75(measurements.${metric})`, `count(measurements.${metric})`]);
for (const metric of metrics) params.append('field', metric);
const { data } = await read(`organizations/${org}/events/?${params}`);
for (const route of routes) {
  const row = data.find(entry => entry.transaction === route);
  console.log(route, row ?? 'No measurements');
}
