#!/usr/bin/env node
// score.mjs — Donum score: F major, 96 BPM, progression F–Am–B♭–C
// Emits cues.json for sfx.mjs
import { writeFileSync, mkdirSync } from 'fs'

const BPM = 96
const secPerBeat = 60 / BPM
const secPerBar = secPerBeat * 4
const BARS = 12
const DURATION = BARS * secPerBar // ~30s at 96bpm would be 7.5 bars; use 12 = 30s exact? 4*60/96=2.5s/bar -> 12 bars = 30s

// F major scale degrees: F=0, G=2, A=4, Bb=5, C=7, D=9, E=11
const PROGRESSION = ['F', 'Am', 'Bb', 'C'] // each 3 bars
const CHORD_NOTES = {
  F:  [53, 57, 60], // F3 A3 C4
  Am: [57, 60, 64], // A3 C4 E4
  Bb: [58, 62, 65], // Bb3 D4 F4
  C:  [60, 64, 67], // C4 E4 G4
}

const cues = []
// Piano chord per bar downbeat
for (let bar = 0; bar < BARS; bar++) {
  const chord = PROGRESSION[Math.floor(bar / 3) % PROGRESSION.length]
  const t = bar * secPerBar
  cues.push({ t: +t.toFixed(4), type: 'chord', chord, notes: CHORD_NOTES[chord], vel: 0.55 })
}
// Foley accents
const foley = [
  { t: 1.2, type: 'click' },
  { t: 4.8, type: 'tick' },
  { t: 7.5, type: 'pop', vel: 0.6 },
  { t: 11.0, type: 'whoosh', dur: 0.9 },
  { t: 15.0, type: 'thump' },
  { t: 18.5, type: 'key' },
  { t: 22.0, type: 'riser', dur: 2.0 },
  { t: 24.5, type: 'chime' },
  { t: 28.0, type: 'chime', vel: 0.7 },
]
for (const f of foley) cues.push(f)
cues.sort((a, b) => a.t - b.t)

const out = { bpm: BPM, bars: BARS, duration: DURATION, progression: PROGRESSION, cues }
mkdirSync('out', { recursive: true })
writeFileSync('out/cues.json', JSON.stringify(out, null, 2))
console.log(`Wrote out/cues.json (${cues.length} cues, ${DURATION}s, ${BPM} BPM)`)
console.log(JSON.stringify(out, null, 2))
