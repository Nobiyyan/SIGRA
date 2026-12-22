import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const mode = process.argv[2] || 'stills'; // 'stills' | 'render'
const compUrl = 'file:///' + path.resolve('brag-output/composition/index.html').replace(/\\/g, '/');
const outDir = path.resolve(mode === 'stills' ? 'brag-output/work/stills' : 'brag-output/work/frames');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(compUrl, { waitUntil: 'load' });
await page.evaluate(() => document.fonts?.ready);

if (mode === 'stills') {
  const times = [
    ['s1-hook', 2.00],
    ['s2-map', 6.60],
    ['s3-fefo', 11.80],
    ['s4-cmd-before-click', 14.50],
    ['s4-cmd-settled', 16.20],
    ['s5-outro', 19.20],
  ];
  for (const [name, t] of times) {
    await page.evaluate((ts) => window.renderFrame(ts), t);
    await page.screenshot({ path: path.join(outDir, `${name}.png`), type: 'png' });
    console.log('Captured still:', name, `@ ${t}s`);
  }
} else {
  const fps = 30;
  const totalFrames = 600; // 20.0s
  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    await page.evaluate((ts) => window.renderFrame(ts), t);
    const fname = `frame_${String(f).padStart(4, '0')}.png`;
    await page.screenshot({ path: path.join(outDir, fname), type: 'png' });
    if (f % 100 === 0 || f === totalFrames - 1) {
      console.log(`Rendered ${f + 1}/${totalFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
  }
}

await browser.close();
