import { describe, expect, it } from 'vitest';
import { DAY, Game, ISLANDS, SAVE_VERSION, STRUCTURES, buildWait, canBuyLand, cell, createState, daysShut, districtAt, districtCost, expectedVisitors, growsIn, index, isBeside, isKnown, landsSouth, outputOf, PLANS, seasonAt, seasonOf, siteWait, statusOf, type GameState, type Good, type Structure } from '../src/sim';
import { venueOpen } from '../src/sim/people';
import { place } from '../src/sim/util';
import { wishable } from '../src/sim/travel';

function north(seed = 5) {
  const g = new Game(createState(seed)); g.first.cash = 2e6; g.first.guide = undefined; g.first.rev++;
  expect(g.dispatch({ type: 'buyIsland', island: 'northern', name: 'Brr' }).ok).toBe(true);
  return { g, home: g.first, s: g.state };
}
function put(s: GameState, def: string, c: number, r: number, level = 1): Structure {
  s.owned[cell(c, r)] = true;
  const x = place(s, def, c, r); x.buildLeft = 0; x.level = level; s.rev++;
  return x;
}
/** The first block beside a mountain in the middle district. */
function foot(s: GameState) { for (let r = 0; r < 8; r++) for (let c = 6; c < 12; c++) if (isBeside(s, 'mountain', c, r) && !index(s).grid.has(cell(c, r)) && !s.wild.some((w) => w.cells.includes(cell(c, r)))) return { c, r }; throw new Error('no mountain'); }
const at = (s: GameState, day: number) => { s.time = day * DAY + 720; s.weather = 'clear'; s.weatherUntil = Infinity; s.rev++; };

describe('the northern island', () => {
  it('is more than twice the size of the volcano, and wider than it is tall', () => {
    const q = ISLANDS.northern, v = ISLANDS.volcanic;
    expect(q.cols * q.rows).toBeGreaterThanOrEqual(v.cols * v.rows * 2); expect(q.cols).toBeGreaterThan(q.rows); expect(q.districts).toHaveLength(3);
    expect(Math.max(...Object.values(ISLANDS).map((k) => k.price ?? 0))).toBe(q.price);
  });
  it('starts in the middle, with a district to buy on either side', () => {
    const { g, s } = north();
    expect(s.districts).toEqual(['home']); for (const [c, id] of [[0, 'west'], [5, 'west'], [6, 'home'], [11, 'home'], [12, 'east'], [17, 'east']] as const) expect(districtAt(s, c, 4)?.id).toBe(id);
    expect(landsSouth(s)).toBe(true); expect(landsSouth(g.first)).toBe(false);
    for (let k = 0; k < 9; k++) for (let r = 0; r < 8; r++) for (let c = 6; c < 12; c++) if (canBuyLand(s, c, r)) g.dispatch({ type: 'buyLand', c, r });
    for (const id of ['east', 'west']) { const cash = s.cash, cost = districtCost(s); expect(g.dispatch({ type: 'buyDistrict', id }), id).toMatchObject({ ok: true }); expect(s.cash).toBe(cash - cost); }
    expect(s.districts.sort()).toEqual(['east', 'home', 'west']); for (const c of [5, 12]) expect(Array.from({ length: 8 }, (_, r) => canBuyLand(s, c, r)), `column ${c}`).toContain(true);
  });
  it('has winter for half the year', () => {
    const { s, home } = north(), days = Array.from({ length: 48 }, (_, d) => seasonAt(s, d * DAY));
    expect(days.filter((k) => k === 'winter')).toHaveLength(24); expect(new Set(days).size).toBe(4);
    for (let d = 0; d < 48; d++) { expect(seasonAt(home, d * DAY)).toBe(seasonOf(d * DAY)); if (seasonOf(d * DAY) === 'winter') expect(days[d]).toBe('winter'); }
  });
  it('snows a lot more than at home', () => {
    const { g, home, s } = north(); let here = 0, there = 0;
    for (let i = 0; i < 24 * 48; i++) { g.step(60); here += +(s.weather === 'snow'); there += +(home.weather === 'snow'); }
    expect(here).toBeGreaterThan(there * 1.5);
  });
  it('grows cranberries, which nowhere else can', () => {
    const { s, home } = north();
    expect(s.crops).toContain('cranberry'); for (const k of ['mild', 'tropical', 'volcanic'] as const) expect(growsIn('cranberry', k)).toBe(false);
    expect(growsIn('cranberry', 'northern')).toBe(true); expect(growsIn('banana', 'northern')).toBe(false); expect(buildWait(home, 'farm')).toBeNull(); expect(buildWait(s, 'farm')).toBeNull();
  });
  it('is the only place to catch crab, which any town can serve', () => {
    const { s, home } = north(), x = put(s, 'crabber', 10, 7);
    expect(outputOf(x)).toBe('crab'); expect(siteWait(s, 'crabber', 9, 5)).toMatch(/by the sea/); expect(buildWait(home, 'crabber')).toBe('A crab dock only works up north.'); expect(buildWait(home, 'crabshack')).toBeNull();
    expect(wishable(home)).toContain('seafood'); expect(wishable(home)).not.toContain('ski');
  });
  it('brings what goes with it, and says nothing about the other islands', () => {
    const { s } = north(), known = (id: string) => isKnown(s, PLANS.find((p) => p.id === id)!);
    for (const id of ['port', 'bog', 'crabs', 'ski', 'roots']) expect(known(id), id).toBe(true);
    for (const id of ['tropics', 'resort', 'copper', 'springs', 'mining']) expect(known(id), id).toBe(false);
  });
  it('opens worlds from before it was there', () => {
    const { g } = north(), old = JSON.parse(g.save());
    for (const q of [old, ...old.world.isles]) { q.version = 17; for (const k of ['cranberry', 'crab']) { delete q.keep[k]; if (q.market) delete q.market[k]; } }
    const now = Game.load(JSON.stringify(old))!; expect(now.first.version).toBe(SAVE_VERSION);
    for (const s of now.towns) for (const k of ['cranberry', 'crab'] as Good[]) { expect(s.market[k]).toBe(1); expect(s.keep[k]).toBeGreaterThanOrEqual(0); }
  });
});

