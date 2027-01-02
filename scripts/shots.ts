/**
 * Takes the screenshots in the manual, from a real town, and notes where everything was so that the numbers on them point at the right things.
 * It needs Chrome, a running `npm run dev`, and Playwright, which nothing else here uses: npm i --no-save playwright && npm run shots
 * Editing a file while it runs reloads the game and spoils the picture. ONLY=ring,land takes just those.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DAY, Game, canBuyLand, cellPos, createState, index, seasonOf, wildAt } from '../src/sim';
import { botTurn } from './bot';

const URL = process.argv[2] ?? 'http://localhost:5173/', OUT = 'src/manual/shots';
/** A young town, so that the pictures give away as little as possible of what comes later. */
function grow(seed: number, from: number, to: number) {
  const g = new Game(createState(seed, 'Foldham', 'fresh'));
  for (let m = 1; m <= to * DAY; m++) {
    g.step(); if (m % 60 === 0) botTurn(g);
    const s = g.state;
    if (s.time > from * DAY && s.time % DAY === 11 * 60 && s.weather === 'clear' && seasonOf(s.time) !== 'winter') return g;
  }
  throw new Error('No clear day. Try another seed.');
}
type Box = { x: number; y: number; width: number; height: number };
type Page = any; // eslint-disable-line @typescript-eslint/no-explicit-any

