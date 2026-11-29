import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { configureAuth, quotaSql } from './lab-config.mjs';

for (const [name, source] of [
  ['config.jsonc', '{\n  // local fixture\n  "auth": { "rate_limit": {\n      "token_verifications": 30,\n      "web3": 30\n  }}\n}'],
  ['config.toml', '[auth.rate_limit]\n# local fixture\ntoken_verifications = 30\nweb3 = 30\n'],
]) {
  test('updates only the verification limit in ' + name + ' on repeated runs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ybperf-config-test-'));
    try {
      writeFileSync(join(dir, name), source);
      for (let i = 0; i < 2; i++) {
        assert.equal(configureAuth(dir), name);
        assert.equal(readFileSync(join(dir, name), 'utf8'), source.replace('30', '20000'));
      }
    } finally { rmSync(dir, { recursive: true }); }
  });
}
test('10k socket, join and event quotas are independent and limited to the disposable tenant', () => {
  assert.equal(quotaSql({}), '');
  const sql = quotaSql({ LOCAL_SOCKET_LIMIT:'10000', LOCAL_TENANT_JOINS_PER_SECOND:'300', LOCAL_TENANT_EVENTS_PER_SECOND:'1000' });
  assert.match(sql,/max_concurrent_users=10000, max_joins_per_second=300, max_events_per_second=1000 where external_id='realtime-dev'/);
  assert.throws(() => quotaSql({ LOCAL_SOCKET_LIMIT:'10001' }));
  assert.throws(() => quotaSql({ LOCAL_TENANT_EVENTS_PER_SECOND:'1000; drop table' }));
});