describe('the ski lodge', () => {
  const SUMMER = 14, WINTER = 36;
  it('has to be beside a mountain, which then has to stay', () => {
    const { g, s } = north(), { c, r } = foot(s);
    expect(siteWait(s, 'skilodge', c, r)).toBeNull(); expect(buildWait(s, 'skilodge')).toBeNull();
    put(s, 'skilodge', c, r); expect(buildWait(s, 'skilodge')).toMatch(/only have one/);
    const w = s.wild.find((q) => q.kind === 'mountain' && q.cells.some((i) => isBeside({ ...s, wild: [{ ...q, cells: [i] }] }, 'mountain', c, r)))!; const said: string[] = []; s.districts = ['home', 'west', 'east']; s.rev++;
    for (const i of [...w.cells]) { const k = (i % 20), y = Math.floor(i / 20) - 6, t = g.dispatch({ type: 'clearLand', c: k, r: y }); if (!t.ok) said.push(t.error); }
    expect(said.join(' ')).toMatch(/needs that mountain/); expect(isBeside(s, 'mountain', c, r)).toBe(true);
  });
  it('is open while there is snow, and all year at the top level', () => {
    const { s } = north(), { c, r } = foot(s), before = (at(s, WINTER), expectedVisitors(s)), x = put(s, 'skilodge', c, r);
    for (const [day, level, open] of [[WINTER, 1, true], [SUMMER, 1, false], [SUMMER, 2, false], [SUMMER, 3, true]] as const) {
      at(s, day); x.level = level; s.rev++;
      expect(daysShut(s, x) === 0, `level ${level} on day ${day}`).toBe(open);
      if (!open) { expect(venueOpen(s, x)).toBe(false); expect(statusOf(s, x)).toMatchObject({ short: 'no snow' }); expect(wishable(s)).not.toContain('ski'); }
    }
    at(s, WINTER); x.level = 1; s.rev++; expect(expectedVisitors(s)).toBeGreaterThan(before * 1.3); expect(wishable(s)).toContain('ski');
    at(s, SUMMER); const shut = expectedVisitors(s); delete s.structures[x.id]; s.rev++; expect(shut).toBeCloseTo(expectedVisitors(s));
    expect(STRUCTURES.skilodge.outdoor).toBeUndefined();
  });
});
