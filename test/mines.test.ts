import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, CROPS, DAY, GOODS, Game, ISLANDS, PLANS, SAVE_VERSION, STRUCTURES, cell, cellPos, clearCost, createState, digsFor, growsIn, isBeside, isKnown, mysteries, outputOf, siteWait, statusOf, buildWait, wildAt, type GameState, type Good, type Structure } from '../src/sim';
import { makePerson, settle } from '../src/sim/people';
import { wishable } from '../src/sim/travel';
import { place } from '../src/sim/util';
import { answer } from '../src/ui/decks';
import { Model, type Sheet } from '../src/ui/paper-kit';
import { craterOf, foldVolcano } from '../src/ui/paper-land';
import { foldStructure } from '../src/ui/paper-models';
import { PITCH } from '../src/ui/paper-size';

/** A rich town with one small mountain at 5,2 and 6,2, and all of Old Town cleared round it. */
function hill() {
  const s = createState(4); s.cash = 1e6; s.guide = undefined; s.unlocked = Object.values(STRUCTURES).filter((d) => !d.parts).map((d) => d.id);
  s.wild = [{ kind: 'mountain', name: 'Bump', cells: [cell(5, 2), cell(6, 2)] }];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) if (!(r === 2 && (c === 5 || c === 6))) s.owned[cell(c, r)] = true;
  for (const x of Object.values(s.structures)) delete s.structures[x.id];
  s.rev++;
  return { g: new Game(s), s };
}
function volcano(seed = 5) {
  const g = new Game(createState(seed)); g.first.cash = 1e6; g.first.guide = undefined; g.first.rev++;
  expect(g.dispatch({ type: 'buyIsland', island: 'volcanic', name: 'Cinder' }).ok).toBe(true);
  return { g, home: g.first, s: g.state };
}
function put(s: GameState, def: string, c: number, r: number): Structure {
  s.owned[cell(c, r)] = true;
  const x = place(s, def, c, r); x.buildLeft = 0; s.rev++;
  return x;
}
/** Somebody in every job, who never leaves it. */
function hire(s: GameState, x: Structure) {
  const flats = put(s, 'skyscraper', 0, 1);
  for (let i = 0; i < x.slots; i++) { const p = makePerson(s, 'resident'); settle(s, p, flats); p.job = x.id; p.pinned = true; p.shift = 'early'; }
  s.rev++;
}

describe('mines', () => {
  it('have to be beside a mountain, corners included', () => {
    const { g, s } = hill();
    for (const [c, r] of [[4, 2], [5, 1], [7, 3], [4, 1]]) { expect(isBeside(s, 'mountain', c, r)).toBe(true); expect(siteWait(s, 'mine', c, r)).toBeNull(); }
    for (const [c, r] of [[3, 2], [5, 4], [8, 2]]) expect(siteWait(s, 'mine', c, r)).toBe('A mine has to be beside a mountain.');
    expect(g.dispatch({ type: 'build', def: 'mine', c: 3, r: 2 }).ok).toBe(false); expect(g.dispatch({ type: 'build', def: 'mine', c: 4, r: 2 }).ok).toBe(true);
    s.wild = [{ kind: 'lake', name: 'Wet', cells: [cell(5, 2)] }]; s.rev++; expect(siteWait(s, 'mine', 4, 2)).toMatch(/mountain/);
  });
  it('dig up stone, and never run out', () => {
    const { g, s } = hill(), x = put(s, 'mine', 4, 2); hire(s, x);
    expect(digsFor(s, STRUCTURES.mine).map((q) => q.good)).toEqual(['stone']); expect(outputOf(x)).toBe('stone');
    let most = 0; for (let i = 0; i < 24 * 4; i++) { g.step(60); most = Math.max(most, x.stock.stone ?? 0); }
    expect(most).toBeGreaterThan(STRUCTURES.mine.digs![0].min); expect(s.wild[0].cells).toHaveLength(2);
    x.stock.stone = STRUCTURES.mine.storage!; expect(statusOf(s, x).short).toBe('full');
    expect(g.dispatch({ type: 'setDig', id: x.id, good: 'gem' }).ok).toBe(false);
  });
  it('carry on through a storm', () => {
    const { g, s } = hill(), x = put(s, 'mine', 4, 2); hire(s, x);
    s.weather = 'storm'; s.weatherUntil = s.time + 9 * DAY; g.step(DAY);
    expect((x.stock.stone ?? 0) + x.progress).toBeGreaterThan(0);
  });
  it('keep hold of the mountain they are under', () => {
    const { g, s } = hill(), x = put(s, 'mine', 4, 2);
    expect(g.dispatch({ type: 'clearLand', c: 6, r: 2 }).ok).toBe(true);
    const no = g.dispatch({ type: 'clearLand', c: 5, r: 2 }); expect(no.ok).toBe(false); expect(!no.ok && no.error).toMatch(/still digging/);
    g.dispatch({ type: 'demolish', id: x.id }); expect(g.dispatch({ type: 'clearLand', c: 5, r: 2 }).ok).toBe(true);
  });
});

