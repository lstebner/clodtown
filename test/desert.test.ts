import { describe, expect, it } from 'vitest';
import { DAY, Game, ISLANDS, PARCHED, PLANS, SAVE_VERSION, STRUCTURES, buildWait, byWater, cell, cellPos, createState, districtAt, growsIn, inMap, index, isBeside, isKnown, landRects, landSize, outputOf, powerShare, seasonAt, seaward, siteWait, type GameState, type Good, type Structure } from '../src/sim';
import { growthFactor } from '../src/sim/production';
import { place } from '../src/sim/util';
import { rim } from '../src/ui/outline';

function desert(seed = 5) {
  const g = new Game(createState(seed)); g.first.cash = 2e6; g.first.guide = undefined; g.first.rev++;
  expect(g.dispatch({ type: 'buyIsland', island: 'desert', name: 'Phew' }).ok).toBe(true);
  return { g, home: g.first, s: g.state };
}
function put(s: GameState, def: string, c: number, r: number, level = 1): Structure {
  s.owned[cell(c, r)] = true;
  const x = place(s, def, c, r); x.buildLeft = 0; x.level = level; s.rev++;
  return x;
}
const land = (s: GameState) => s.owned.map((_, i) => cellPos(i)).filter((p) => inMap(s, p.c, p.r));

describe('islands that are not rectangles', () => {
  const odd = Object.entries(ISLANDS).filter(([, q]) => q.shape);
  it('are drawn as they are described', () => {
    expect(odd.map(([id]) => id).sort()).toEqual(['desert', 'tropical']);
    for (const [id, q] of odd) { expect(q.shape, id).toHaveLength(q.rows); for (const l of q.shape!) expect(l).toMatch(new RegExp(`^[#.]{${q.cols}}$`)); expect(landSize(q)).toBe(land(createState(1, 'Here', 'fresh', id)).length); }
  });
  it('cover every block of land once, whole or one district at a time', () => {
    for (const [id, q] of Object.entries(ISLANDS)) {
      const s = createState(1, 'Here', 'fresh', id), count = (all: ReturnType<typeof landRects>) => all.reduce((n, k) => n + (k.c1 - k.c0) * (k.r1 - k.r0), 0);
      expect(count(landRects(s)), id).toBe(landSize(q)); expect(q.districts.reduce((n, d) => n + count(landRects(s, d)), 0), id).toBe(landSize(q)); if (!q.shape) expect(landRects(s)).toHaveLength(1);
    }
  });
  it('only put a pier where a ship can reach it', () => {
    for (const [id] of odd) {
      const s = createState(1, 'Here', 'fresh', id); let piers = 0, nooks = 0;
      for (const { c, r } of land(s)) {
        const w = seaward(s, c, r); if (!w) { if (byWater(s, c, r)) { nooks++; expect(siteWait(s, 'port', c, r)).toMatch(/room for a pier/); } continue; }
        piers++; expect(byWater(s, c, r)).toBe(true); for (let n = 1; n < 20; n++) expect(inMap(s, c + w.c * n, r + w.r * n), `${id} ${c},${r}`).toBe(false);
      }
      expect(piers, id).toBeGreaterThan(nooks * 3);
    }
  });
  it('keep the beach off the land', () => {
    for (const [id, q] of Object.entries(ISLANDS)) for (const out of [1.2, 4]) {
      const s = createState(1, 'Here', 'fresh', id), pts = rim(q, 10, out, 5);
      pts.forEach(({ from, at, to }, i) => { const next = pts[(i + 1) % pts.length].from; for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t, all = [[u * u * from[0] + 2 * u * t * at[0] + t * t * to[0], u * u * from[1] + 2 * u * t * at[1] + t * t * to[1]], [to[0] + (next[0] - to[0]) * t, to[1] + (next[1] - to[1]) * t]];
        // Rounding a corner that sticks out may take a sliver of it, but no more than the pavement's width.
        for (const [x, y] of all) for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (inMap(s, Math.floor(x / 10), Math.floor(y / 10))) expect(inMap(s, Math.floor((x + a) / 10), Math.floor((y + b) / 10)) && inMap(s, Math.floor((x - a) / 10), Math.floor((y - b) / 10)), `${id} ${x},${y}`).toBe(false); } });
    }
  });
});

