import { describe, expect, it } from 'vitest';
import { COLS, DISTRICTS, Game, LANDFORMS, ROWS, SAVE_VERSION, appealAt, canBuyLand, cell, cellPos, clearCost, createState, districtAt, districtState, index, landCost, mod, viewAt, wildAt, type GameState } from '../src/sim';
import { layLand } from '../src/sim/wild';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 1);
const near = (i: number) => { const { c, r } = cellPos(i); return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ c: c + x, r: r + y })); };
/** A settled town with a small lake right beside its roads, and nothing else in the way. */
function lakeside(kind: 'lake' | 'mountain' = 'lake') {
  const g = new Game(createState(1)), s = g.state;
  s.cash = 1e6; s.wild = [{ kind, name: 'Puddle', cells: [cell(5, 2), cell(6, 2)] }]; s.rev++;
  return { g, s };
}
const sizeOf = (s: GameState) => s.wild.reduce((n, w) => n + w.cells.length, 0);

describe('lakes and mountains', () => {
  it('follow from the seed, and differ from town to town', () => {
    expect(createState(5).wild).toEqual(createState(5).wild);
    expect(createState(5).wild).not.toEqual(createState(6).wild);
    for (const seed of SEEDS) {
      const s = createState(seed), names = s.wild.map((w) => w.name);
      expect(new Set(names).size).toBe(names.length);
      for (const d of DISTRICTS) for (const kind of ['lake', 'mountain']) expect(s.wild.some((w) => w.kind === kind && districtAt(s, cellPos(w.cells[0]).c, cellPos(w.cells[0]).r) === d), `${kind} in ${d.name}, seed ${seed}`).toBe(true);
    }
  });
  it('are each in one piece, apart from the others, and never on land the town starts with', () => {
    for (const seed of SEEDS) {
      const s = createState(seed), all = s.wild.flatMap((w) => w.cells);
      expect(new Set(all).size).toBe(all.length);
      for (const w of s.wild) {
        const seen = new Set([w.cells[0]]), todo = [w.cells[0]];
        while (todo.length) for (const q of near(todo.pop()!)) { const i = cell(q.c, q.r); if (wildAt(s, q.c, q.r) === w && !seen.has(i)) { seen.add(i); todo.push(i); } else if (wildAt(s, q.c, q.r)) expect(wildAt(s, q.c, q.r)).toBe(w); }
        expect(seen.size).toBe(w.cells.length);
        for (const i of w.cells) expect(s.owned[i]).toBe(false);
      }
    }
  });
  it('never stand in the way: every other block can be reached without clearing one', () => {
    for (const seed of SEEDS) {
      const s = createState(seed);
      for (let more = true; more;) {
        more = false;
        s.owned.forEach((own, i) => { const { c, r } = cellPos(i); if (!own && !wildAt(s, c, r) && canBuyLand(s, c, r)) { s.owned[i] = more = true; } });
        for (const d of DISTRICTS) if (districtState(s, d.id) === 'sale') { s.districts.push(d.id); more = true; }
      }
      expect(s.districts).toHaveLength(DISTRICTS.length);
      expect(s.owned.filter((o) => !o)).toHaveLength(sizeOf(s));
      for (const w of s.wild) for (const i of w.cells) expect(canBuyLand(s, cellPos(i).c, cellPos(i).r)).toBe(false);
    }
  });
  it('cost a lot to clear, a block at a time and without a road, and then have to be developed like any other', () => {
    for (const kind of ['lake', 'mountain'] as const) {
      const { g, s } = lakeside(kind), price = LANDFORMS[kind].clear, land = landCost(s), has = s.owned.filter(Boolean).length;
      expect(clearCost(s, 6, 2)).toBe(price); expect(clearCost(s, 5, 1)).toBe(0);
      expect(g.dispatch({ type: 'build', def: 'park', c: 5, r: 2 }).ok).toBe(false);
      expect(g.dispatch({ type: 'buyLand', c: 5, r: 2 })).toMatchObject({ ok: false, error: expect.stringContaining('Puddle') });
      expect(g.dispatch({ type: 'clearLand', c: 5, r: 1 }).ok, 'only forest there').toBe(false);
      s.cash = price - 1;
      expect(g.dispatch({ type: 'clearLand', c: 6, r: 2 })).toMatchObject({ ok: false, error: expect.stringContaining('You need $1 more') });
      expect(sizeOf(s)).toBe(2);
      // The far block first, which no road reaches.
      s.cash = price;
      expect(g.dispatch({ type: 'clearLand', c: 6, r: 2 }).ok).toBe(true);
      expect(s.cash).toBe(0); expect(wildAt(s, 6, 2)).toBeUndefined(); expect(wildAt(s, 5, 2)!.name).toBe('Puddle');
      expect(s.owned.filter(Boolean), 'no roads come with it').toHaveLength(has); expect(landCost(s)).toBe(land);
      s.cash = 1e6;
      expect(g.dispatch({ type: 'buyLand', c: 6, r: 2 }).ok, 'still needs a road').toBe(false);
      expect(g.dispatch({ type: 'clearLand', c: 5, r: 2 }).ok).toBe(true);
      expect(s.wild).toEqual([]); expect(s.log[0].text).toContain('Puddle');
      s.cash = land;
      expect(g.dispatch({ type: 'buyLand', c: 5, r: 2 }).ok).toBe(true); expect(s.cash).toBe(0);
      s.cash = 1e6;
      expect(g.dispatch({ type: 'build', def: 'park', c: 5, r: 2 }).ok).toBe(true);
    }
  });
  it("can't be cleared before the town has the rights to the land", () => {
    const { g, s } = lakeside();
    s.wild = [{ kind: 'lake', name: 'Puddle', cells: [cell(3, -4)] }]; s.rev++;
    expect(g.dispatch({ type: 'clearLand', c: 3, r: -4 })).toMatchObject({ ok: false, error: expect.stringContaining('rights') });
    s.districts.push('north');
    expect(g.dispatch({ type: 'clearLand', c: 3, r: -4 }).ok).toBe(true);
  });
  it('are cheaper to clear with a perk for cheaper land', () => {
    const { s } = lakeside(), full = clearCost(s, 5, 2);
    s.perks.push('p-land'); s.rev++;
    expect(mod(s, 'land')).toBeLessThan(1);
    expect(clearCost(s, 5, 2)).toBe(Math.round(full * mod(s, 'land')));
  });
  it('make the blocks beside them look better, once each, until they are gone', () => {
    const { g, s } = lakeside(), was = index(s).structures.length;
    expect(was).toBeGreaterThan(0);
    for (const [c, r] of [[4, 1], [4, 2], [4, 3], [5, 1], [6, 3]]) expect(viewAt(s, c, r), 'however much of it is beside them').toBe(LANDFORMS.lake.looks);
    expect(viewAt(s, 3, 2)).toBe(0); expect(appealAt(s, 4, 3)).toBe(LANDFORMS.lake.looks);
    g.dispatch({ type: 'clearLand', c: 5, r: 2 });
    expect(appealAt(s, 4, 3)).toBe(0); expect(viewAt(s, 5, 2)).toBe(LANDFORMS.lake.looks);
  });
  it('keep a district from being sold while the only road reaches nothing but a mountain', () => {
    const { g, s } = lakeside('mountain');
    s.wild = [{ kind: 'mountain', name: 'Wall', cells: [cell(3, -1)] }]; s.rev++;
    g.dispatch({ type: 'buyLand', c: 3, r: 0 });
    expect(districtState(s, 'north')).toBe('later');
    g.dispatch({ type: 'buyLand', c: 4, r: 0 });
    expect(districtState(s, 'north')).toBe('sale');
  });
  it('appear in older towns only where the town owns nothing', () => {
    const g = new Game(createState(3)), s = g.state;
    s.cash = 1e6; s.districts.push('north');
    const old = JSON.parse(g.save()); old.version = 10; delete old.wild;
    const n = Game.load(JSON.stringify(old))!.state;
    expect(n.version).toBe(SAVE_VERSION);
    expect(n.wild).toEqual(layLand(s, ['northeast', 'east', 'south', 'southeast']));
    expect(n.wild.length).toBeGreaterThan(0);
    for (const w of n.wild) for (const i of w.cells) { const { c, r } = cellPos(i); expect(c >= COLS || r >= ROWS).toBe(true); expect(n.owned[i]).toBe(false); }
    // Nothing else about the town has changed.
    expect({ ...n, wild: 0, version: 0 }).toEqual({ ...JSON.parse(g.save()), wild: 0, version: 0 });
  });
  it('are kept in a save, cleared blocks and all', () => {
    const { g, s } = lakeside(); g.dispatch({ type: 'clearLand', c: 5, r: 2 });
    expect(Game.load(g.save())!.state.wild).toEqual(s.wild);
  });
});
