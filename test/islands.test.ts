import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { landSize, landsSouth, DAY, DISTRICTS, Game, ISLANDS, WORLD, addressOf, cellPos, createState, districtAt, districtLand, districtState, index, inMap, islandOf, isOpen, landCost, oldTown, onCoast, seaward, statusOf, streetName, type GameState, type Island } from '../src/sim';
import { botTurn } from '../scripts/bot';
import { Model, dice, type Sheet } from '../src/ui/paper-kit';
import { foldBridge, foldCoast, foldWaves } from '../src/ui/paper-sea';
import { PITCH } from '../src/ui/paper-size';
import { roadLabels } from '../src/ui/theme';

/** One small enough to have no districts to buy, and one that only has part of two. Neither is in the game. */
const SMALL: Island = { c0: 2, r0: 0, cols: 7, rows: 5, districts: [{ id: 'home', name: 'Skerry', dc: 0, dr: 0, needs: [] }], start: { c0: 2, c1: 5, r0: 1, r1: 3 }, climate: 'mild' as const, gate: { x: 2, y: 2 } };
const SPLIT: Island = { c0: 6, r0: -3, cols: 9, rows: 8, districts: [{ id: 'home', name: 'Low End', dc: 0, dr: 0, needs: [] }, { id: 'up', name: 'High End', dc: 0, dr: -1, needs: ['home'] }, { id: 'far', name: 'Far End', dc: 1, dr: 0, needs: ['home'] }, { id: 'top', name: 'Top End', dc: 1, dr: -1, needs: ['up', 'far'] }], start: { c0: 6, c1: 9, r0: 1, r1: 3 }, climate: 'mild' as const, gate: { x: 6, y: 2 } };
beforeAll(() => { ISLANDS.small = SMALL; ISLANDS.split = SPLIT; });
afterAll(() => { delete ISLANDS.small; delete ISLANDS.split; });

const blocks = (s: GameState) => s.owned.map((own, i) => ({ own, ...cellPos(i) }));

describe('every island', () => {
  it('fits the frame that blocks are numbered in, and starts beside its own gate on the west or south coast', () => {
    for (const [id, q] of Object.entries(ISLANDS)) {
      expect(q.c0 >= WORLD.c0 && q.r0 >= WORLD.r0 && q.c0 + q.cols <= WORLD.c0 + WORLD.cols && q.r0 + q.rows <= WORLD.r0 + WORLD.rows, id).toBe(true);
      const s = createState(1, 'Here', 'fresh', id), first = blocks(s).filter((b) => b.own);
      // A bridge only comes in from the west, and a pier from the west or the south.
      const south = landsSouth(s); if (south) expect(q.pier, id).toBe(true); else expect(q.gate.x, id).toBe(q.c0);
      expect(first.some((b) => (south ? b.r === q.gate.y - 1 && (b.c === q.gate.x || b.c === q.gate.x - 1) : b.c === q.gate.x && (b.r === q.gate.y || b.r === q.gate.y - 1))), id).toBe(true);
      for (const b of first) { expect(inMap(s, b.c, b.r), id).toBe(true); expect(isOpen(s, b.c, b.r), id).toBe(true); }
      expect(streetName(s, q.gate.y)).toBe('Main Street'); expect(addressOf(s, { c: q.c0, r: q.gate.y })).toMatch(/^2 /);
      expect(landCost(s), id).toBe(landCost(createState(1)));
      // Every block of land is in exactly one district.
      const land = blocks(s).filter((b) => inMap(s, b.c, b.r)); expect(land).toHaveLength(landSize(q)); expect(land.every((b) => districtAt(s, b.c, b.r)), id).toBe(true);
      for (const b of land) { const l = districtLand(s, districtAt(s, b.c, b.r)!); expect(b.c >= l.c0 && b.c < l.c1 && b.r >= l.r0 && b.r < l.r1, id).toBe(true); }
    }
  });
  it('is the one towns have always had, unless it says otherwise', () => {
    const s = createState(1);
    expect('island' in s).toBe(false); expect(islandOf(s)).toBe(ISLANDS.home); expect(islandOf(s).districts).toBe(DISTRICTS); expect(oldTown(s)).toMatchObject({ x: 5, y: 3 });
  });
  it('keeps its lakes and mountains on land, and leaves a way round them', () => {
    for (const id of Object.keys(ISLANDS)) for (let seed = 1; seed <= 25; seed++) {
      const s = createState(seed, 'Here', 'fresh', id); expect(s.wild.length, `${id} ${seed}`).toBeGreaterThan(0);
      for (const w of s.wild) for (const i of w.cells) { const { c, r } = cellPos(i); expect(inMap(s, c, r), `${id} ${seed}`).toBe(true); expect(s.owned[i]).toBe(false); }
    }
  });
});

