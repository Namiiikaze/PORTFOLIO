import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'fs';
import { resolve, join, extname } from 'path';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const root = resolve('.');
const server = createServer((req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = resolve(join(root, '.' + urlPath));
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = join(filePath, 'index.html');
    }
    if (!existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found: ' + urlPath);
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime[extname(filePath)] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(readFileSync(filePath));
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

const port = await new Promise((res, rej) => {
  server.listen(0, '127.0.0.1', () => {
    res(server.address().port);
  });
  server.on('error', rej);
});

console.log(`Static server running on http://127.0.0.1:${port}`);

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--enable-gpu',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist'
  ]
});

const context = await browser.newContext({
  viewport: { width: 1440, height: 1152 },
  deviceScaleFactor: 1
});

const page = await context.newPage();
page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
page.on('pageerror', err => console.error('BROWSER PAGE ERROR:', err.message));

console.log('Navigating to film.html...');
await page.goto(`http://127.0.0.1:${port}/portfolio-film/film.html`, { waitUntil: 'load' });
await page.waitForTimeout(1500);

const hasSeek = await page.evaluate(() => typeof window.seek === 'function');
console.log('window.seek ready:', hasSeek);
if (!hasSeek) {
  console.error('window.seek is NOT defined!');
  await browser.close();
  server.close();
  process.exit(1);
}

const timestamps = [0.0, 1.6, 2.5, 5.0, 6.5, 9.3, 11.0];
const outDir = resolve('portfolio-film/stills');
mkdirSync(outDir, { recursive: true });

for (const t of timestamps) {
  console.log(`Capturing still at t=${t}s...`);
  await page.evaluate((val) => window.seek(val), t);
  await page.waitForTimeout(300);
  const outPath = join(outDir, `still-${t.toFixed(1)}s.png`);
  await page.screenshot({ path: outPath });
  console.log(`Saved: ${outPath}`);
}

await browser.close();
server.close();
console.log('All stills captured successfully!');
