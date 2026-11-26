#!/usr/bin/env node
// Rolla showreel build: prep media → render graphic cards → cut source clips on the bar grid → concat → mux.
// Run from anywhere:  node motion-studio/films/rolla-reel/build.mjs [--only-cards] [--skip-cards]
// Sources live in ~/Downloads/ROLLA VISUALS AND MOTION. Output → assets/Rolla/rolla-reel.mp4 (+ poster).

import { chromium } from 'playwright'
import ffmpegPath from 'ffmpeg-static'
import { spawn, spawnSync } from 'child_process'
import { once } from 'events'
import { createServer } from 'http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { dirname, extname, join, resolve } from 'path'
import { fileURLToPath } from 'url'
import { homedir } from 'os'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')                       // portfolio root (served)
const SRC = join(homedir(), 'Downloads', 'ROLLA VISUALS AND MOTION')
const WORK = join(HERE, 'work'); const MEDIA = join(HERE, 'media')
const OUT_DIR = join(ROOT, 'assets', 'Rolla'); const FLYER_DIR = join(OUT_DIR, 'flyers')
for (const d of [WORK, MEDIA, OUT_DIR, FLYER_DIR]) mkdirSync(d, { recursive: true })
const FF = ffmpegPath
const FPS = 30
const DUO_X = [700, 1220]                                    // keep in sync with cards.html
const has = f => process.argv.includes(f)
// --cards title,duo,caps  re-render only these cards · --segs 15,19  re-cut only these segments
const argList = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1].split(',') }
const onlyCards = argList('--cards'), onlySegs = argList('--segs')
const wantCard = n => !onlyCards || onlyCards.includes(n)

function ff(args, label) {
  const r = spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + label)
}

/* ---------- 1. media prep ---------- */
const FLYERS = {
  'send-money-globally': '01 · Send Money Globally in Seconds.png',
  'your-business-without-borders': '02 · Your Business, Without Borders.png',
  'for-solopreneurs': '03 · For Solopreneurs.png',
  'loved-by-global-users': '03 · Loved by Global Users.png',
  'ready-to-go-global': '04 · Download the app.png',
  'built-for-teams-hiring-globally': 'C · Built for teams that hire globally.png',
}
for (const [slug, file] of Object.entries(FLYERS)) {
  const out = join(FLYER_DIR, slug + '.jpg')
  if (!existsSync(out)) ff(['-i', join(SRC, file), '-vf', 'scale=1080:1350:flags=lanczos', '-q:v', '3', out], 'flyer ' + slug)
}
const board = join(MEDIA, 'storyboard.jpg')
if (!existsSync(board)) ff(['-i', join(SRC, 'Week 4 · Hire offshore with ROLLA · Storyboard.png'), '-vf', 'scale=2400:-1:flags=lanczos', '-q:v', '2', board], 'storyboard')

/* ---------- 2. timeline on the launch track's bar grid (123 BPM, 4/4) ---------- */
const BAR = 4 * 60 / 123
const T = b => (b === 0 ? 0 : 0.02 + b * BAR)
const F = b => Math.round(T(b) * FPS)
const END_T = 64.0                                          // music tail ends ≈ 64 s
const L = 'Rolla Launch Video.mp4', M3 = 'Rolla Motion 3.mp4', R7 = 'Rolla 7.mp4', LOGO = 'Rolla Motion.mp4'

// [fromBar, toBar, kind, source, sourceStart, caption]
const EDL = [
  [0, 2, 'card', 'title'],
  [2, 4, 'clip', L, 0.0, 'Launch film'],
  [4, 5, 'logo', LOGO, 0.9, 'Logo motion'],   // grid construction → black mark
  [5, 6, 'logo', LOGO, 9.2],                   // lit 3D mark
  [6, 8, 'clip', M3, 1.4, 'Social motion  ·  Your money, without borders'],
  [8, 9, 'clip', M3, 13.4],
  [9, 11, 'clip', L, 21.4, 'Launch film'],
  [11, 12, 'clip', L, 35.0],
  [12, 14, 'card', 'storyboard'],
  [14, 15, 'clip', R7, 1.6, 'Product film  ·  Hire offshore'],
  [15, 16, 'clip', R7, 10.0],
  [16, 18, 'clip', R7, 13.4],
  [18, 19, 'clip', R7, 27.0],
  [19, 20, 'clip', R7, 34.0],
  [20, 23, 'duo'],
  [23, 26, 'card', 'flyers'],
  [26, 27, 'clip', L, 49.6],
  [27, 28, 'clip', M3, 28.4],
  [28, 30, 'clip', L, 59.0],
  [30, null, 'card', 'end'],
]
const segFrames = e => (e[1] === null ? Math.round(END_T * FPS) : F(e[1])) - F(e[0])

