#!/usr/bin/env node
// Web encodes for the portfolio's Motion Design grid (sources in ~/Downloads/GRAPHICS DESIGN).
// node motion-studio/films/encode-motion-work.mjs
import ffmpegPath from 'ffmpeg-static'
import { spawnSync } from 'child_process'
import { existsSync, statSync } from 'fs'
import { join, resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { homedir } from 'os'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = join(homedir(), 'Downloads', 'GRAPHICS DESIGN')
const OUT = join(ROOT, 'assets', 'projects')
const ff = (args, label) => {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + label)
  const f = args[args.length - 1]
  console.log(label.padEnd(34), (statSync(f).size / 1048576).toFixed(1) + ' MB')
}
const H264 = (crf) => ['-c:v', 'libx264', '-crf', String(crf), '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const AAC = ['-c:a', 'aac', '-b:a', '128k', '-ar', '48000']

const cxOnly = process.argv.includes('--cx-only')
// FileFlowHQ launch film (16:9, keeps 60 fps)
if (!cxOnly) ff(['-i', join(SRC, 'FileFlowHQ-launch.mp4'), ...H264(23), ...AAC, join(OUT, 'fileflowhq-launch.mp4')], 'fileflowhq-launch.mp4')
if (!cxOnly) {
  ff(['-ss', '13', '-i', join(SRC, 'FileFlowHQ-launch.mp4'), '-frames:v', '1', '-vf', 'scale=1280:-1', '-q:v', '3', join(OUT, 'fileflowhq-launch.jpg')], 'fileflowhq-launch.jpg')
  // Design System Made Easy launch film (16:9, silent)
  ff(['-i', join(SRC, 'Launch-video-16-9.mp4'), '-an', ...H264(23), join(OUT, 'design-system-made-easy.mp4')], 'design-system-made-easy.mp4')
  ff(['-ss', '47', '-i', join(SRC, 'Launch-video-16-9.mp4'), '-frames:v', '1', '-vf', 'scale=1280:-1', '-q:v', '3', join(OUT, 'design-system-made-easy.jpg')], 'design-system-made-easy.jpg')
}

// CX Naija 3rd anniversary recap (9:16): full film with sound for the player (phone footage is grainy → CRF 28)…
const CX = join(SRC, 'CX 3RD ANNIVERSARY.mp4')
ff(['-i', CX, '-vf', 'scale=720:1280:flags=lanczos', '-r', '30', ...H264(28), ...AAC, join(OUT, 'cx-naija-3rd-anniversary.mp4')], 'cx-naija-3rd-anniversary.mp4')
// …and a light muted 16:9 card preview (first 24 s): the vertical film on a blurred fill of itself
ff(['-t', '24', '-i', CX, '-an', '-filter_complex',
  '[0:v]fps=30,split[a][b];[a]scale=960:-2,crop=960:540,gblur=sigma=24,eq=brightness=-0.12:saturation=0.9[bg];[b]scale=-2:510:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1',
  ...H264(29), join(OUT, 'cx-naija-3rd-anniversary-16x9.mp4')], 'cx-naija-3rd-anniversary-16x9.mp4')
ff(['-ss', '1.5', '-i', join(OUT, 'cx-naija-3rd-anniversary-16x9.mp4'), '-frames:v', '1', '-q:v', '3', join(OUT, 'cx-naija-3rd-anniversary.jpg')], 'cx-naija-3rd-anniversary.jpg')
console.log('done')
