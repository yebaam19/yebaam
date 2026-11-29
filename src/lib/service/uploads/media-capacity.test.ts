import { afterEach, expect, it, vi } from 'vitest';
import { UploadService } from '../upload.service';
import { createMediaUploads } from './media';
import type { UploadResult } from './types';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const files = Array.from({ length: 10 }, (_, i) => new File(['a'], String(i), { type: 'image/png' }));

it('limits an album to three active uploads and preserves order across completions', async () => {
  vi.useFakeTimers();
  const uploads = new UploadService();
  let active = 0;
  let peak = 0;
  vi.spyOn(uploads, 'uploadFile').mockImplementation(async (file) => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setTimeout(resolve, 20 - Number(file.name)));
    active--;
    return { fileName: file.name } as UploadResult;
  });
  const batch = uploads.uploadMultipleFiles(files);
  await vi.runAllTimersAsync();
  expect((await batch).map(result => result.fileName)).toEqual(files.map(file => file.name));
  expect(peak).toBe(3);
});

it('stops dispatching after an error and waits for active requests before retry', async () => {
  vi.useFakeTimers();
  const uploads = new UploadService();
  let finished = 0;
  const upload = vi.spyOn(uploads, 'uploadFile').mockImplementation(async file => {
    if (file === files[0]) throw new Error('signing failed');
    await new Promise(resolve => setTimeout(resolve, 100));
    finished++;
    return {} as UploadResult;
  });
  const failure = expect(uploads.uploadMultipleFiles(files)).rejects.toThrow('signing failed');
  await vi.runAllTimersAsync();
  await failure;
  expect(upload).toHaveBeenCalledTimes(3);
  expect(finished).toBe(2);
});

it('checks a two-minute transcode at most twelve times and returns the ready video', async () => {
  vi.useFakeTimers();
  const started = Date.now();
  let polls = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/video-url')) return Response.json({ data: { uid: 'video', uploadURL: '/direct' } });
    polls++;
    const readyToStream = Date.now() - started >= 120_000;
    return Response.json({ data: { state: readyToStream ? 'ready' : 'inprogress', readyToStream, duration: 5, thumbnail: '/poster' } });
  }));
  const upload = createMediaUploads(async () => {}).uploadVideo(new File(['a'], 'v', { type: 'video/mp4' }));
  await vi.runAllTimersAsync();
  await expect(upload).resolves.toMatchObject({ uid: 'video', readyToStream: true });
  expect(polls).toBe(11);
  expect(Date.now() - started).toBeLessThan(135_000);
});
