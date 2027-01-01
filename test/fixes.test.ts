import { describe, expect, it } from 'vitest';
import { DAY, GOODS, Game, cell, createState, crews, defOf, index, refundOf, salvage, statusOf, upgradeQuote, type Vehicle } from '../src/sim';
import { doorOf, makeTrip, roadDist, servings, stockTotal, storageOf } from '../src/sim/util';

const rich = () => { const g = new Game(createState(3)); g.state.cash = 1e6; return g; };
const put = (g: Game, def: string, c: number, r: number) => { const q = g.dispatch({ type: 'build', def, c, r }); if (!q.ok) throw new Error(q.error); const x = g.state.structures[q.id!]; x.buildLeft = x.lumberDue = 0; g.state.rev++; return x; };

describe('distance by road', () => {
  it('is how far a trip between two places really is, whatever shape the town has', () => {
    const g = rich(), s = g.state;
    // Two long arms with forest between them, joined only at one end.
    s.owned = s.owned.map(() => false); for (let c = 0; c < 9; c++) for (const r of [0, 5]) s.owned[cell(c, r)] = true; for (let r = 0; r < 6; r++) s.owned[cell(0, r)] = true; s.rev++;
    const a = doorOf({ c: 8, r: 0 }), b = doorOf({ c: 8, r: 4 });
    expect(roadDist(s, a, b)).toBe(makeTrip(s, a, b, 1).len);
    expect(roadDist(s, a, b)).toBeGreaterThan(15);
    for (const [p, q] of [[{ c: 0, r: 2 }, { c: 5, r: 5 }], [{ c: 3, r: 0 }, { c: 6, r: 0 }], [{ c: 2, r: 5 }, { c: 7, r: 0 }]]) expect(roadDist(s, doorOf(p), doorOf(q))).toBe(makeTrip(s, doorOf(p), doorOf(q), 1).len);
  });
  it('gets shorter as soon as new land opens a way through', () => {
    const g = rich(), s = g.state;
    s.wild = []; s.owned = s.owned.map(() => false); for (let c = 0; c < 6; c++) s.owned[cell(c, 0)] = s.owned[cell(c, 4)] = true; for (let r = 0; r < 5; r++) s.owned[cell(0, r)] = true; s.rev++;
    const a = doorOf({ c: 5, r: 0 }), b = doorOf({ c: 5, r: 3 }), before = roadDist(s, a, b);
    for (let r = 1; r < 4; r++) expect(g.dispatch({ type: 'buyLand', c: 5, r }).ok).toBe(true);
    expect(roadDist(s, a, b)).toBeLessThan(before);
  });
});

