#!/usr/bin/env node
// render.mjs — frame-accurate renderer → MP4 or PNG still
// Usage: node render.mjs --html donum.html --w 1920 --h 1080 --fps 60 --sub 2 --dur 30 --out out/video.mp4
//        node render.mjs --html donum.html --w 1920 --h 1080 --fps 60 --frame 12.5 --png out/f.png

import { chromium } from 'playwright'
import { spawnSync, spawn } from 'child_process'
import { mkdirSync, existsSync, readFileSync, statSync } from 'fs'
import { dirname, resolve, join, extname, relative } from 'path'
import { fileURLToPath } from 'url'
import { createServer } from 'http'

let ffmpegPath = null
try { ffmpegPath = (await import('ffmpeg-static')).default } catch {}
if (!ffmpegPath) ffmpegPath = 'ffmpeg'

function findServeRoot(htmlPath) {
  let dir = dirname(resolve(htmlPath))
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, 'lib', 'motion.js'))) return dir
    if (existsSync(join(dir, 'motion-studio', 'lib', 'motion.js'))) return resolve(join(dir, 'motion-studio'))
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return dirname(resolve(htmlPath))
}

function startStatic(root, preferredPort = 0) {
  const mime = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2','.wav':'audio/wav','.mp4':'video/mp4' }
  const server = createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
      const safe = resolve(join(root, '.' + urlPath))
      if (!safe.startsWith(resolve(root))) { res.writeHead(403); res.end(); return }
      let filePath = safe
      try { if (statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html') } catch {}
      if (!existsSync(filePath)) { res.writeHead(404); res.end('not found: ' + urlPath); return }
      res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' })
      res.end(readFileSync(filePath))
    } catch (e) { res.writeHead(500); res.end(String(e)) }
  })
  return new Promise((resolveP, reject) => {
    server.listen(preferredPort, '127.0.0.1', () => {
      const addr = server.address()
      resolveP({ server, port: addr.port, root })
    })
    server.on('error', reject)
  })
}

function arg(name, fallback) {
  const i = process.argv.indexOf(name)
  return i !== -1 && process.argv[i+1] ? process.argv[i+1] : fallback
}
function hasArg(name){ return process.argv.includes(name) }

const html = arg('--html', 'templates/film.html')
const W = parseInt(arg('--w', '1920'), 10)
const H = parseInt(arg('--h', '1080'), 10)
const fps = parseInt(arg('--fps', '60'), 10)
const sub = parseInt(arg('--sub', '2'), 10) // motion blur subframes
const duration = parseFloat(arg('--dur', '30'))
const out = arg('--out', 'out/video.mp4')
const frameTime = arg('--frame', null)
const pngOut = arg('--png', null)

const htmlPath = resolve(html)
if (!existsSync(htmlPath)) {
  console.error(`HTML not found: ${htmlPath}`)
  process.exit(1)
}

const serveRoot = findServeRoot(htmlPath)
const { server: staticServer, port } = await startStatic(serveRoot)
const pageUrl = `http://127.0.0.1:${port}/${relative(serveRoot, htmlPath).replace(/\\/g,'/')}`
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const page = await context.newPage()
page.on('pageerror', e => console.error('pageerror:', e.message))
page.on('console', m => { if (m.type() === 'error') console.error('console error:', m.text().slice(0, 500)) })
await page.goto(pageUrl, { waitUntil: 'load' })
await page.waitForTimeout(800)
try { await page.waitForFunction(() => typeof window.seek === 'function', { timeout: 5000 }) } catch {}
// Check window.seek exists
const hasSeek = await page.evaluate(() => typeof window.seek === 'function')
if (!hasSeek) {
  const htmlSnippet = await page.content()
  console.error(htmlSnippet.slice(0, 900))
  try { staticServer.close() } catch {}
  await browser.close()
  throw new Error('window.seek(t) not found — ensure film module loads (serve root: ' + serveRoot + ', url: ' + pageUrl + ')')
}

if (frameTime !== null) {
  const t = parseFloat(frameTime)
  await page.evaluate((t) => window.seek(t), t)
  await page.waitForTimeout(100)
  const outPath = resolve(pngOut || `out/frame-${t}.png`)
  mkdirSync(dirname(outPath), { recursive: true })
  await page.screenshot({ path: outPath, fullPage: false })
  console.log(`Still → ${outPath} @ t=${t}s`)
  try { staticServer.close() } catch {}
  await browser.close()
  process.exit(0)
}

// Video render
const totalFrames = Math.ceil(duration * fps)
const tmpDir = resolve('out/.frames')
mkdirSync(tmpDir, { recursive: true })
mkdirSync(dirname(resolve(out)), { recursive: true })

console.log(`Rendering ${totalFrames} frames (${duration}s @ ${fps}fps, ${W}x${H}, sub=${sub}) → ${out}`)
console.log(`Using ffmpeg: ${ffmpegPath}`)

for (let f = 0; f < totalFrames; f++) {
  const t = f / fps
  // motion-blur tmix via subframes averaged in ffmpeg; here we just seek exact time
  // For sub>1 we could capture subframes and composite, but ffmpeg tmix handles it simpler if needed
  await page.evaluate((t) => window.seek(t), t)
  // small delay to let rAF settle
  await page.waitForTimeout(16)
  const framePath = join(tmpDir, String(f).padStart(6, '0') + '.png')
  await page.screenshot({ path: framePath, fullPage: false })
  if (f % 30 === 0) console.log(`  frame ${f}/${totalFrames} t=${t.toFixed(3)}s`)
}
try { staticServer.close() } catch {}
await browser.close()

// Encode with ffmpeg: yuv420p, CRF 16, + optional tmix for motion blur
const ffArgs = [
  '-y',
  '-framerate', String(fps),
  '-i', join(tmpDir, '%06d.png'),
]
if (sub > 1) {
  // tmix motion blur (averages N frames)
  ffArgs.push('-vf', `tmix=frames=${sub}:weights=1`)
}
ffArgs.push(
  '-c:v', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-crf', '16',
  '-preset', 'medium',
  resolve(out)
)

console.log(`Encoding: ${ffmpegPath} ${ffArgs.join(' ')}`)
const res = spawnSync(ffmpegPath, ffArgs, { stdio: 'inherit' })
if (res.status !== 0) {
  console.error('ffmpeg encode failed')
  process.exit(res.status || 1)
}
console.log(`Done → ${resolve(out)}`)
