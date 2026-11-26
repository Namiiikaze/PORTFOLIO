import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'fs';
import { resolve, join, extname } from 'path';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';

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
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = resolve(join(root, '.' + urlPath));
    if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
    if (!existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
    res.end(readFileSync(filePath));
  } catch (e) {
    res.writeHead(500);
    res.end(String(e));
  }
});

const port = await new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const pageUrl = `http://127.0.0.1:${port}/portfolio-film/film.html`;

const W = 1440;
const H = 1152;
const fps = 60;
const duration = 14.5;
const totalFrames = Math.ceil(duration * fps); // 870 frames
const outFile = resolve('out/final.mp4');
const audioFile = resolve('out/score.wav');

mkdirSync(resolve('out'), { recursive: true });

const ffmpegExe = ffmpegStatic || 'ffmpeg';
const ffArgs = [
  '-y',
  '-f', 'image2pipe',
  '-framerate', String(fps),
  '-i', 'pipe:0'
];

if (existsSync(audioFile)) {
  ffArgs.push('-i', audioFile);
}

ffArgs.push(
  '-c:v', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-crf', '17',
  '-preset', 'veryfast'
);

if (existsSync(audioFile)) {
  ffArgs.push('-c:a', 'aac', '-b:a', '256k', '-shortest');
}

ffArgs.push(outFile);

console.log(`Starting ffmpeg direct pipe render: ${totalFrames} frames (${duration}s @ ${fps}fps)...`);
const ff = spawn(ffmpegExe, ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--enable-gpu',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist'
  ]
});

const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForTimeout(1000);

const hasSeek = await page.evaluate(() => typeof window.seek === 'function');
if (!hasSeek) throw new Error('window.seek not found');

const startTime = Date.now();

for (let f = 0; f < totalFrames; f++) {
  const t = f / fps;
  await page.evaluate((val) => window.seek(val), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
  
  if (!ff.stdin.write(buf)) {
    await new Promise(r => ff.stdin.once('drain', r));
  }

  if (f % 60 === 0 || f === totalFrames - 1) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const pct = ((f / totalFrames) * 100).toFixed(1);
    console.log(`Frame ${f}/${totalFrames} (${pct}%) — t=${t.toFixed(2)}s — elapsed ${elapsed}s`);
  }
}

ff.stdin.end();

await new Promise((resolveP, rejectP) => {
  ff.on('close', code => {
    if (code === 0) resolveP();
    else rejectP(new Error(`ffmpeg exited with code ${code}`));
  });
});

await browser.close();
server.close();

console.log(`\nRender complete! Saved: ${outFile}`);
