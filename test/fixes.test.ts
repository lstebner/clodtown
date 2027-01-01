import { describe, expect, it } from 'vitest';
import { DAY, Game, cell, createState, crews, index, refundOf, statusOf, upgradeQuote } from '../src/sim';
import { doorOf, makeTrip, roadDist, servings } from '../src/sim/util';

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
    s.owned = s.owned.map(() => false); for (let c = 0; c < 6; c++) s.owned[cell(c, 0)] = s.owned[cell(c, 4)] = true; for (let r = 0; r < 5; r++) s.owned[cell(0, r)] = true; s.rev++;
    const a = doorOf({ c: 5, r: 0 }), b = doorOf({ c: 5, r: 3 }), before = roadDist(s, a, b);
    for (let r = 1; r < 4; r++) expect(g.dispatch({ type: 'buyLand', c: 5, r }).ok).toBe(true);
    expect(roadDist(s, a, b)).toBeLessThan(before);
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
  it('gives nothing extra once it is finished', () => {
    const g = rich(), x = put(g, 'arcade', 3, 3), plain = refundOf(g.state, x);
    x.level = 2;
    expect(refundOf(g.state, x)).toBe(plain);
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
