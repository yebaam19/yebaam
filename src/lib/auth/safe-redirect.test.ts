import { describe,expect,it } from 'vitest';
import { sanitizeRedirectPath } from './safe-redirect';

describe('sanitizeRedirectPath', () => {
  it('validates the first destination for repeated query parameters', () => {
    expect(sanitizeRedirectPath(['/friends', '/feed'])).toBe('/friends');
    expect(sanitizeRedirectPath(['', '/friends'])).toBe('/feed');
  });
  it('allows normal in-app paths', () => {
    expect(sanitizeRedirectPath('/feed')).toBe('/feed');
    expect(sanitizeRedirectPath('/familias?tab=mine')).toBe('/familias?tab=mine');
  });

  it('blocks protocol-relative and external redirects', () => {
    expect(sanitizeRedirectPath('//evil.com')).toBe('/feed');
    expect(sanitizeRedirectPath('https://evil.com')).toBe('/feed');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/feed');
  });

  it('falls back when redirect is missing or blank', () => {
    expect(sanitizeRedirectPath(null)).toBe('/feed');
    expect(sanitizeRedirectPath('')).toBe('/feed');
    expect(sanitizeRedirectPath('   ')).toBe('/feed');
  });

  it('uses a custom fallback', () => {
    expect(sanitizeRedirectPath('//evil.com', '/login')).toBe('/login');
  });
});

describe('approved destinations', () => {
  it.each(['/index.php', '/api/auth/session', '/login', '/auth/callback', '/_next/x', '/%2f%2fevil.com', '/feed/%5cevil', '/feed/%252e%252e/api'])('rejects %s', (path) => {
    expect(sanitizeRedirectPath(path, '/rejected')).toBe('/rejected');
  });
  it('keeps legitimate nested links and queries', () => {
    expect(sanitizeRedirectPath('/umbral?clave=synthetic#door')).toBe('/umbral?clave=synthetic#door');
    expect(sanitizeRedirectPath('/cities/synthetic/news')).toBe('/cities/synthetic/news');
  });
});

it.each(['/ellis', '/ellis.cano?tab=mascotas', '/user_name-1'])('preserves profile destination %s', (path) => {
  expect(sanitizeRedirectPath(path)).toBe(path);
});

it('keeps the normalized destination local to the app', () => {
  expect(sanitizeRedirectPath('/feed/..//perfil', '/login')).toBe('/login');
  expect(sanitizeRedirectPath('/', '/login')).toBe('/login');
});
