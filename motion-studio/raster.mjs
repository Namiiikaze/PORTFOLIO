#!/usr/bin/env node
// raster.mjs — Figma screens → 3× PNGs (via Vite + Playwright)
import { chromium } from 'playwright'
import { mkdirSync } from 'fs'
import { spawn } from 'child_process'
import { resolve } from 'path'

const SCREENS = ['screens/index.html']
const OUT_DIR = 'out/screens'
const SCALE = 3

function waitForVite(url, timeout=15000){
  return new Promise((res,rej)=>{
    const start=Date.now()
    const iv=setInterval(async()=>{
      try{ const r=await fetch(url); if(r.ok){ clearInterval(iv); res()} }catch{}
      if(Date.now()-start>timeout){ clearInterval(iv); rej(new Error('Vite timeout'))}
    },300)
  })
}

mkdirSync(resolve(OUT_DIR),{recursive:true})
// start vite
const vite = spawn('npx',['vite','--host','0.0.0.0','--port','5174'],{cwd: resolve('.'), stdio:'pipe'})
await waitForVite('http://localhost:5174/')
console.log('Vite ready')

const browser=await chromium.launch({headless:true})
const ctx=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:SCALE})
const page=await ctx.newPage()
for(const s of SCREENS){
  const url=`http://localhost:5174/${s}`
  await page.goto(url,{waitUntil:'networkidle'})
  await page.waitForTimeout(800)
  const out=resolve(`${OUT_DIR}/${s.replace(/[^a-z0-9]/gi,'_')}.png`)
  await page.screenshot({path:out, fullPage:true})
  console.log(`Raster → ${out} @ ${SCALE}x`)
}
await browser.close()
vite.kill()
console.log('Done')
