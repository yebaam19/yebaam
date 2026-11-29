-- Run with psql against a local PostgreSQL instance. All rows are synthetic.
-- Models the database work of loading 50 messages with or without an exact total.
BEGIN;
CREATE TEMP TABLE history_benchmark (
  id bigint PRIMARY KEY,
  conversation_id bigint NOT NULL,
  created_at timestamptz NOT NULL,
  content text NOT NULL
);
INSERT INTO history_benchmark
SELECT n, 1 + (n % 2), timestamptz '2026-01-01' + n * interval '1 second',
       repeat('x', 120)
FROM generate_series(1, 200000) AS n;
CREATE INDEX ON history_benchmark (conversation_id, created_at DESC);
ANALYZE history_benchmark;

-- Warm both paths before comparing plans.
SELECT count(*) FROM history_benchmark WHERE conversation_id = 1;
SELECT id FROM history_benchmark WHERE conversation_id = 1 ORDER BY created_at DESC LIMIT 50;

-- Legacy page: data plus exact count on the same snapshot.
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT page.*, (SELECT count(*) FROM history_benchmark WHERE conversation_id = 1) AS total
FROM (
  SELECT id, created_at, content FROM history_benchmark
  WHERE conversation_id = 1 ORDER BY created_at DESC LIMIT 50
) AS page;

-- Recent page used by the chat page and floating bubble.
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT id, created_at, content FROM history_benchmark
WHERE conversation_id = 1 ORDER BY created_at DESC LIMIT 50;
ROLLBACK;