describe('the desert island', () => {
  it('is taller than it is wide, broadest above the middle, and costs $600,000', () => {
    const q = ISLANDS.desert, wide = q.shape!.map((l) => [...l].filter((k) => k === '#').length), half = Math.floor(q.rows / 2), sum = (a: number[]) => a.reduce((n, k) => n + k, 0);
    expect(q.rows).toBeGreaterThan(q.cols); expect(q.price).toBe(600000); expect(sum(wide.slice(0, half))).toBeGreaterThan(sum(wide.slice(half)) * 1.3); expect(wide.at(-1)!).toBeLessThan(q.cols / 2); expect(landSize(q)).toBeGreaterThan(landSize(ISLANDS.volcanic) * 1.5);
  });
  it('has dunes in every district and an oasis near the pier, whatever the seed', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = createState(seed, 'Here', 'fresh', 'desert'), at = (kind: string) => s.wild.filter((w) => w.kind === kind).map((w) => districtAt(s, cellPos(w.cells[0]).c, cellPos(w.cells[0]).r)!.id);
      expect(at('lake'), `seed ${seed}`).toEqual(['home']); expect(new Set(at('dune')), `seed ${seed}`).toEqual(new Set(['home', 'east', 'south'])); expect(at('mountain')).toEqual([]);
    }
  });
  it('can be bought one district at a time', () => {
    const { g, s } = desert(); for (let k = 0; k < 14; k++) for (const p of land(s)) g.dispatch({ type: 'buyLand', ...p });
    for (const id of ['south', 'east']) expect(g.dispatch({ type: 'buyDistrict', id }), id).toMatchObject({ ok: true });
  });
  it('is hot all year, and hardly ever gets wet', () => {
    const { g, s } = desert(); let clear = 0, wet = 0; const n = 24 * 48;
    for (let i = 0; i < n; i++) { g.step(60); clear += +(s.weather === 'clear'); wet += +(s.weather === 'rain' || s.weather === 'storm' || s.weather === 'snow'); expect(seasonAt(s)).toBe('summer'); }
    expect(clear / n).toBeGreaterThan(0.75); expect(wet / n).toBeLessThan(0.06);
  });
  it('grows crops slowly until somebody waters them, apart from those that like it dry', () => {
    const { s } = desert(); s.time = 12 * 60; s.weather = 'clear'; s.rainedUntil = 0; const x = put(s, 'treefarm', 1, 0), of = (crop: Good) => { x.farm = { ...x.farm!, crop, harvests: 0, compost: false }; s.rev++; return growthFactor(s, x); };
    expect(of('almond')).toBeCloseTo(PARCHED); expect(of('date')).toBe(1);
    const w = put(s, 'water', 2, 0), p = index(s).people.find((q) => q.kind === 'resident')!; p.job = w.id; s.rev++; expect(of('almond')).toBe(1); expect(of('date')).toBe(1);
  });
  it('grows dates and rakes salt, which nowhere else can, and any town can make taffy', () => {
    const { s, home } = desert(); expect(s.crops).toEqual(expect.arrayContaining(['date', 'agave'])); for (const k of ['mild', 'tropical', 'volcanic', 'northern'] as const) expect(growsIn('date', k)).toBe(false);
    expect(outputOf(put(s, 'saltworks', 0, 1))).toBe('salt'); expect(buildWait(home, 'saltworks')).toBe('Salt Works only work in the desert.'); expect(buildWait(home, 'taffy')).toBeNull(); expect(buildWait(s, 'farm')).toBeNull(); expect(buildWait(s, 'treefarm')).toBeNull();
  });
  it('brings what goes with it, and says nothing about the other islands', () => {
    const { s } = desert(), known = (id: string) => isKnown(s, PLANS.find((p) => p.id === id)!);
    for (const id of ['port', 'dates', 'salt', 'suntower', 'rally', 'agave', 'water']) expect(known(id), id).toBe(true);
    for (const id of ['tropics', 'resort', 'copper', 'springs', 'mining', 'bog', 'crabs', 'ski']) expect(known(id), id).toBe(false);
  });
  it('lets a rally keep the dune beside it', () => {
    const { g, s } = desert(), w = s.wild.find((q) => q.kind === 'dune' && districtAt(s, cellPos(q.cells[0]).c, cellPos(q.cells[0]).r)!.id === 'home')!, spot = land(s).find((p) => districtAt(s, p.c, p.r)!.id === 'home' && isBeside(s, 'dune', p.c, p.r) && !s.wild.some((q) => q.cells.includes(cell(p.c, p.r))) && !index(s).grid.has(cell(p.c, p.r)))!;
    expect(siteWait(s, 'rally', spot.c, spot.r)).toBeNull(); put(s, 'rally', spot.c, spot.r); expect(buildWait(s, 'rally')).toMatch(/only have one/);
    const said: string[] = []; for (const i of [...w.cells]) { const t = g.dispatch({ type: 'clearLand', ...cellPos(i) }); if (!t.ok) said.push(t.error); } expect(said.join(' ')).toMatch(/needs that dune/); expect(isBeside(s, 'dune', spot.c, spot.r)).toBe(true);
  });
  it('makes power from the sun, and all night at the top level', () => {
    const { s } = desert(), x = put(s, 'suntower', 1, 1); s.weather = 'clear'; s.time = 12.5 * 60; expect(powerShare(s, x)).toBeGreaterThan(0.95);
    s.time = 60; expect(powerShare(s, x)).toBe(0); x.level = 3; expect(powerShare(s, x)).toBe(STRUCTURES.suntower.power!.night); const sun = put(s, 'solar', 2, 1, 3); expect(powerShare(s, sun)).toBe(0);
  });
  it('opens worlds from before it was there, with a smaller Coconut Cay', () => {
    const g = new Game(createState(5)); g.first.cash = 2e6; g.first.guide = undefined; expect(g.dispatch({ type: 'buyIsland', island: 'tropical', name: 'Old' }).ok).toBe(true);
    const old = JSON.parse(g.save()); for (const q of [old, ...old.world.isles]) { q.version = 18; for (const k of ['date', 'salt']) { delete q.keep[k]; if (q.market) delete q.market[k]; } }
    const now = Game.load(JSON.stringify(old))!; expect(now.first.version).toBe(SAVE_VERSION); for (const s of now.towns) for (const k of ['date', 'salt'] as Good[]) { expect(s.market[k]).toBe(1); expect(s.keep[k]).toBeGreaterThanOrEqual(0); }
    // All the land it ever had is still there: seven blocks by six.
    const s = now.towns[1]; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) expect(inMap(s, c, r)).toBe(true); now.step(DAY);
  });
});
