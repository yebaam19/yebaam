// Run from the repository root with pnpm exec node scripts/measure-feed-media.mjs.
// Requires ffmpeg on PATH to generate the local MP4 fixture.
// Set CHROME_PATH when Chrome stable is not installed in the standard location.
import tailwind from '@tailwindcss/postcss'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import postcss from 'postcss'
import puppeteer from 'puppeteer-core'

const component = './src/app/(app)/feed/post/components/PostMedia'
const fixture = `
import { createRoot } from 'react-dom/client';
import PostMedia from '${component}';
const images = Array.from({length: 10}, (_, i) => ({id:'img'+i, type:'IMAGE', url:'/image/'+i}));
const videos = Array.from({length: 3}, (_, i) => ({id:'vid'+i, type:'VIDEO', url:'/video/'+i}));
const stream = { id:'stream', type:'VIDEO', url:'/stream.m3u8', streamUid:'local-test' };
createRoot(document.getElementById('root')).render(<>
  <PostMedia mediaFiles={images} lcpCandidate />
  <PostMedia mediaFiles={[...videos, stream]} />
</>);
`
const {
  outputFiles: [bundle],
} = await build({
  stdin: { contents: fixture, loader: 'tsx', resolveDir: process.cwd() },
  bundle: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' },
})
const styles = await postcss([tailwind()]).process(
  '@import "tailwindcss" source(none); @source "./src/app/(app)/feed/post/components"; @source "./src/components/media";',
  { from: 'feed-media-fixture.css' }
)
const png = readFileSync('public/yebaam.png')
const video = execFileSync('ffmpeg', [
  '-hide_banner',
  '-loglevel',
  'error',
  '-f',
  'lavfi',
  '-i',
  'color=c=blue:s=160x90:r=10:d=3',
  '-an',
  '-c:v',
  'libx264',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  'frag_keyframe+empty_moov',
  '-f',
  'mp4',
  'pipe:1',
])
const counts = { imageRequests: 0, imageBytes: 0, videoRequests: 0 }
const server = createServer((req, res) => {
  if (req.url.startsWith('/image/')) {
    counts.imageRequests++
    counts.imageBytes += png.length
    res.writeHead(200, { 'Content-Type': 'image/png' }).end(png)
  } else if (req.url.startsWith('/video/')) {
    counts.videoRequests++
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
    if (range) {
      const start = Number(range[1])
      const end = range[2] ? Math.min(Number(range[2]), video.length - 1) : video.length - 1
      res
        .writeHead(206, {
          'Accept-Ranges': 'bytes',
          'Content-Type': 'video/mp4',
          'Content-Range': `bytes ${start}-${end}/${video.length}`,
          'Content-Length': end - start + 1,
        })
        .end(video.subarray(start, end + 1))
    } else {
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': video.length }).end(video)
    }
  } else if (req.url === '/fixture.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' }).end(bundle.contents)
  } else if (req.url === '/') {
    // Representative card dimensions for native lazy-loading distances.
    res.setHeader('Content-Type', 'text/html')
    res.end(
      `<!doctype html><meta name="viewport" content="width=device-width"><style>${styles.css}</style><main id="root" style="max-width:590px"></main><script src="/fixture.js"></script>`
    )
  } else {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await puppeteer.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
  )
  const page = await browser.newPage()
  page.on('pageerror', (error) => console.error(error.message))
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  await page.setRequestInterception(true)
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname
    if (host === 'videodelivery.net') {
      void request.respond({ contentType: 'image/png', body: png })
    } else if (host === 'iframe.videodelivery.net') {
      void request.respond({ contentType: 'text/html', body: '<title>Test player</title>' })
    } else if (host === '127.0.0.1') {
      void request.continue()
    } else {
      void request.abort()
    }
  })
  await page.goto(`http://127.0.0.1:${server.address().port}`, { waitUntil: 'networkidle0' })
  // A quiet network can precede React mounting or the first lazy-image request.
  await page.waitForFunction(() => {
    const tiles = Array.from(document.querySelectorAll('.grid img')).slice(0, 6)
    return tiles.length === 6 && tiles.every(image => image.complete && image.naturalWidth > 0)
  })
  const beforeInteraction = {
    ...counts,
    galleryTiles: await page.$$eval('.grid img', (images) => images.length),
    streamPlayers: await page.$$eval('iframe', (frames) => frames.length),
  }
  await page.locator('.grid > :nth-child(6)').click()
  if (process.argv.includes('--check')) {
    const nextIsClickable = await page.$eval('button.right-4:not(.top-4)', (button) => {
      const rect = button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
    })
    assert.ok(nextIsClickable, 'El control siguiente debe recibir el toque sobre el visor')
  }
  for (let i = 0; i < 4; i++) {
    await page.locator('button.right-4:not(.top-4)').click()
  }
  await page.waitForFunction(() => {
    const tenth = document.querySelector('.fixed img[alt="Imagen 10"]')
    return tenth && tenth.complete && tenth.naturalWidth > 0
  })
  await page.locator('button.top-4').click()
  await page.$eval('video', (el) => el.play())
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0)
  await page.focus('[aria-label="Reproducir Video"]')
  await page.keyboard.press('Enter')
  await page.waitForSelector('iframe[src*="local-test"]')
  console.log(
    JSON.stringify(
      { beforeInteraction, tenthImageReached: true, legacyPlayback: true, streamMountedOnClick: true },
      null,
      2
    )
  )
  if (process.argv.includes('--check')) {
    assert.equal(beforeInteraction.galleryTiles, 6)
    assert.equal(beforeInteraction.imageRequests, 6)
    assert.equal(beforeInteraction.videoRequests, 0)
    assert.equal(beforeInteraction.streamPlayers, 0)
  }
} finally {
  if (browser) await browser.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
}