describe('demolishing', () => {
  const wide = () => { const g = rich(), s = g.state; s.owned = s.owned.map(() => true); s.unlocked.push('highrise'); s.rev++; return g; };
  it('gives back 30% of the price, and 10% more for each upgrade', () => {
    const g = wide(), x = put(g, 'highrise', 3, 3), price = defOf(x).cost;
    g.state.vehicles = {}; // lumber on its way would be refunded as well
    for (const [level, share] of [[1, 0.3], [2, 0.4], [3, 0.5]]) { x.level = level; expect(refundOf(g.state, x)).toBe(Math.round(price * share)); }
  });
  it('moves the goods to the nearest warehouse with room, and the rest to the next', () => {
    const g = wide(), s = g.state, x = put(g, 'stand', 3, 3), near = put(g, 'warehouse', 4, 3), far = put(g, 'warehouse', 8, 4);
    s.jobs = []; near.stock = { corn: storageOf(near) - 5 }; far.stock = {}; x.stock = { strawberry: 12 };
    expect(salvage(s, x)).toMatchObject({ moved: 12, lost: 0 });
    g.dispatch({ type: 'demolish', id: x.id });
    expect(near.stock.strawberry).toBe(5); expect(far.stock.strawberry).toBe(7);
    expect(s.log[0].text).toContain('12 goods moved');
  });
  it('loses what has nowhere to go, cheapest first, and never overfills a warehouse', () => {
    const g = wide(), s = g.state, x = put(g, 'stand', 3, 3), w = put(g, 'warehouse', 4, 3), [dear, cheap] = (['strawberry', 'corn'] as const).slice().sort((a, b) => GOODS[b].price - GOODS[a].price);
    s.jobs = [{ id: 1, kind: 'pickup', from: x.id, to: w.id, good: 'wood', qty: 4, vehicle: null, loaded: true } as never]; w.stock = { lumber: storageOf(w) - 10 }; x.stock = { strawberry: 8, corn: 8 };
    expect(salvage(s, x)).toMatchObject({ moved: 6, lost: 10, moves: [{ good: dear, qty: 6 }] });
    g.dispatch({ type: 'demolish', id: x.id });
    expect(stockTotal(w)).toBe(storageOf(w) - 4); expect(w.stock[cheap] ?? 0).toBe(0);
  });
  it('a warehouse hands on its own shelves and what its trucks carry', () => {
    const g = wide(), s = g.state, a = put(g, 'warehouse', 3, 3), b = put(g, 'warehouse', 5, 3);
    g.step(2); s.jobs = []; a.stock = { corn: 20 }; b.stock = {};
    s.vehicles = { 9999: { id: 9999, kind: 'truck', home: a.id, pos: { x: 5, y: 4 }, trip: null, state: 'toHome', crew: [], target: null, job: null, good: 'corn', cargo: 6, until: 0 } as unknown as Vehicle };
    g.dispatch({ type: 'demolish', id: a.id });
    expect(b.stock.corn).toBe(26);
    b.stock = { corn: 3 }; g.dispatch({ type: 'demolish', id: b.id });
    expect(s.log[0].text).toContain('3 goods were lost');
  });
});

describe('an upgrade that is cut short', () => {
  it('gives back most of its cash, but never more than it cost', () => {
    const g = rich(), s = g.state, x = put(g, 'arcade', 3, 3), plain = refundOf(s, x), paid = upgradeQuote(s, x).cash, before = s.cash;
    g.dispatch({ type: 'upgrade', id: x.id });
    const spent = before - s.cash;
    expect(refundOf(s, x)).toBeGreaterThan(plain + paid * 0.8);
    expect(refundOf(s, x)).toBeLessThan(plain + spent);
  });
  it('says so when a place has closed and then lost its crew', () => {
    const g = rich(), s = g.state, x = put(g, 'arcade', 3, 3);
    g.dispatch({ type: 'upgrade', id: x.id }); Object.assign(x, { lumberDue: 0, workLeft: 500, workTotal: 1000, begun: true, turn: 99 });
    // Two older sites have the town's two crews.
    for (const c of [2, 4]) { const r = g.dispatch({ type: 'build', def: 'apartment', c, r: 4 }); if (r.ok) Object.assign(s.structures[r.id!], { lumberDue: 0, begun: true, turn: 1, buildLeft: 5 * DAY, buildTotal: 5 * DAY }); }
    s.rev++;
    expect(crews(s).waiting).toContain(x);
    expect(statusOf(s, x).long).toMatch(/50% done.*Waiting for a crew/);
    g.dispatch({ type: 'buildFirst', id: x.id });
    expect(index(s).structures).toContain(x); expect(statusOf(s, x).long).toBe('Closed for its upgrade, 50% done');
  });
});

it('a Restaurant does not serve the lumber left over from building it', () => {
  const g = rich(), s = g.state, x = put(g, 'diner', 3, 3); x.stock = { lumber: 12 };
  s.time = 12 * 60; x.slots = 0;
  expect(servings(x)).toEqual([]);
  g.step(DAY * 2);
  expect(Object.keys(x.stock)).not.toContain('undefined');
});
