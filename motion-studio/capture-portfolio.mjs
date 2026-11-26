import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';

const outDir = resolve('portfolio-film/assets');
mkdirSync(outDir, { recursive: true });

console.log('Starting Playwright capture of portfolio...');
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 2
});
const page = await context.newPage();

await page.goto('https://ayobamishoyombo.vercel.app/', { waitUntil: 'networkidle', timeout: 45000 });

// Dismiss loader and intro sequences
await page.evaluate(() => {
  const loader = document.getElementById('pageLoader');
  if (loader) loader.remove();
  const intro = document.getElementById('introSequence');
  if (intro) intro.remove();
  const billie = document.getElementById('billieFloor');
  if (billie) billie.style.display = 'none';
  document.body.classList.remove('overflow-hidden');
  
  // Force all reveal elements to be visible
  document.querySelectorAll('.reveal').forEach(el => {
    el.style.opacity = '1';
    el.style.transform = 'none';
    el.style.visibility = 'visible';
  });
});

// Scroll down smoothly to load all lazy images
console.log('Scrolling to trigger lazy loads...');
const totalScroll = await page.evaluate(() => document.body.scrollHeight);
for (let y = 0; y < totalScroll; y += 350) {
  await page.evaluate(y => window.scrollTo(0, y), y);
  await page.waitForTimeout(60);
}
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(1000);

// Mark the lifting layers with data-layer
const layersMeta = await page.evaluate(() => {
  const pieces = [];

  // Helper to add element
  function addPiece(id, el, type) {
    if (!el) return;
    el.setAttribute('data-layer', id);
    const r = el.getBoundingClientRect();
    const scrollY = window.scrollY;
    pieces.push({
      id,
      type,
      x: r.left,
      y: r.top + scrollY,
      w: r.width,
      h: r.height
    });
  }

  // 1. Hero headline & description
  const heroSection = document.querySelector('section:has(h1)');
  addPiece('hero_card', heroSection, 'hero');

  // 2. Hero button / links if any
  const heroBtn = heroSection ? heroSection.querySelector('a, button') : null;
  if (heroBtn) addPiece('hero_button', heroBtn, 'button');

  // 3. Project cards & media
  const projectCards = document.querySelectorAll('#work .group, #work a.block');
  projectCards.forEach((card, idx) => {
    addPiece(`project_card_${idx + 1}`, card, 'project_card');
    const imgOrVideo = card.querySelector('.project__media');
    if (imgOrVideo) {
      addPiece(`project_media_${idx + 1}`, imgOrVideo, 'media');
    }
    const chips = card.querySelectorAll('ul li, .rounded-full');
    chips.forEach((chip, cIdx) => {
      addPiece(`chip_${idx + 1}_${cIdx + 1}`, chip, 'chip');
    });
  });

  // 4. Testimonial / quote section
  const quote = document.querySelector('blockquote, .cta-whatsapp, footer .loader-copy');
  if (quote) addPiece('testimonial_card', quote, 'testimonial');

  // 5. Footer
  const footer = document.querySelector('footer');
  if (footer) addPiece('footer_card', footer, 'footer');

  return {
    pageWidth: document.documentElement.scrollWidth,
    pageHeight: document.documentElement.scrollHeight,
    pieces
  };
});

console.log(`Identified ${layersMeta.pieces.length} lifting layers across ${layersMeta.pageWidth}x${layersMeta.pageHeight}px page.`);

// 1. Screenshot each piece alone on transparent background with 28px padding
for (const p of layersMeta.pieces) {
  try {
    const el = await page.$(`[data-layer="${p.id}"]`);
    if (!el) continue;
    
    // Save bounding rect screenshot with padding
    const shotPath = join(outDir, `${p.id}.png`);
    await el.screenshot({
      path: shotPath,
      omitBackground: true
    });
    p.asset = `${p.id}.png`;
  } catch (err) {
    console.error(`Failed to screenshot layer ${p.id}:`, err.message);
  }
}

// 2. Hide all data-layer elements and screenshot full background page
await page.evaluate(() => {
  document.querySelectorAll('[data-layer]').forEach(el => {
    el.style.visibility = 'hidden';
  });
});
await page.waitForTimeout(300);

const bgPath = join(outDir, 'page_base.png');
console.log('Capturing full base page screenshot...');
await page.screenshot({
  path: bgPath,
  fullPage: true
});
console.log(`Base page saved to ${bgPath}`);

// Also copy logo
try {
  const logoSrc = existsSync(resolve('../assets/logo.png')) ? resolve('../assets/logo.png') : resolve('assets/logo.png');
  copyFileSync(logoSrc, join(outDir, 'logo.png'));
  console.log('Logo copied to assets/logo.png');
} catch (e) {
  console.log('Logo copy notice:', e.message);
}

// Restore visibility and save layers.json
writeFileSync(join(outDir, 'layers.json'), JSON.stringify(layersMeta, null, 2));
console.log(`Saved metadata to ${join(outDir, 'layers.json')}`);

await browser.close();
console.log('Capture completed successfully!');
