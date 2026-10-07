import { chromium } from 'playwright'
import { resolve } from 'path'
const htmlPath = resolve('motion-studio/donum.html')
const b = await chromium.launch({ headless: true })
const p = await b.newPage()
await p.goto('file://' + htmlPath, { waitUntil: 'load' })
await p.waitForTimeout(1500)
console.log('seek type:', await p.evaluate(() => typeof window.seek))
console.log('ready:', await p.evaluate(() => window.__ready))
const errs = []
p.on('pageerror', e => errs.push(e.message))
p.on('console', m => { if (m.type() === 'error') console.log('console error:', m.text()) })
await p.waitForTimeout(500)
if (errs.length) console.log('page errors:', errs)
await b.close()
console.log('done')
