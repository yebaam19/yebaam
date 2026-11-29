import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('CHAT_ENCRYPTION_KEYS_RETIRED', '');
  vi.stubEnv('CHAT_ENCRYPTION_KEY_ID', 'fixture');
});

afterEach(() => vi.unstubAllEnvs());

it.each(['', 'invalid'])('refuses nonempty private text without a usable key', async key => {
  vi.stubEnv('CHAT_ENCRYPTION_KEY', key);
  const { encryptChatContent, decryptChatContent } = await import('@/lib/server/chat-crypto');
  expect(encryptChatContent('texto ficticio', 'room')).toBeNull();
  expect(encryptChatContent('', 'room')).toBe('');
  expect(decryptChatContent('texto histórico', 'room')).toBe('texto histórico');
});

it.each(['room', 'umbral:fixture'])('round trips user text in %s, including reserved prefixes', async scope => {
  vi.stubEnv('CHAT_ENCRYPTION_KEY', Buffer.alloc(32, 42).toString('base64'));
  const { encryptChatContent, decryptChatContent } = await import('@/lib/server/chat-crypto');
  const plain = 'enc:v1:texto ficticio';
  const encrypted = encryptChatContent(plain, scope);
  expect(encrypted).toMatch(/^enc:v1:fixture:/);
  expect(decryptChatContent(encrypted!, scope)).toBe(plain);
});