describe('a town on a smaller island', () => {
  it('has the sea where its own land ends', () => {
    const s = createState(1, 'Here', 'fresh', 'small');
    expect([seaward(s, 2, 1), seaward(s, 8, 1), seaward(s, 5, 0), seaward(s, 5, 4), seaward(s, 2, 4)]).toEqual([{ c: -1, r: 0 }, { c: 1, r: 0 }, { c: 0, r: -1 }, { c: 0, r: 1 }, { c: 0, r: 1 }]);
    expect([onCoast(s, 1, 1), onCoast(s, 9, 1), onCoast(s, 5, 2)]).toEqual([false, false, false]);
  });
  it.each(['small', 'split'])('grows up, trades and is saved like any other: %s', (id) => {
    const play = (g: Game, days: number) => { for (let m = 1; m <= days * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); } return g; };
    const g = play(new Game(createState(4, 'Here', 'fresh', id)), 24), s = g.state, q = islandOf(s);
    expect(index(s).people.filter((p) => p.kind === 'resident').length).toBeGreaterThan(20); expect(s.stats.visitors).toBeGreaterThan(50); expect(s.stats.deliveries).toBeGreaterThan(50); expect(s.stats.exports).toBeGreaterThan(0);
    for (const b of blocks(s)) if (b.own) expect(inMap(s, b.c, b.r), `${b.c},${b.r}`).toBe(true);
    for (const x of index(s).structures) { expect(inMap(s, x.c, x.r)).toBe(true); statusOf(s, x); }
    // Everybody walking about is on a road of this island.
    for (const p of index(s).people) if (p.at === null) { expect(p.pos.x).toBeGreaterThanOrEqual(q.c0); expect(p.pos.x).toBeLessThanOrEqual(q.c0 + q.cols); expect(p.pos.y).toBeGreaterThanOrEqual(q.r0); expect(p.pos.y).toBeLessThanOrEqual(q.r0 + q.rows); }
    const n = Game.load(g.save())!; expect(n.state.island).toBe(id); expect(play(n, 2).save()).toBe(play(g, 2).save());
  }, 30000);
  it('sells only its own districts, and has nothing to sell when there is just one', () => {
    const small = createState(1, 'Here', 'fresh', 'small'), g = new Game(createState(1, 'Here', 'fresh', 'split')), s = g.state; s.cash = 1e6;
    expect(small.districts).toEqual(['home']); expect(islandOf(small).districts.every((d) => districtState(small, d.id) === 'open')).toBe(true);
    for (const b of blocks(s)) if (isOpen(s, b.c, b.r) && !s.wild.some((w) => w.cells.some((i) => cellPos(i).c === b.c && cellPos(i).r === b.r))) s.owned[(b.r - WORLD.r0) * WORLD.cols + b.c - WORLD.c0] = true;
    s.rev++; expect(districtState(s, 'up')).toBe('sale'); expect(g.dispatch({ type: 'buyDistrict', id: 'southeast' }).ok).toBe(false); expect(g.dispatch({ type: 'buyDistrict', id: 'up' }).ok).toBe(true);
    expect(isOpen(s, 7, -1)).toBe(true); expect(isOpen(s, 5, -1)).toBe(false); expect(g.dispatch({ type: 'build', def: 'farm', c: 5, r: 2 }).ok).toBe(false);
  });
  it('can be folded, and names its roads', () => {
    const square = { u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 }, sheet = { cells: new Proxy({}, { get: () => square }), people: { first: square, across: 1, stars: 2 } } as unknown as Sheet;
    for (const id of ['small', 'split']) {
      const s = createState(1, 'Here', 'fresh', id), q = islandOf(s), names = roadLabels(s).map((l) => l.name);
      expect(names).toContain('Main Street'); expect(new Set(names).size).toBeGreaterThan(5);
      const m = new Model(sheet, dice(4)); foldCoast(m, s, () => '#88aa66'); foldBridge(m, s); foldWaves(m, s, 0); const at = m.done().card!.attributes.position;
      let far = 0; for (let i = 0; i < at.count; i++) far = Math.max(far, Math.abs(at.getX(i) - (q.c0 + q.cols / 2) * PITCH) - (q.cols / 2) * PITCH); expect(far).toBeGreaterThan(29); expect(far).toBeLessThan(33);
    }
  });
});