describe('the volcano', () => {
  it('stands in the middle of its island, and nobody can flatten it', () => {
    const { g, s } = volcano(), w = s.wild;
    expect(w.map((q) => q.kind)).toEqual(['volcano']); expect(w[0].cells).toHaveLength(4);
    w[0].cells.push(0); expect(ISLANDS.volcanic.wild![0].cells).toHaveLength(4); w[0].cells.pop();
    const { c, r } = cellPos(w[0].cells[0]); expect(wildAt(s, c, r)?.kind).toBe('volcano'); expect(clearCost(s, c, r)).toBe(Infinity);
    s.cash = 1e12; const no = g.dispatch({ type: 'clearLand', c, r }); expect(no.ok).toBe(false); expect(!no.ok && no.error).toContain(w[0].name);
  });
  it('has copper and gems under it, as well as stone', () => {
    const { g, s } = volcano(), x = put(s, 'mine', 3, 2);
    expect(digsFor(s, STRUCTURES.mine).map((q) => q.good)).toEqual(['stone', 'copper', 'gem']); expect(outputOf(x)).toBe('copper');
    expect(siteWait(s, 'mine', 0, 0)).toBe('A mine has to be beside a volcano.');
    x.stock.copper = 9; x.progress = 50;
    expect(g.dispatch({ type: 'setDig', id: x.id, good: 'copper' }).ok).toBe(true); expect(x.stock.copper).toBe(9);
    expect(g.dispatch({ type: 'setDig', id: x.id, good: 'gem' }).ok).toBe(true); expect(x.stock.copper).toBeUndefined(); expect(x.progress).toBe(0); expect(outputOf(x)).toBe('gem');
  });
  it('is the only place for hot springs', () => {
    const { home, s } = volcano();
    expect(buildWait(home, 'springs')).toBe('Hot Springs only work beside a volcano.'); expect(buildWait(s, 'springs')).toBeNull();
    expect(siteWait(s, 'springs', 3, 2)).toBeNull(); expect(siteWait(s, 'springs', 0, 2)).toBe('Hot Springs have to be beside a volcano.'); expect(buildWait(s, 'resort')).toMatch(/tropics/);
  });
  it('leaves no wishes elsewhere that only it could grant', () => {
    const { home, s } = volcano(); home.cash = s.cash = 1e6;
    expect(home.unlocked).toContain('springs');
    expect(wishable(home)).not.toContain('swim'); expect(wishable(s)).toContain('swim');
    // At home the way to a swim is the pool, however much there is to spend.
    expect(answer(home, 'want-swim')).toEqual({ plan: PLANS.find((p) => p.unlock?.includes('pool'))!.id }); expect(answer(s, 'want-swim')).toEqual({ card: 'springs' });
    home.unlocked = s.unlocked = [...home.unlocked, 'pool']; expect(answer(home, 'want-swim')).toEqual({ card: 'pool' });
  });
  it('can always grow something, and never offers a farm that could not', () => {
    const { s } = volcano();
    expect(buildWait(s, 'farm')).toBeNull(); const x = put(s, 'farm', 0, 2); expect(growsIn(x.farm!.crop, 'volcanic')).toBe(true);
    expect(s.crops).not.toContain('olive'); expect(buildWait(s, 'treefarm')).toMatch(/Nothing you know/);
    s.crops = [...s.crops, 'olive']; expect(buildWait(s, 'treefarm')).toBeNull();
  });
  it('is not given away beforehand', () => {
    const { s } = hill(), away = PLANS.filter((p) => p.isle).flatMap((p) => p.unlock ?? []); s.unlocked = s.unlocked.filter((u) => !away.includes(u) && u !== 'mine'); s.level = 40;
    for (const b of ['goods', 'shops', 'tourism'] as const) for (const m of mysteries(s, b)) for (const id of m.plans) expect(PLANS.find((p) => p.id === id)!.isle).toBeUndefined();
    const g = new Game(s); g.step(3 * DAY); for (const q of ['stone', 'gnome', 'copper', 'pots', 'gem'] as Good[]) expect(s.market[q], q).toBe(1);
    // A town without islands can still win everything there is to win, and no number lets on that there is more.
    const goal = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!.goal;
    expect(goal('plans')).toBe(PLANS.filter((p) => !p.isle).length); expect(goal('crops')).toBe(Object.values(CROPS).filter((c) => !c.climate).length); expect(goal('every')).toBe(PLANS.filter((p) => !p.isle).flatMap((p) => p.unlock ?? []).length);
  });
  it('brings what goes with it, and leaves the tropics a secret', () => {
    const { s } = volcano();
    for (const id of ['port', 'mining', 'copper', 'gems', 'springs', 'roots']) expect(isKnown(s, PLANS.find((p) => p.id === id)!), id).toBe(true);
    for (const id of ['tropics', 'resort']) expect(isKnown(s, PLANS.find((p) => p.id === id)!), id).toBe(false);
  });
  it('opens worlds from before there were mines', () => {
    const { g } = volcano(), old = JSON.parse(g.save()), fresh = ['stone', 'gnome', 'copper', 'pots', 'gem'];
    for (const q of [old, ...old.world.isles]) { q.version = 16; for (const k of fresh) { delete q.keep[k]; if (q.market) delete q.market[k]; } }
    const now = Game.load(JSON.stringify(old))!; expect(now.first.version).toBe(SAVE_VERSION);
    for (const s of now.towns) for (const k of fresh as Good[]) { expect(s.market[k]).toBe(1); expect(s.keep[k]).toBeGreaterThanOrEqual(0); expect(GOODS[k].after).toBeTruthy(); }
    now.step(DAY); expect(Number.isFinite(now.first.cash)).toBe(true);
  });
});

describe('how they are folded', () => {
  const sheet = { cells: new Proxy({}, { get: () => ({ u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 }) }) } as unknown as Sheet;
  it('keeps the volcano off the roads around it', () => {
    const w = ISLANDS.volcanic.wild![0], m = new Model(sheet), { x, z } = craterOf(w); foldVolcano(m, w);
    const p = m.done().card!.attributes.position; let far = 0;
    for (let i = 0; i < p.count; i++) { expect(Number.isFinite(p.getY(i))).toBe(true); far = Math.max(far, Math.abs(p.getX(i) - x), Math.abs(p.getZ(i) - z)); }
    expect(far).toBeLessThan(PITCH - 1.1);
  });
  it('shows what a mine is digging for', () => {
    const look = (v: number) => { const m = new Model(sheet); foldStructure(m, 'mine', 1, v); return [...m.done().card!.attributes.color.array].join(); };
    expect(new Set([0, 1, 2].map(look)).size).toBe(3);
  });
});
