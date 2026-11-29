import { randomUUID } from 'node:crypto';

import { verifiedSession } from './staging-session.mjs';

export async function openSession(browser, config, account) {
  await verifiedSession(config, account);
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  // Host-only cookies keep the staging session off the media CDN.
  await page.setCookie(...account.cookies.map(cookie => ({ ...cookie, url: config.origin })));
  return page;
}

export async function exerciseMedia(page, config, measure) {
  await measure('postImageDecoded', async () => {
    await page.goto(config.origin + '/feed/post/' + config.imagePost, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(id => {
      const img = Array.from(document.images).find(el => el.src.includes(id) || el.currentSrc.includes(id));
      if (!img) return false;
      img.scrollIntoView({ block: 'center' });
      return img.complete && img.naturalWidth > 0 && img.decode().then(() => true);
    }, {}, config.imageId);
  });
  await page.goto(config.origin + '/feed/post/' + config.videoPost, { waitUntil: 'domcontentloaded' });
  const playButton = await page.waitForSelector('button:has(img[src*="' + config.videoUid + '"])');
  await measure('videoPlaybackStarted', async () => {
    await playButton.click();
    const frame = await page.waitForFrame(frame => frame.url().includes(config.videoUid));
    await frame.waitForFunction(() => Array.from(document.querySelectorAll('video')).some(
      video => !video.paused && video.readyState >= 2 && video.currentTime > 0,
    ));
  });
}

export async function openChat(page, config, pair, measure) {
  await measure('chatHistory', async () => {
    const messages = '/api/conversations/' + pair.conversation + '/messages';
    const [response] = await Promise.all([
      page.waitForResponse(res => new URL(res.url()).pathname === messages && res.request().method() === 'GET'),
      page.goto(config.origin + '/chat/' + pair.conversation, { waitUntil: 'domcontentloaded' }),
    ]);
    if (new URL(page.url()).origin !== config.origin || !response.ok() || !(await response.json()).success) throw new Error('History request failed');
    await page.waitForSelector('textarea[inputmode="text"]:enabled', { visible: true });
  });
}

export async function sendAndObserve(sender, receiver, pair, senderId, origin, measure) {
  const id = randomUUID();
  const message = 'YEBAAM-perf-' + id;
  await measure('chatDelivered', async () => {
    const sent = await measure('chatWrite', () => sender.evaluate(async ({ conversation, message, id, origin }) => {
      if (location.origin !== origin) throw new Error('Unexpected page origin');
      const response = await fetch('/api/conversations/' + conversation + '/messages', {
        method: 'POST', redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: message, clientMessageId: id }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || result.data?.id !== id) throw new Error('Send failed');
      return result.data.senderId;
    }, { conversation: pair.conversation, message, id, origin }));
    if (sent !== senderId) throw new Error('Sender mismatch');
    await receiver.waitForFunction(marker => document.body.innerText.includes(marker), { polling: 'mutation' }, message);
  });
}