/* ---------- 3. static server + card renderer ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png' }
const server = createServer((req, res) => {
  const p = resolve(join(ROOT, decodeURIComponent(req.url.split('?')[0])))
  if (!p.startsWith(ROOT) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/motion-studio/films/rolla-reel/cards.html`
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage()
page.on('pageerror', e => console.error('pageerror', e.message))

async function openCard(query) {
  await page.goto(`${base}?${query}`)
  await page.waitForFunction(() => window.ready === true || window.readyError, null, { timeout: 60000 })
  const err = await page.evaluate(() => window.readyError)
  if (err) throw new Error(err)
}
async function still(query, out, opts = {}) {
  await openCard(query)
  await page.screenshot({ path: out, omitBackground: !!opts.transparent, clip: opts.clip })
}
async function film(name, frames, out) {
  await openCard('card=' + name)
  const enc = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = 0; i < frames; i++) {
    await page.evaluate(t => window.seek(t), i / FPS)
    const buf = await page.screenshot({ type: 'png' })
    if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain')
  }
  enc.stdin.end(); const [code] = await once(enc, 'close')
  if (code !== 0) throw new Error('card encode failed ' + name)
  console.log(`  card ${name}: ${frames} frames`)
}

const caps = [...new Set(EDL.map(e => e[5]).filter(Boolean))]
const capFile = c => join(WORK, 'cap-' + caps.indexOf(c) + '.png')
if (!has('--skip-cards')) {
  console.log('Rendering cards…')
  for (const e of EDL) if (e[2] === 'card' && wantCard(e[3])) await film(e[3], segFrames(e), join(WORK, `card-${e[3]}.mp4`))
  if (wantCard('duo')) await still('card=duo', join(WORK, 'duo-bg.png'))
  if (wantCard('mask')) await still('card=mask', join(WORK, 'mask.png'), { clip: { x: 0, y: 0, width: 462, height: 820 } })
  if (wantCard('caps')) for (const c of caps) await still('card=cap&text=' + encodeURIComponent(c), capFile(c), { transparent: true })
}
await browser.close(); server.close()
if (has('--only-cards')) process.exit(0)

/* ---------- 4. cut segments ---------- */
console.log('Cutting segments…')
const NORM = `fps=${FPS},scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1`
const ENC = ['-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', String(FPS)]
const segs = []
EDL.forEach((e, i) => {
  const n = segFrames(e), dur = n / FPS, out = join(WORK, `seg-${String(i).padStart(2, '0')}.mp4`)
  const [, , kind, src, ss, cap] = e
  if (onlySegs && !onlySegs.includes(String(i)) && existsSync(out)) { segs.push(out); return }
  const inputs = [], chains = []
  if (kind === 'card') {
    inputs.push('-i', join(WORK, `card-${src}.mp4`)); chains.push(`[0:v]${NORM}[v]`)
  } else if (kind === 'clip') {
    inputs.push('-ss', String(ss), '-i', join(SRC, src)); chains.push(`[0:v]${NORM}[v]`)
  } else if (kind === 'logo') {
    // 1:1 logo film on a blurred fill of itself
    inputs.push('-ss', String(ss), '-i', join(SRC, src))
    chains.push(`[0:v]fps=${FPS},split[a][b];[a]scale=1920:1920,crop=1920:1080,gblur=sigma=45,eq=brightness=-0.05[bg];[b]scale=1000:1000:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]`)
  } else if (kind === 'duo') {
    inputs.push('-loop', '1', '-i', join(WORK, 'duo-bg.png'), '-ss', '1.6', '-i', join(SRC, 'Rolla 6.mp4'), '-ss', '0.4', '-i', join(SRC, 'ROLLA 5.mp4'), '-loop', '1', '-i', join(WORK, 'mask.png'))
    const rise = d => `'100+340*pow(min(1,max(0,1-(t-${d})/0.55)),3)'`
    chains.push(
      `[1:v]fps=${FPS},scale=462:820:flags=lanczos,setsar=1[v1]`, `[2:v]fps=${FPS},scale=462:820:flags=lanczos,setsar=1[v2]`,
      `[3:v]format=gray,split[m1][m2]`, `[v1][m1]alphamerge[a1]`, `[v2][m2]alphamerge[a2]`,
      `[0:v]fps=${FPS},format=yuv420p[bg]`, `[bg][a1]overlay=x=${DUO_X[0]}:y=${rise(0)}:eval=frame[t1]`, `[t1][a2]overlay=x=${DUO_X[1]}:y=${rise(0.12)}:eval=frame,setsar=1[v]`)
  }
  let label = '[v]'
  if (cap) {
    const k = inputs.filter(x => x === '-i').length
    inputs.push('-loop', '1', '-i', capFile(cap))
    const outAt = Math.min(2.3, dur - 0.4).toFixed(2)
    chains.push(`[${k}:v]format=rgba,fade=in:st=0.12:d=0.35:alpha=1,fade=out:st=${outAt}:d=0.35:alpha=1[cap]`, `[v][cap]overlay=0:0:shortest=1[vc]`)
    label = '[vc]'
  }
  chains.push(`${label}format=yuv420p[out]`)
  ff([...inputs, '-filter_complex', chains.join(';'), '-map', '[out]', '-frames:v', String(n), ...ENC, out], 'segment ' + i)
  segs.push(out)
  console.log(`  seg ${i} ${kind} ${src || ''} ${n}f (${dur.toFixed(2)}s)`)
})

/* ---------- 5. concat + music bed ---------- */
console.log('Final encode…')
const list = join(WORK, 'list.txt')
writeFileSync(list, segs.map(s => `file '${s.replace(/\\/g, '/')}'`).join('\n'))
const final = join(OUT_DIR, 'rolla-reel.mp4')
ff(['-f', 'concat', '-safe', '0', '-i', list, '-t', String(END_T), '-i', join(SRC, L),
  '-map', '0:v', '-map', '1:a',
  '-af', `loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.25,afade=t=out:st=${END_T - 2}:d=2`,
  '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', '-t', String(END_T), final], 'final')
ff(['-ss', String(T(15) + 1.2), '-i', final, '-frames:v', '1', '-vf', 'scale=1600:-1', '-q:v', '3', join(OUT_DIR, 'rolla-reel-poster.jpg')], 'poster')
console.log('Done →', final, (statSync(final).size / 1048576).toFixed(1) + ' MB')
