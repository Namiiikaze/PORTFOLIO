import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync } from 'fs';
import { resolve, join, extname } from 'path';

const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

const root = resolve('.');
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = resolve(join(root, '.' + urlPath));
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
  if (existsSync(filePath)) {
    res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream' });
    res.end(readFileSync(filePath));
  } else {
    res.writeHead(404);
    res.end();
  }
});

const port = await new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
page.on('console', m => console.log('C:', m.text()));
page.on('pageerror', e => console.log('E:', e.message));

await page.goto(`http://127.0.0.1:${port}/portfolio-film/film.html`);
await page.waitForTimeout(1000);

const info = await page.evaluate(() => {
  window.seek(2.5);
  return {
    cameraPos: [window.__cam?.position?.x, window.__cam?.position?.y, window.__cam?.position?.z],
  };
});
console.log('Info:', info);

await browser.close();
server.close();
