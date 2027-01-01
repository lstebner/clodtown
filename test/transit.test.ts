import { describe, expect, it } from 'vitest';
import { DAY, Game, RIDE, TRANSIT, WORLD, activityOf, cell, createState, crowds, footfall, headway, index, isKnown, lineOf, lineRefund, lineStatus, linesAt, PLAN, stopPrice, stopRefund, stopWait, type GameState, type Person, type TransitKind } from '../src/sim';
import { rideFor } from '../src/sim/transit';
import { roadOpen } from '../src/sim/util';

/** A town with every block developed, and both blueprints. */
const town = () => { const g = new Game(createState(5)), s = g.state; s.owned = s.owned.map(() => true); s.cash = 1e6; s.level = 30; s.blueprints = 9; s.rev++; expect(g.dispatch({ type: 'choosePlan', plan: 'buses' }).ok).toBe(true); expect(g.dispatch({ type: 'choosePlan', plan: 'subway' }).ok).toBe(true); return g; };
const stop = (g: Game, kind: TransitKind, line: number | null, x: number, y: number) => { const q = g.dispatch({ type: 'buildStop', kind, line, x, y }); if (!q.ok) throw new Error(q.error); return q.id!; };
const lay = (g: Game, kind: TransitKind, pts: [number, number][]) => { stop(g, kind, null, ...pts[0]); const l = g.state.transit!.lines.at(-1)!; for (const p of pts.slice(1)) stop(g, kind, l.id, ...p); return l; };
const put = (g: Game, def: string, c: number, r: number) => { if (!g.state.unlocked.includes(def)) g.state.unlocked.push(def); const q = g.dispatch({ type: 'build', def, c, r }); if (!q.ok) throw new Error(q.error); const x = g.state.structures[q.id!]; x.buildLeft = x.lumberDue = 0; g.state.rev++; return x; };
/** Homes at one end of a long street, jobs and fun at the other. */
const commute = (fare = 3, cars = 2) => {
  const g = town(), s = g.state;
  for (const c of [1, 2, 3]) put(g, 'highrise', c, 4);
  for (const [i, d] of ['arcade', 'diner', 'cinema', 'grocery', 'stand', 'casino'].entries()) put(g, d, 14 + (i % 3), i < 3 ? 3 : 4);
  const l = lay(g, 'bus', [[0, 4], [3, 4], [8, 4], [14, 4], [17, 4]]);
  g.dispatch({ type: 'setCars', id: l.id, cars }); g.dispatch({ type: 'setFare', kind: 'bus', fare });
  return { g, s, l };
};
/** Nothing points at anything that is gone. */
const sound = (s: GameState) => {
  const t = s.transit!;
  for (const l of t.lines) { expect(new Set(l.stops).size).toBe(l.stops.length); for (const id of l.stops) expect(t.stops[id]?.kind).toBe(l.kind); expect(t.cars.filter((q) => q.line === l.id).length).toBe(l.stops.length > 1 ? l.cars : 0); }
  for (const q of Object.values(t.stops)) expect(linesAt(s, q.id).length).toBeGreaterThan(0);
  for (const q of t.cars) { const l = lineOf(s, q.line)!; expect(l.stops).toContain(q.to); expect(Number.isFinite(q.pos.x + q.pos.y)).toBe(true); if (l.kind === 'bus') expect(Number.isInteger(+q.pos.x.toFixed(6)) || Number.isInteger(+q.pos.y.toFixed(6))).toBe(true); }
  for (const p of Object.values(s.people)) if (p.ride) { const leg = p.ride.legs[0], l = lineOf(s, leg.line)!; expect(l.stops).toContain(leg.from); expect(l.stops).toContain(leg.to); if (p.ride.car !== undefined) expect(t.cars.some((q) => q.id === p.ride!.car)).toBe(true); }
};

