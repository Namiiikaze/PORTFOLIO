#!/usr/bin/env node
// contact.mjs — one still per beat → contact sheet for critique
import { chromium } from 'playwright'
import { readFileSync, existsSync, mkdirSync } from 'fs'
import { resolve } from 'path'

function arg(name, fallback){ const i=process.argv.indexOf(name); return i!==-1&&process.argv[i+1]?process.argv[i+1]:fallback }
const html = arg('--html', 'templates/film.html')
const beatsPath = arg('--beats', 'out/cues.json')
const out = arg('--out', 'out/contact.png')
const W = parseInt(arg('--w','1920'),10), H=parseInt(arg('--h','1080'),10)
const cols = parseInt(arg('--cols','4'),10)
const thumbW = parseInt(arg('--thumb','480'),10)

let beats=[]
try{
  const j=JSON.parse(readFileSync(beatsPath,'utf8'))
  beats = (j.beats||j.cues||[]).filter(b=>b.t!==undefined).map(b=>b.t)
  if(!beats.length && j.beats) beats=j.beats.map(b=>b.t)
}catch{ beats=[0,2.5,5,7.5,10,12.5,15,17.5,20,22.5,25,27.5] }
if(!beats.length) beats=[0,5,10,15,20,25]

const thumbH = Math.round(thumbW * H / W)
const rows = Math.ceil(beats.length / cols)

const htmlPath=resolve(html)
const browser=await chromium.launch({ headless:true })
const ctx=await browser.newContext({ viewport:{width:W,height:H}} )
const page=await ctx.newPage()
await page.goto('file://'+htmlPath,{waitUntil:'domcontentloaded'})
await page.waitForTimeout(400)

mkdirSync(resolve('out'),{recursive:true})
const thumbs=[]
for(const t of beats){
  await page.evaluate(t=>window.seek(t), t)
  await page.waitForTimeout(80)
  const buf=await page.screenshot({fullPage:false})
  thumbs.push({t, buf})
}
await browser.close()

// Compose contact sheet with node canvas-like via playwright again or sharp if available
// Fallback: save individual thumbs and log
import { writeFileSync } from 'fs'
for(let i=0;i<thumbs.length;i++){
  writeFileSync(resolve(`out/contact-${String(i).padStart(2,'0')}-t${thumbs[i].t.toFixed(2)}.png`), thumbs[i].buf)
}
console.log(`Wrote ${thumbs.length} contact stills → out/contact-*.png (beats: ${beats.map(t=>t.toFixed(2)).join(', ')})`)
console.log(`Tip: view out/contact-*.png together for critique. Full sheet composition needs 'sharp' (npm i sharp) — individual frames are ready.`)
