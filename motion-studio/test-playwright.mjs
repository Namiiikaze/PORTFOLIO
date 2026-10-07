import { chromium } from 'playwright'
const b = await chromium.launch({ headless: true })
console.log('playwright ok', await b.version())
await b.close()
console.log('browser launch OK')
