const production = new Set(['yebaam.com', 'www.yebaam.com', 'food.yebaam.com', 'hwppwxavvamnljfcanje.supabase.co']);

export function stagingOrigin(value) {
  const url = new URL(value);
  const host = url.hostname.replace(/\.$/, '');
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(host);
  if (value !== url.origin || production.has(host) || !(url.protocol === 'https:' || (loopback && url.protocol === 'http:'))) {
    throw new Error('Use a dedicated staging origin and Supabase project');
  }
  return url;
}

function assertToken(token, config, account) {
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    if (claims.iss === config.projectOrigin + '/auth/v1' && claims.sub === account.id &&
        Number.isFinite(claims.exp) && claims.exp * 1000 > Date.now()) return;
  } catch { /* Report without echoing any part of the session. */ }
  throw new Error('Session does not belong to the selected staging project and account, or it has expired');
}

export function sessionCookies(config, account) {
  const prefix = 'sb-' + new URL(config.projectOrigin).hostname.split('.')[0] + '-auth-token';
  const cookies = [];
  for (const part of account.cookie.split(';')) {
    const index = part.indexOf('=');
    const name = part.slice(0, index).trim();
    if (name !== prefix && !(name.startsWith(prefix + '.') && /^\d+$/.test(name.slice(prefix.length + 1)))) continue;
    cookies.push({ name, value: part.slice(index + 1).trim() });
  }
  try {
    const full = cookies.find(cookie => cookie.name === prefix);
    const chunks = cookies.sort((a, b) => Number(a.name.slice(prefix.length + 1)) - Number(b.name.slice(prefix.length + 1)));
    const encoded = decodeURIComponent(full?.value ?? chunks.map(cookie => cookie.value).join(''));
    const data = encoded.startsWith('base64-') ? Buffer.from(encoded.slice(7), 'base64url').toString() : encoded;
    assertToken(JSON.parse(data).access_token, config, account);
  } catch {
    throw new Error('Staging auth cookie does not match configured account and project, or it has expired');
  }
  return cookies;
}

export async function requestJson(config, path, account, body) {
  const res = await fetch(config.origin + path, {
    headers: { cookie: account.cookie, 'Content-Type': 'application/json' },
    redirect: 'error', method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

export async function verifiedSession(config, account) {
  const session = await requestJson(config, '/api/auth/me', account);
  if (session.user?.id !== account.id) throw new Error('Unexpected staging identity');
  assertToken(session.accessToken, config, account);
  return session;
}
