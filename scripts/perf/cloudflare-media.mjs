// Read-only account snapshot. Supply an analytics token to include delivery totals.
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN');
const until = new Date();
const since = new Date(until.getTime() - 24 * 60 * 60 * 1000);
const api = 'https://api.cloudflare.com/client/v4';
const headers = { authorization: 'Bearer ' + token, 'content-type': 'application/json' };

async function read(url, body) {
  const res = await fetch(api + url, {
    method: body ? 'POST' : 'GET', headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  return { status: res.status, body: await res.json() };
}

const range = 'datetime_geq:' + JSON.stringify(since.toISOString()) + ',datetime_lt:' + JSON.stringify(until.toISOString());
const query = 'query { viewer { accounts(filter:{accountTag:' + JSON.stringify(account) + '}) {' +
  ' imagesHostedRequestsAdaptiveGroups(limit:100,filter:{' + range + '}) { count dimensions {cacheStatus httpStatus} }' +
  ' streamMinutesViewedAdaptiveGroups(limit:1,filter:{' + range + '}) { sum {minutesViewed} } } } }';
const [variants, analytics] = await Promise.all([
  read('/accounts/' + encodeURIComponent(account) + '/images/v1/variants'),
  read('/graphql', { query }),
]);
const groups = analytics.body.data?.viewer?.accounts?.[0];
console.log(JSON.stringify({
  fromUTC: since.toISOString(), untilUTC: until.toISOString(),
  variants: variants.body.success ? Object.values(variants.body.result.variants).map(v => ({ id: v.id, options: v.options })) : null,
  imagesByCacheAndStatus: groups?.imagesHostedRequestsAdaptiveGroups ?? null,
  streamMinutes: groups?.streamMinutesViewedAdaptiveGroups ?? null,
  errors: [...(variants.body.errors ?? []), ...(analytics.body.errors ?? [])].map(e => e.message),
}, null, 2));
if (!variants.body.success || !groups || analytics.body.errors?.length) process.exitCode = 1;
