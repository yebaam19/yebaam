import { readConfig, uuid } from './config.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import process from 'node:process';
import puppeteer from 'puppeteer-core';
import { exerciseMedia, openChat, openSession, sendAndObserve } from './browser-journey.mjs';

const config = await readConfig(process.argv[2]);
if (![config.imagePost, config.videoPost].every(id => uuid.test(id)) ||
    ![config.imageId, config.videoUid].every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id))) {
  throw new Error('Invalid synthetic post or media identifier');
}
const stages = config.stages ?? [2];
const rounds = config.rounds ?? 3;
if (!Array.isArray(stages) || !stages.length || stages.length > 10 ||
    stages.some((n, i) => !Number.isInteger(n) || n < 2 || n % 2 || n > 20 || n > config.pairs.length * 2 || (i && n <= stages[i-1])) ||
    !Number.isInteger(rounds) || rounds < 1 || rounds > 30) throw new Error('Invalid stage or round count');
const budgets = config.p95Ms ?? {};
const metrics = ['postImageDecoded', 'videoPlaybackStarted', 'chatHistory', 'chatWrite', 'chatDelivered'];
if (Object.entries(budgets).some(([name, n]) => !metrics.includes(name) || !Number.isFinite(n) || n <= 0)) {
  throw new Error('Invalid p95 budget');
}

async function stage(users) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN, headless: true });
  const timings = Object.fromEntries(metrics.map(name => [name, []]));
  const failures = {};
  const measure = async (name, run) => {
    const start = performance.now();
    try {
      const value = await run();
      timings[name].push(Math.round(performance.now() - start));
      return value;
    } catch (error) {
      failures[name] = (failures[name] ?? 0) + 1;
      throw error;
    }
  };
  let phase = 'sessions';
  let terminalFailure = null;
  try {
    const pairs = config.pairs.slice(0, users / 2);
    const sessions = await Promise.all(pairs.map(pair => Promise.all(pair.accounts.map(account => openSession(browser, config, account)))));
    phase = 'media';
    await Promise.all(sessions.flat().map(page => exerciseMedia(page, config, measure)));
    phase = 'chat';
    await Promise.all(sessions.flatMap((pages, i) => pages.map(page => openChat(page, config, pairs[i], measure))));
    for (let i = 0; i < rounds; i++) {
      if (i) await delay(1000);
      const turn = i % 2;
      await Promise.all(pairs.map((pair, p) => sendAndObserve(sessions[p][turn], sessions[p][1 - turn], pair, pair.accounts[turn].id, config.origin, measure)));
    }
  } catch {
    terminalFailure = phase;
  } finally {
    await browser.close();
  }
  const summary = Object.fromEntries(Object.entries(timings).map(([name, values]) => {
    values.sort((a, b) => a - b);
    const percentile = n => values[Math.ceil(n * values.length) - 1] ?? null;
    return [name, { samples: values.length, p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), errors: failures[name] ?? 0 }];
  }));
  const overBudget = Object.keys(budgets).filter(name => summary[name].p95Ms > budgets[name]);
  const ok = !terminalFailure && !overBudget.length;
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), users, rounds, ok, terminalFailure, overBudget, summary }));
  return ok;
}

for (const users of stages) {
  if (!await stage(users)) { process.exitCode = 1; break; }
}
