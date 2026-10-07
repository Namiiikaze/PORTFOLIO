#!/usr/bin/env node
// sfx.mjs — synthesized piano + foley → stereo 48kHz WAV (no deps)
// Usage: node sfx.mjs cues.json out.wav 31
import { readFileSync, writeFileSync } from 'fs'

const cuesPath = process.argv[2]
const outPath = process.argv[3] || 'out/score.wav'
const duration = parseFloat(process.argv[4] || '30')
const SR = 48000

function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12) }

function adsr(t, dur, a=0.01, d=0.12, s=0.45, r=0.6) {
  if (t < 0 || t > dur) return 0
  if (t < a) return t / a
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d)
  if (t < dur - r) return s
  return s * (1 - (t - (dur - r)) / r)
}

function writeWav(path, left, right, sr) {
  const n = left.length
  const header = Buffer.alloc(44)
  const dataBytes = n * 2 * 2
  header.write('RIFF', 0); header.writeUInt32LE(36 + dataBytes, 4); header.write('WAVE', 8)
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20)
  header.writeUInt16LE(2, 22); header.writeUInt32LE(sr, 24); header.writeUInt32LE(sr * 4, 28)
  header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34)
  header.write('data', 36); header.writeUInt32LE(dataBytes, 40)
  const buf = Buffer.alloc(44 + dataBytes)
  header.copy(buf, 0)
  let o = 44
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    buf.writeInt16LE(Math.round(l * 32767), o); o += 2
    buf.writeInt16LE(Math.round(r * 32767), o); o += 2
  }
  writeFileSync(path, buf)
}

let cuesData
try { cuesData = JSON.parse(readFileSync(cuesPath, 'utf8')) } catch { cuesData = { cues: [] } }
const cues = cuesData.cues || cuesData

const N = Math.ceil(duration * SR)
const L = new Float32Array(N)
const R = new Float32Array(N)

// Simple helper to add sample
function addAt(t, fn) {
  const start = Math.floor(t * SR)
  for (let i = 0; i < N - start; i++) {
    const tt = i / SR
    const { l, r } = fn(tt)
    if (l === 0 && r === 0 && tt > 4) break
    if (start + i >= 0 && start + i < N) { L[start+i] += l; R[start+i] += r }
  }
}

for (const c of cues) {
  if (c.type === 'chord' && c.notes) {
    for (const midi of c.notes) {
      const freq = midiToFreq(midi)
      const vel = c.vel ?? 0.5
      const dur = 2.2
      addAt(c.t, (tt) => {
        const env = adsr(tt, dur)
        if (env <= 0) return { l: 0, r: 0 }
        // soft piano: fundamental + 2 harmonics with decay
        const s = Math.sin(2*Math.PI*freq*tt)*0.65 + Math.sin(2*Math.PI*freq*2*tt)*0.22 + Math.sin(2*Math.PI*freq*3*tt)*0.1
        const v = s * env * vel * 0.35
        // slight stereo spread by midi
        const pan = ((midi % 7) / 6 - 0.5) * 0.5
        return { l: v * (1 - pan), r: v * (1 + pan) }
      })
    }
  } else if (c.type === 'click' || c.type === 'tick' || c.type === 'key') {
    addAt(c.t, (tt) => {
      if (tt > 0.08) return { l:0, r:0 }
      const env = Math.exp(-tt*90)
      const n = (Math.random()*2-1)*0.2
      const v = (Math.sin(2*Math.PI*2200*tt)*env*0.35 + n*env*0.2) * 0.4
      return { l:v, r:v }
    })
  } else if (c.type === 'pop' || c.type === 'thump') {
    addAt(c.t, (tt) => {
      if (tt > 0.25) return { l:0, r:0 }
      const env = Math.exp(-tt*14)
      const v = Math.sin(2*Math.PI*80*tt)*env*0.5 + Math.sin(2*Math.PI*160*tt)*env*0.2
      return { l:v*0.6, r:v*0.6 }
    })
  } else if (c.type === 'whoosh') {
    const dur = c.dur || 0.8
    addAt(c.t, (tt) => {
      if (tt > dur) return { l:0, r:0 }
      const env = Math.sin(Math.PI*tt/dur)
      const n = (Math.random()*2-1) * env * 0.25
      // highpass-ish
      return { l:n*0.5, r:n*0.5 }
    })
  } else if (c.type === 'riser') {
    const dur = c.dur || 1.5
    addAt(c.t, (tt) => {
      if (tt > dur) return { l:0, r:0 }
      const env = tt/dur
      const f = 120 + env*900
      const v = Math.sin(2*Math.PI*f*tt) * env * 0.18
      return { l:v, r:v }
    })
  } else if (c.type === 'chime') {
    const vel = c.vel ?? 0.5
    addAt(c.t, (tt) => {
      if (tt > 2.0) return { l:0, r:0 }
      const env = Math.exp(-tt*1.8)
      const f = 880
      const v = (Math.sin(2*Math.PI*f*tt)+Math.sin(2*Math.PI*f*1.5*tt)*0.3)*env*vel*0.25
      return { l:v, r:v }
    })
  }
}

// soft limiter
let peak = 0
for (let i=0;i<N;i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
if (peak > 0.92) { const g = 0.92/peak; for(let i=0;i<N;i++){ L[i]*=g; R[i]*=g } }

writeWav(outPath, L, R, SR)
console.log(`Wrote ${outPath} (${duration}s, ${SR}Hz, peak ${peak.toFixed(3)})`)
