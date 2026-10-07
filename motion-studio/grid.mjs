#!/usr/bin/env node
// grid.mjs — synthetic beat grid
// Usage: node grid.mjs --bpm 96 --bars 12 > beats.json
//        node grid.mjs --bpm 96 --bars 12 --beatsPerBar 4 --out beats.json

const args = process.argv.slice(2)
function getArg(name, fallback) {
  const i = args.indexOf(name)
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback
}

const bpm = parseFloat(getArg('--bpm', '96'))
const bars = parseInt(getArg('--bars', '12'), 10)
const beatsPerBar = parseInt(getArg('--beatsPerBar', '4'), 10)
const out = getArg('--out', null)

const secPerBeat = 60 / bpm
const totalBeats = bars * beatsPerBar

const beats = []
for (let i = 0; i < totalBeats; i++) {
  beats.push({
    t: +(i * secPerBeat).toFixed(6),
    beat: i,
    bar: Math.floor(i / beatsPerBar),
    downbeat: i % beatsPerBar === 0
  })
}

const result = { bpm, bars, beatsPerBar, secPerBeat, duration: totalBeats * secPerBeat, beats }
const json = JSON.stringify(result, null, 2)

if (out) {
  import('fs').then(({ writeFileSync }) => { writeFileSync(out, json); console.log(`Wrote ${out} (${beats.length} beats, ${result.duration.toFixed(2)}s)`) })
} else {
  console.log(json)
}
