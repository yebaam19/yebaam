// Read-only inventory and delivery totals. The optional analytics token stays local.
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const analyticsToken = process.env.CLOUDFLARE_ANALYTICS_TOKEN || token;
const bucket = process.env.R2_BUCKET;
if (!account || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN');
const days = process.argv.includes('--week') ? 7 : 1;
const until = new Date();
const since = new Date(until.getTime() - days * 24 * 60 * 60 * 1000);
const api = 'https://api.cloudflare.com/client/v4';
const accountPath = '/accounts/' + encodeURIComponent(account);

async function read(url, body) {
  const res = await fetch(api + url, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + (body ? analyticsToken : token), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  return res.json();
}

const range = `datetime_geq:"${since.toISOString()}",datetime_lt:"${until.toISOString()}"`;
const bucketRange = `${range},bucketName:${JSON.stringify(bucket)}`;
const query = `query { viewer { accounts(filter:{accountTag:${JSON.stringify(account)}}) {
  workersInvocationsAdaptive(limit:100,filter:{${range},scriptName:"yebaam-music-cache"}) {
    sum {requests errors} dimensions {status}
  }
  imagesHostedRequestsAdaptiveGroups(limit:100,filter:{${range}}) { count dimensions {cacheStatus httpStatus} }
  streamMinutesViewedAdaptiveGroups(limit:1,filter:{${range}}) { sum {minutesViewed} }
  ${bucket ? `
    r2OperationsAdaptiveGroups(limit:100,filter:{${bucketRange}}) { sum {requests} dimensions {actionType} }
    r2BandwidthUsageAdaptiveGroups(limit:1,filter:{${bucketRange}}) { sum {bytesUpload bytesDownload} }
  ` : ''}
} } }`;
const [variants, images, stream, analytics] = await Promise.all([
  read(accountPath + '/images/v1/variants'),
  read(accountPath + '/images/v1/stats'),
  read(accountPath + '/stream/storage-usage'),
  read('/graphql', { query }),
]);
const groups = analytics.data?.viewer?.accounts?.[0];
const errors = [variants, images, stream, analytics].flatMap(result => result.errors ?? []);
console.log(JSON.stringify({
  fromUTC: since.toISOString(), untilUTC: until.toISOString(),
  variants: variants.success ? Object.values(variants.result.variants).map(v => ({ id: v.id, options: v.options })) : null,
  imagesStored: images.result?.count ?? null,
  videoCount: stream.result?.videoCount ?? null,
  minutesStored: stream.result?.totalStorageMinutes ?? null,
  imagesByCacheAndStatus: groups?.imagesHostedRequestsAdaptiveGroups ?? null,
  streamMinutes: groups?.streamMinutesViewedAdaptiveGroups ?? null,
  musicWorker: groups?.workersInvocationsAdaptive ?? null,
  bucketOperations: groups?.r2OperationsAdaptiveGroups ?? null,
  bucketBandwidth: groups?.r2BandwidthUsageAdaptiveGroups ?? null,
  errors: errors.map(e => e.message),
}, null, 2));
if (!groups || errors.length) process.exitCode = 1;
