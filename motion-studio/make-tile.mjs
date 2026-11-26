import { chromium } from 'playwright';
import { resolve } from 'path';

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 256, height: 256 } });
const logoUrl = 'file://' + resolve('portfolio-film/assets/logo.png').replace(/\\/g, '/');

await p.setContent(`
  <!DOCTYPE html>
  <html>
  <head>
    <style>
      body {
        margin: 0;
        width: 256px;
        height: 256px;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .tile {
        width: 224px;
        height: 224px;
        background: #FFFFFF;
        border-radius: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.08);
      }
      .tile img {
        width: 170px;
        height: 170px;
        object-fit: contain;
        filter: invert(1);
      }
    </style>
  </head>
  <body>
    <div class="tile">
      <img src="${logoUrl}" alt="Logo" />
    </div>
  </body>
  </html>
`, { waitUntil: 'load' });

await p.waitForTimeout(300);
await p.screenshot({ path: 'portfolio-film/assets/logo_tile.png', omitBackground: true });
await b.close();
console.log('Successfully created portfolio-film/assets/logo_tile.png');
