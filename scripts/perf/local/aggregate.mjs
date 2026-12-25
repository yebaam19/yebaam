export function aggregate(rows, users) {
  const [first] = rows;
  const bounds = first.bucketBoundsMs;
  const sum = field => rows.reduce((n, row) => n + row[field], 0);
  function merge(field, samples) {
    const counts = Array(bounds.length + 1).fill(0);
    for (const row of rows) {
      if (JSON.stringify(row.bucketBoundsMs) !== JSON.stringify(bounds) || row[field].length !== counts.length ||
          row[field].reduce((n, x) => n + x, 0) !== row[samples]) throw Error('Incompatible histograms');
      row[field].forEach((n, i) => { counts[i] += n; });
    }
    const total = sum(samples);
    function percentile(q) {
      if (!total) return null;
      let cumulative = 0;
      const i = counts.findIndex(n => { cumulative += n; return cumulative >= Math.ceil(q * total); });
      return bounds[i] ?? 'over-' + bounds.at(-1);
    }
    return { total, counts, percentile };
  }
  const delivery = merge('bucketCounts', 'delivered');
  const http = merge('httpBucketCounts', 'confirmed');
  const scheduled = first.window.scheduledStart;
  const start = Math.max(...rows.map(row => row.window.actualStart));
  const end = Math.min(...rows.map(row => row.window.heldUntil));
  const expectedEnd = scheduled + first.seconds * 1000;
  const overlapMs = Math.max(0, end - start);
  const windowOk = rows.every(row => row.window.scheduledStart === scheduled && row.seconds === first.seconds)
    && end >= expectedEnd - 2 && overlapMs >= first.seconds * 1000 - 100;
  const healthy = rows.every(row => row.ok) && !sum('disconnects') && !sum('skippedSlots');
  return {
    timestamp: new Date().toISOString(), users, generators: rows.length, channels: sum('channels'),
    scheduledStartUtc: new Date(scheduled).toISOString(), commonStartUtc: new Date(start).toISOString(),
    commonEndUtc: new Date(end).toISOString(), overlapMs, requestedSeconds: first.seconds, windowOk,
    messagesPerSecond: sum('messagesPerSecond'), delivered: sum('delivered'), failed: sum('failed'),
    timeouts: sum('timeouts'), disconnects: sum('disconnects'), skippedSlots: sum('skippedSlots'),
    upperBoundP50Ms: delivery.percentile(.5), upperBoundP95Ms: delivery.percentile(.95), upperBoundP99Ms: delivery.percentile(.99),
    bucketBoundsMs: bounds, bucketCounts: delivery.counts,
    confirmed: http.total, httpBucketCounts: http.counts, httpUpperBoundP95Ms: http.percentile(.95),
    generatorHealth: rows.map((row, i) => ({ shard: i + 1, users: row.users, rampMs: row.rampMs, p95Ms: row.p95Ms, ...row.generator })),
    ok: windowOk && healthy && sum('users') === users,
  };
}
