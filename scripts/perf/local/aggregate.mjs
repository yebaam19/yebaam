export function aggregate(rows, users) {
  const [first] = rows;
  const bounds = first.bucketBoundsMs;
  const counts = Array(bounds.length + 1).fill(0);
  for (const row of rows) {
    if (JSON.stringify(row.bucketBoundsMs) !== JSON.stringify(bounds) || row.bucketCounts.length !== counts.length ||
        row.bucketCounts.reduce((n, x) => n + x, 0) !== row.delivered) throw Error('Incompatible histograms');
    row.bucketCounts.forEach((n, i) => { counts[i] += n; });
  }
  const sum = field => rows.reduce((n, row) => n + row[field], 0);
  const percentile = q => {
    if (!sum('delivered')) return null;
    let cumulative = 0;
    const i = counts.findIndex(n => { cumulative += n; return cumulative >= Math.ceil(q * sum('delivered')); });
    return bounds[i] ?? 'over-' + bounds.at(-1);
  };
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
    upperBoundP50Ms: percentile(.5), upperBoundP95Ms: percentile(.95), upperBoundP99Ms: percentile(.99),
    bucketBoundsMs: bounds, bucketCounts: counts,
    generatorHealth: rows.map((row, i) => ({ shard: i + 1, users: row.users, rampMs: row.rampMs, p95Ms: row.p95Ms, ...row.generator })),
    ok: windowOk && healthy && sum('users') === users,
  };
}
