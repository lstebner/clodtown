/**
 * Makes the icons for home screens and lists of apps, from the small one in index.html. Run it again when that changes.
 * It needs Chrome and Playwright, like scripts/shots.ts: npm i --no-save playwright && npm run icons
 */
import { mkdirSync, readFileSync } from 'node:fs';

const OUT = 'public/icons';
const svg = decodeURIComponent(readFileSync('index.html', 'utf8').match(/rel="icon" href="data:image\/svg\+xml,([^"]+)"/)![1]);
/** Phones cut these to a shape of their own, so the colour has to reach the corners. */
const whole = svg.replace(/ rx='\d+'/, '');

async function main() {
  const name = 'playwright', { chromium } = await import(/* @vite-ignore */ process.env.PLAYWRIGHT ?? name);
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' }), p = await browser.newPage();
  for (const [file, art, size] of [['icon-192', svg, 192], ['icon-512', svg, 512], ['maskable-512', whole, 512], ['apple-180', whole, 180]] as const) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art}`);
    await p.screenshot({ path: `${OUT}/${file}.png`, omitBackground: true });
  }
  await browser.close();
}
void main();
