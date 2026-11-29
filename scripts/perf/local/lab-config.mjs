import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function configureAuth(directory) {
  for (const [file, pattern] of [
    ['config.jsonc', /^(\s*"token_verifications"\s*:\s*)\d+/gm],
    ['config.toml', /^(\s*token_verifications\s*=\s*)\d+/gm],
  ]) {
    const path = join(directory, file);
    if (!existsSync(path)) continue;
    const source = readFileSync(path, 'utf8');
    if ([...source.matchAll(pattern)].length !== 1) throw Error('Expected one token_verifications setting in ' + file);
    writeFileSync(path, source.replace(pattern, (_, key) => key + '20000'));
    return file;
  }
  throw Error('Supabase init did not generate config.jsonc or config.toml');
}

export function quotaSql(env) {
  const values = [
    ['LOCAL_SOCKET_LIMIT', 'max_concurrent_users', 10000],
    ['LOCAL_TENANT_JOINS_PER_SECOND', 'max_joins_per_second', 10000],
    ['LOCAL_TENANT_EVENTS_PER_SECOND', 'max_events_per_second', 10000],
  ];
  const fields = [];
  for (const [name, field, max] of values) {
    const value = env[name];
    if (value === undefined || value === '') continue;
    if (!/^[1-9]\d{0,4}$/.test(value) || Number(value) > max) throw Error('Invalid ' + name);
    fields.push(field + '=' + value);
  }
  if (!fields.length) return '';
  const tenant = " where external_id='realtime-dev'";
  return 'do $lab$ begin update _realtime.tenants set ' + fields.join(', ') + tenant +
    "; if not found then raise exception 'Local Realtime tenant missing'; end if; end; $lab$; " +
    'select max_concurrent_users,max_joins_per_second,max_events_per_second from _realtime.tenants' + tenant + ';';
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv[2] === 'auth') configureAuth(process.argv[3]);
  else if (process.argv[2] === 'tenant') process.stdout.write(quotaSql(process.env));
  else throw Error('Expected auth or tenant');
}