describe('laying out a line', () => {
  it('needs its blueprint', () => {
    const g = new Game(createState(1));
    expect(stopWait(g.state, 'bus', 1, 3)).toMatch(/locked/);
    expect(g.dispatch({ type: 'buildStop', kind: 'bus', line: null, x: 1, y: 3 }).ok).toBe(false);
    expect(isKnown(g.state, PLAN.buses)).toBe(false);
  });
  it('charges for each stop, and for each block of tunnel', () => {
    const g = town(), s = g.state, cash = s.cash, l = lay(g, 'bus', [[2, 2], [6, 2]]);
    expect(cash - s.cash).toBe(2 * TRANSIT.bus.stop);
    const was = s.cash; expect(stopPrice(s, 'subway', null, { x: 2, y: 2 })).toBe(TRANSIT.subway.stop);
    lay(g, 'subway', [[2, 2], [6, 5]]);
    expect(was - s.cash).toBe(2 * TRANSIT.subway.stop + 5 * TRANSIT.subway.tunnel);
    expect(l.stops.length).toBe(2);
  });
  it('keeps stops apart, and only on corners the town has reached', () => {
    const g = town(), s = g.state, l = lay(g, 'bus', [[4, 4]]);
    expect(stopWait(s, 'bus', 5, 4)).toMatch(/Too close/);
    expect(stopWait(s, 'bus', 4, 4)).toMatch(/Too close/);
    expect(stopWait(s, 'bus', 6, 4)).toBeNull();
    expect(stopWait(s, 'bus', 4.5, 8)).toMatch(/no road/);
    expect(stopWait(s, 'subway', 5, 4)).toBeNull();
    s.owned = s.owned.map(() => false); s.owned[cell(3, 3)] = true; s.rev++;
    expect(stopWait(s, 'bus', 12, 9)).toMatch(/no road/);
    expect(l.stops.length).toBe(1);
  });
  it('slots a new stop in where it adds the least distance', () => {
    const g = town(), s = g.state, l = lay(g, 'bus', [[0, 4], [10, 4], [5, 4], [14, 4]]);
    expect(l.stops.map((id) => s.transit!.stops[id].x)).toEqual([0, 5, 10, 14]);
  });
  it('lets lines share a stop, for a change between them', () => {
    const g = town(), s = g.state, a = lay(g, 'bus', [[0, 4], [6, 4], [12, 4]]), b = lay(g, 'bus', [[6, 0], [6, 8]]), mid = a.stops[1];
    expect(g.dispatch({ type: 'joinLine', stop: mid, line: b.id }).ok).toBe(true);
    expect(b.stops[1]).toBe(mid);
    expect(linesAt(s, mid).length).toBe(2);
    expect(g.dispatch({ type: 'joinLine', stop: mid, line: b.id }).ok).toBe(false);
    s.time = 12 * 60;
    for (const l of [a, b]) g.dispatch({ type: 'setCars', id: l.id, cars: 8 });
    const q = rideFor(s, { id: 1, wallet: 100, kind: 'resident' } as Person, { x: 0.5, y: 4 }, { x: 6.5, y: 8 });
    expect(q?.legs.map((x) => x.line)).toEqual([a.id, b.id]);
    expect(q?.fare).toBe(6);
    expect(g.dispatch({ type: 'leaveLine', stop: mid, line: b.id }).ok).toBe(true);
    expect(g.dispatch({ type: 'leaveLine', stop: mid, line: a.id }).ok).toBe(false);
    sound(s);
  });
  it('gives back part of the price, never more than was paid, and leaves nothing behind', () => {
    const g = town(), s = g.state, cash = s.cash, l = lay(g, 'subway', [[0, 4], [6, 4], [6, 10]]), paid = cash - s.cash, mid = s.transit!.stops[l.stops[1]], back = stopRefund(s, mid), was = s.cash;
    expect(g.dispatch({ type: 'demolishStop', id: mid.id }).ok).toBe(true);
    expect(s.cash - was).toBe(back);
    sound(s);
    const rest = lineRefund(s, l);
    expect(g.dispatch({ type: 'closeLine', id: l.id }).ok).toBe(true);
    expect(back + rest).toBeLessThan(paid / 2);
    expect(back + rest).toBeGreaterThan(paid * 0.35);
    expect(s.transit).toMatchObject({ stops: {}, lines: [], cars: [] });
  });
  it('says what it is short of, and builds nothing', () => {
    const g = town(), s = g.state; s.cash = 100;
    expect(g.dispatch({ type: 'buildStop', kind: 'bus', line: null, x: 2, y: 2 }).ok).toBe(false);
    expect(s.transit!.lines).toEqual([]); expect(s.transit!.stops).toEqual({});
  });
  it('has a limit to its lines, its vehicles and its fares', () => {
    const g = town(), s = g.state;
    for (let i = 0; i < TRANSIT.bus.lines; i++) expect(g.dispatch({ type: 'openLine', kind: 'bus' }).ok).toBe(true);
    expect(g.dispatch({ type: 'openLine', kind: 'bus' }).ok).toBe(false);
    expect(new Set(s.transit!.lines.map((l) => l.colour)).size).toBe(TRANSIT.bus.lines);
    g.dispatch({ type: 'setCars', id: s.transit!.lines[0].id, cars: 99 }); g.dispatch({ type: 'setFare', kind: 'bus', fare: -4 });
    expect(s.transit!.lines[0].cars).toBe(TRANSIT.bus.most); expect(s.transit!.fares.bus).toBe(0);
    g.dispatch({ type: 'setFare', kind: 'bus', fare: 500 }); expect(s.transit!.fares.bus).toBe(RIDE.most);
  });
});