async function main() {
  const name = 'playwright', { chromium } = await import(/* @vite-ignore */ process.env.PLAYWRIGHT ?? name) as Page;
  mkdirSync(OUT, { recursive: true });
  type Marks = Record<string, { w: number; h: number; at: Record<string, [number, number]> }>;
  const marks = (): Marks => { try { return JSON.parse(readFileSync(`${OUT}/marks.json`, 'utf8')); } catch { return {}; } };
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
  const open = async (save: string, size: { width: number; height: number }, touch = false): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch }), p = await ctx.newPage();
    p.on('pageerror', (e: Error) => console.error(e.message));
    await p.addInitScript((json: string) => { localStorage.setItem('modtown-save', json); localStorage.setItem('modtown-slots', '{"last":1,"played":{"1":1}}'); }, save);
    await p.goto(URL); await p.waitForFunction(() => 'paper' in window, null, { timeout: 60000 }); await p.waitForTimeout(2500);
    return p;
  };
  const play = async (p: Page) => { await p.addStyleTag({ content: '.toasts, .ticker { display: none !important; }' }); await p.evaluate(() => { const w = window as Page; w.modtownSet({ title: null, leaving: null, speed: 0, toasts: [] }); }); await p.waitForTimeout(4500); };
  const put = async (p: Page, patch: object, wait = 1400) => { await p.evaluate((q: object) => { const w = window as Page; w.modtownSet({ selection: null, hand: null, board: null, dialog: null, placing: null, layer: null, toasts: [], ...q }); }, patch); await p.waitForTimeout(wait); };
  /** `clip` is a selector, several that should all be in the picture, or a box in pixels. `points` are the things to put numbers on: a selector, and where on it from 0 to 1. */
  const shoot = async (p: Page, file: string, clip: string | string[] | Box, points: Record<string, [string, number, number]> = {}, pad = 10, wide = 1000) => {
    const view = p.viewportSize(), sels = typeof clip === 'string' ? [clip] : Array.isArray(clip) ? clip : [], look = async (): Promise<Box[]> => (await Promise.all((await Promise.all(sels.map((q) => p.locator(q).all()))).flat().map((e: Page) => e.boundingBox()))).filter(Boolean);
    // Boards slide in and rings fold out, so wait for them to come to rest.
    let found = await look();
    for (let i = 0; i < 20; i++) { await p.waitForTimeout(350); const now = await look(), same = JSON.stringify(now) === JSON.stringify(found); found = now; if (same) break; }
    const r: Box = Array.isArray(clip) || typeof clip === 'string' ? (() => { const x = Math.min(...found.map((q) => q.x)), y = Math.min(...found.map((q) => q.y)); return { x, y, width: Math.max(...found.map((q) => q.x + q.width)) - x, height: Math.max(...found.map((q) => q.y + q.height)) - y }; })() : clip;
    const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad), box = { x, y, width: Math.min(view.width, r.x + r.width + pad) - x, height: Math.min(view.height, r.y + r.height + pad) - y };
    const at: Record<string, [number, number]> = {};
    for (const [k, [sel, fx, fy]] of Object.entries(points)) { const seen = (q: Box | null) => !!q && q.x + q.width * fx > box.x && q.x + q.width * fx < box.x + box.width && q.y + q.height * fy > box.y && q.y + q.height * fy < box.y + box.height; const q = (await Promise.all((await p.locator(sel).all()).map((e: Page) => e.boundingBox())) as (Box | null)[]).find(seen); if (!q) { console.warn(`${file}: nothing at ${sel}`); continue; } at[k] = [+(((q.x + q.width * fx - box.x) / box.width) * 100).toFixed(1), +(((q.y + q.height * fy - box.y) / box.height) * 100).toFixed(1)]; }
    const png: Buffer = await p.screenshot({ clip: box });
    // Chrome makes the smaller WebP files itself.
    const data: { url: string; w: number; h: number } = await p.evaluate(async ({ src, most }: { src: string; most: number }) => {
      const img = new Image(); img.src = src; await img.decode(); const k = Math.min(1, most / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return { url: c.toDataURL('image/webp', 0.82), w: c.width, h: c.height };
    }, { src: `data:image/png;base64,${png.toString('base64')}`, most: wide });
    const out = Buffer.from(data.url.split(',')[1], 'base64');
    writeFileSync(`${OUT}/${file}.webp`, out); writeFileSync(`${OUT}/marks.json`, `${JSON.stringify({ ...marks(), [file]: { w: data.w, h: data.h, at } }, null, 1)}\n`);
    console.log(`${file} ${data.w}x${data.h}, ${Math.round(out.length / 1024)} KB`);
  };

  const g = grow(4, 5, 20), json = g.save(), ix = index(g.state), find = (def: string) => ix.structures.find((x) => x.def === def && x.buildLeft <= 0)?.id;
  console.log(`Level ${g.state.level}: ${ix.structures.map((x) => x.def).join(' ')}`);
  const only = process.env.ONLY?.split(','), want = (f: string) => !only || only.includes(f);
  // The plans, the cover and the phone each open a window of their own.
  const alone = ['plans', 'cover', 'phone'], p = only?.every((f) => alone.includes(f)) ? null : await open(json, { width: 1280, height: 800 });
  if (want('title')) await shoot(p, 'title', { x: 0, y: 0, width: 1280, height: 800 }, { continue: ['.choices .strip >> nth=0', 0.96, 0.5], new: ['.choices .strip >> nth=1', 0.96, 0.5], load: ['.choices .strip >> nth=2', 0.96, 0.5] }, 0);
  if (p) await play(p);
  if (want('game')) { await put(p, {}, 2500); await shoot(p, 'game', { x: 0, y: 0, width: 1280, height: 800 }, { sign: ['.sign', 1, 0.55], money: ['.puck', 0.12, 0], knobs: ['.knobs', 0.1, 0], hammer: ['.hammer', 0.9, 0.15], speed: ['.speeds', 0.5, 0], zoom: ['.compass', 0, 0.5], tag: ['.tag.forest.loud', 0.5, 0], say: ['.bubble', 1, 0.5] }, 0, 1400); }
  if (want('hand')) { await put(p, { hand: 'homes' }); await shoot(p, 'hand', { x: 210, y: 340, width: 860, height: 460 }, {}, 0); }
  if (want('ring')) { const id = find('farm'); await put(p, { selection: { kind: 'structure', id }, act: 'look' }, 2500); await shoot(p, 'ring', ['.ring button', '.card-slip'], {}, 24, 1100); }
  if (want('person')) { const who = ix.people.find((q) => q.kind === 'resident' && q.friends.length && q.job)!.id; await put(p, { selection: { kind: 'person', id: who }, side: 'mood' }, 2200); await shoot(p, 'person', '.who-card'); }
  /** Empty land of some sort near the middle of town, for its price card. */
  const spot = (ok: (c: number, r: number) => boolean) => { let best = { c: 0, r: 0 }, near = Infinity; for (let i = 0; i < g.state.owned.length; i++) { const { c, r } = cellPos(i), d = Math.hypot(c - 5, r - 3); if (ok(c, r) && d < near) { near = d; best = { c, r }; } } return best; };
  const land = async (file: string, at: { c: number; r: number }) => { await put(p, {}, 300); await p.evaluate(({ c, r }: { c: number; r: number }) => { const w = window as Page; w.paper.goal = w.paper.fit(c - 2.2, r - 1.2, c + 3.2, r + 2.2); w.paper.wake(4000); }, at); await p.waitForTimeout(4000); await put(p, { selection: { kind: 'lot', ...at } }, 1500); await shoot(p, file, { x: 190, y: 160, width: 900, height: 430 }, {}, 0, 1000); };
  if (want('land')) await land('land', spot((c, r) => canBuyLand(g.state, c, r)));
  // The shore by the bridge, before anything that lives on it has been found.
  if (want('coast')) { await put(p, {}, 300); await p.evaluate(() => { const w = window as Page; w.paper.goal = w.paper.fit(-2.4, 1.6, 2, 4.4); w.paper.wake(4000); }); await p.waitForTimeout(4000); await shoot(p, 'coast', { x: 200, y: 170, width: 860, height: 400 }, {}, 0); }
  if (want('wild')) await land('wild', spot((c, r) => wildAt(g.state, c, r)?.kind === 'mountain'));
  for (const b of ['town', 'people', 'trade', 'bank']) if (want(b)) { await put(p, { board: b }); await shoot(p, b, '.board', {}, 6, 900); }
  // Very early on, when everything with a name on it is there to be chosen.
  if (want('plans')) { const e = await open(grow(4, 1.2, 6).save(), { width: 1280, height: 800 }); await play(e); await put(e, { dialog: 'plans', folders: ['shops'] }); await shoot(e, 'plans', 'dialog', {}, 6, 900); }
  // The cover: the town by itself, with everything that floats over it hidden.
  if (want('cover')) {
    const day = JSON.parse(json); day.rainbow = { from: day.time - 5, until: day.time + 190 }; day.scenes = [{ id: 99999, kind: 'cow', pos: { x: 2.35, y: 4 }, trip: { pts: [{ x: 2.35, y: 4 }, { x: 4, y: 4 }], len: 1.65, d: 0, speed: 0 }, until: day.time + 300 }];
    const c = await open(JSON.stringify(day), { width: 560, height: 800 }); await play(c); await put(c, {}); await c.addStyleTag({ content: 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }' }); await c.evaluate(() => { const w = window as Page, v = w.paper.view; w.paper.goal = null; Object.assign(v, { turn: 0.3, tilt: 0.6 }); Object.assign(v, w.paper.fit(1.2, 1.2, 4.6, 4.6)); v.z -= 11; w.paper.aim(); w.paper.wake(); }); await c.waitForTimeout(3500);
    // The game hangs the rainbow where a player would see it. Here it is bigger, to arch over the name.
    await c.evaluate(() => { const w = window as Page; w.paper.bow.group.scale.multiplyScalar(1.68); w.paper.wake(2000); }); await c.waitForTimeout(1500); await shoot(c, 'cover', { x: 0, y: 0, width: 560, height: 800 }, {}, 0, 1120);
  }
  if (want('phone')) { const q = await open(json, { width: 390, height: 780 }, true); await play(q); await put(q, {}, 2500); await shoot(q, 'phone', { x: 0, y: 0, width: 390, height: 780 }, { sign: ['.sign', 0.5, 1], money: ['.puck', 0, 0.9], hammer: ['.hammer', 0.1, 0.1], speed: ['.speed1', 0, 0.5], zoom: ['.compass', 0, 0.5], knobs: ['.knobs', 0.1, 0] }, 0, 640); }
  await browser.close();
}
await main();
