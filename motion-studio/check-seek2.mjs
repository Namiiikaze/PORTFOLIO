import { chromium } from 'playwright'
import { resolve } from 'path'
const htmlPath = resolve('motion-studio/donum.html')
const b = await chromium.launch({ headless: true })
const p = await b.newPage()
p.on('pageerror', e => console.log('pageerror:', e.message))
p.on('console', m => console.log(`console ${m.type()}:`, m.text().slice(0, 400)))
p.on('requestfailed', r => console.log('requestfailed', r.url(), r.failure()?.errorText))
await p.goto('file://' + htmlPath, { waitUntil: 'load' })
await p.waitForTimeout(2000)
console.log('seek type:', await p.evaluate(() => typeof window.seek))
console.log('inner:', (await p.content()).slice(0, 900))
await b.close()