it('knows which corners are busy', () => {
  const { g, s } = commute(); g.step(DAY * 2);
  const at = footfall(s), homes = at.get('2,5') ?? 0, far = at.get('8,10') ?? 0;
  expect(homes).toBeGreaterThan(5); expect(far).toBe(0);
});

describe('riding', () => {
  it('carries residents and visitors, and takes a fare from each', () => {
    const { g, s, l } = commute(); const kinds = new Set<string>(), said = new Set<string>(); let most = 0;
    for (let m = 0; m < DAY * 3; m++) { g.step(); for (const p of Object.values(s.people)) if (p.ride?.car !== undefined) { kinds.add(p.kind); said.add(activityOf(s, p).split(',')[0]); } if (m % 20 === 0) most = Math.max(most, ...crowds(s).aboard.values()); }
    expect([...kinds].sort()).toEqual(['resident', 'visitor']);
    expect(said).toContain('On Route 1');
    expect(l.last.rides).toBeGreaterThan(20);
    expect(l.last.in).toBe(l.last.rides * 3);
    expect(most).toBeLessThanOrEqual(TRANSIT.bus.seats);
    expect(Object.values(s.transit!.stops).reduce((n, q) => n + q.last, 0)).toBe(l.last.rides);
    sound(s);
  });
  it('loses riders and annoys people as the fare goes up', () => {
    const at = (fare: number) => { const { g, s, l } = commute(fare); let rides = 0, dear = 0; for (let d = 0; d < 4; d++) { g.step(DAY); rides += l.last.rides; dear += s.transit!.dearLast.bus; } return { rides, dear }; };
    const two = at(2), five = at(6), top = at(12);
    expect(two.dear).toBe(0);
    expect(five.rides).toBeLessThan(two.rides);
    expect(top.rides).toBeLessThan(five.rides);
    expect(top.dear).toBeGreaterThan(0);
  });
  it('never costs someone more than it is worth to them, and is not for short hops', () => {
    const { s } = commute(); s.time = 12 * 60;
    const p = { id: 4, wallet: 10, kind: 'resident' } as Person;
    expect(rideFor(s, p, { x: 1.5, y: 4 }, { x: 15.5, y: 4 })!.worth).toBeLessThanOrEqual(10 * RIDE.share);
    expect(rideFor(s, p, { x: 1.5, y: 4 }, { x: 3.5, y: 4 })).toBeNull();
    s.time = 2 * 60; expect(rideFor(s, p, { x: 1.5, y: 4 }, { x: 15.5, y: 4 })).toBeNull();
  });
  it('charges for running, and says when more are needed', () => {
    const { g, s, l } = commute(3, 3); g.step(DAY);
    expect(l.last.out).toBeGreaterThanOrEqual(3 * TRANSIT.bus.run);
    expect(lineStatus(s, l).tone).not.toBe('warn');
    l.last.left = 50; l.last.rides = 60; expect(lineStatus(s, l).text).toMatch(/Another bus/);
  });
  it('counts someone left behind by full buses once, however many go past', () => {
    const { g, s, l } = commute(3, 4); s.time = 12 * 60;
    const a = s.transit!.stops[l.stops[0]], b = l.stops[3], all = Object.values(s.people); let n = 0;
    while (n < TRANSIT.bus.seats * 2 + 5) { const p = structuredClone(all[n % all.length]); p.id = s.nextId++; p.wallet = 500; p.at = null; p.trip = null; p.target = 0; p.doing = 'leave' as Person['doing']; p.pos = { x: a.x, y: a.y }; p.ride = { legs: [{ line: l.id, from: a.id, to: b }], since: s.time }; s.people[p.id] = p; n++; }
    s.rev++; g.step(90);
    expect(l.today.left).toBeGreaterThan(0);
    expect(l.today.left).toBeLessThanOrEqual(n - TRANSIT.bus.seats);
  });
  it('keeps buses spread out, night after night', () => {
    const { g, s, l } = commute(3, 4); g.step(DAY * 5 + 12 * 60);
    const seen: number[] = [], mid = l.stops[2], was = new Map<number, boolean>();
    for (let m = 0; m < 600; m++) { g.step(); for (const q of s.transit!.cars) { const here = !q.trip && q.to === mid && q.dir === 1; if (here && !was.get(q.id)) seen.push(s.time); was.set(q.id, here); } }
    const gaps = seen.slice(1).map((t, i) => t - seen[i]);
    expect(Math.min(...gaps)).toBeGreaterThan(headway(s, l) * 0.4);
  });
  it('leaves nobody stranded, however the lines are changed under them', () => {
    const { g, s } = commute(); let n = 7; const roll = (k: number) => (n = (n * 48271) % 2147483647) % k;
    for (let i = 0; i < 400; i++) {
      g.step(37); const t = s.transit!, l = t.lines[roll(t.lines.length || 1)], ids = Object.keys(t.stops), kind = (['bus', 'subway'] as const)[roll(2)];
      const what = roll(7);
      if (what < 3) g.dispatch({ type: 'buildStop', kind, line: l?.kind === kind && roll(4) ? l.id : null, x: roll(WORLD.cols + 1), y: WORLD.r0 + roll(WORLD.rows + 1) });
      else if (what === 3 && ids.length) g.dispatch({ type: 'demolishStop', id: +ids[roll(ids.length)] });
      else if (what === 4 && l) g.dispatch({ type: 'setCars', id: l.id, cars: 1 + roll(8) });
      else if (what === 5 && l && ids.length) g.dispatch({ type: 'joinLine', stop: +ids[roll(ids.length)], line: l.id });
      else if (l && !roll(3)) g.dispatch({ type: 'closeLine', id: l.id });
      for (const q of [...t.lines]) if (!q.stops.length) g.dispatch({ type: 'closeLine', id: q.id });
      s.cash = 1e6; sound(s);
    }
    for (const l of [...s.transit!.lines]) g.dispatch({ type: 'closeLine', id: l.id });
    expect(Object.values(s.people).some((p) => p.ride)).toBe(false);
    for (const p of Object.values(s.people)) if (p.trip && p.at === null) expect(roadOpen(s, Math.round(p.pos.x), Math.round(p.pos.y)) || p.pos.x < 1).toBe(true);
    g.step(DAY);
  });
  it('comes back from a save just as it was, and runs on the same', () => {
    // Loaded once first, which gives the town what its level should have unlocked.
    const g = Game.load(commute().g.save())!; g.step(DAY + 700);
    expect(g.state.transit!.lines[0].last.rides).toBeGreaterThan(5);
    const h = Game.load(g.save())!; g.step(900); h.step(900);
    expect(h.state.transit).toEqual(g.state.transit);
    expect(index(h.state).people.length).toBe(index(g.state).people.length);
  });
});
