// Child side of the local coordinator. One outstanding request per generator.
import { setTimeout as delay } from 'node:timers/promises';

let pending;
let sequence = 0;
process.on('message', msg => {
  if (pending && msg?.id === pending.id) {
    pending.resolve(msg);
    pending = undefined;
  }
});
process.on('disconnect', () => process.exit(1));

function exchange(event) {
  if (pending || !process.connected) throw Error('Local coordinator unavailable');
  const reply = Promise.withResolvers();
  const id = ++sequence;
  pending = { ...reply, id };
  process.send({ event, id });
  return reply.promise;
}

export async function joinPermit() {
  await exchange('permit');
}

export async function holdBarrier() {
  const { startAt } = await exchange('ready');
  if (!Number.isSafeInteger(startAt)) throw Error('Missing common start time');
  const monotonicStart = performance.now() + startAt - Date.now();
  await delay(Math.max(0, monotonicStart - performance.now()));
  return { startAt, monotonicStart, actualStartAt: Date.now() };
}
