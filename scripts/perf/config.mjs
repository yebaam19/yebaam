import { readFile } from 'node:fs/promises';

import { sessionCookies, stagingOrigin } from './staging-session.mjs';

export const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export async function readConfig(path) {
  const config = JSON.parse(await readFile(path, 'utf8'));
  if (config.environment !== 'staging') throw new Error('Use an isolated staging environment');
  stagingOrigin(config.origin);
  stagingOrigin(config.projectOrigin);
  const seenUsers = new Set();
  const seenThreads = new Set();
  for (const pair of config.pairs) {
    if (!uuid.test(pair.conversation) || seenThreads.has(pair.conversation) || pair.accounts?.length !== 2) {
      throw new Error('Each pair requires its own conversation and two accounts');
    }
    seenThreads.add(pair.conversation);
    for (const account of pair.accounts) {
      if (!uuid.test(account.id) || seenUsers.has(account.id) || !account.cookie) throw new Error('Invalid or repeated account');
      const others = account.otherConversations ?? [];
      if (!Array.isArray(others) || others.length >= 100 || others.some(id => typeof id !== 'string' || !uuid.test(id)) ||
          new Set([pair.conversation, ...others]).size !== others.length + 1) throw new Error('Invalid inbox filter');
      account.cookies = sessionCookies(config, account);
      account.cookie = account.cookies.map(({ name, value }) => name + '=' + value).join('; ');
      seenUsers.add(account.id);
    }
  }
  return config;
}
