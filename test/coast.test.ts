import { describe, expect, it } from 'vitest';
import { ALL_GOODS, DAY, Game, STRUCTURE_LIST, WORLD, buildWait, cell, cellPos, createState, index, minuteOf, onCoast, outputOf, ridersOf, seaward, siteWait, statusOf, storageOf, timesOf, visitorNews, type GameState, type Structure, type Weather } from '../src/sim';
import { Model, dice, type Sheet } from '../src/ui/paper-kit';
import { SEA, foldBoat, foldBridge, foldCoast, foldPier, foldShip, foldWaves } from '../src/ui/paper-sea';
import { PITCH } from '../src/ui/paper-size';
import { PIER, boatSpots, boatsAt, lineSpot, pierEnd } from '../src/ui/theme';

const east = WORLD.c0 + WORLD.cols - 1, south = WORLD.r0 + WORLD.rows - 1;
function rich(weather: Weather = 'clear') {
  const g = new Game(createState(1)), s = g.state;
  s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.owned = s.owned.map(() => true); s.weather = weather; s.weatherUntil = Infinity; s.rev++;
  return g;
}
function put(g: Game, def: string, c: number, r: number, staff = 0): Structure {
  const q = g.dispatch({ type: 'build', def, c, r });
  if (!q.ok) throw new Error(q.error);
  const x = g.state.structures[q.id!]; x.buildLeft = x.lumberDue = 0;
  index(g.state).people.filter((p) => p.kind === 'resident' && !p.pinned).slice(0, staff).forEach((p) => { p.job = x.id; p.pinned = true; p.shift = 'early'; });
  g.state.rev++;
  return x;
}
const until = (g: Game, minute: number) => { do g.step(); while (minuteOf(g.state.time) !== minute); };
const clear = (c: number, r: number, g: Game) => { const x = index(g.state).grid.get(cell(c, r)); if (x) g.dispatch({ type: 'demolish', id: x.id }); };

describe('the coast', () => {
  it('runs round the whole map, and nowhere else', () => {
    const s = createState(1); expect([seaward(s, 0, 2), seaward(s, east, 2), seaward(s, 5, WORLD.r0), seaward(s, 5, south)]).toEqual([{ c: -1, r: 0 }, { c: 1, r: 0 }, { c: 0, r: -1 }, { c: 0, r: 1 }]);
    expect([seaward(s, 5, 3), seaward(s, -1, 3), seaward(s, 5, south + 1)]).toEqual([null, null, null]);
    expect(s.owned.filter((_, i) => onCoast(s, cellPos(i).c, cellPos(i).r))).toHaveLength(2 * (WORLD.cols + WORLD.rows) - 4);
    // A new town has some from the start.
    expect(s.owned.some((own, i) => own && onCoast(s, cellPos(i).c, cellPos(i).r))).toBe(true);
  });
  it('is the only place for a dock or a cruise terminal', () => {
    const g = rich();
    for (const def of ['dock', 'cruise']) {
      expect(siteWait(g.state, def, 5, 2)).toContain('by the sea'); expect(siteWait(g.state, def, east, 2)).toBeNull();
      const cash = g.state.cash, r = g.dispatch({ type: 'build', def, c: 6, r: 2 });
      expect(r.ok).toBe(false); expect(g.state.cash).toBe(cash);
      put(g, def, east, def === 'dock' ? 2 : 4);
    }
    expect(siteWait(g.state, 'cannery', 5, 2)).toBeNull();
    expect(buildWait(g.state, 'cruise')).toContain('only have one'); expect(buildWait(g.state, 'dock')).toBeNull();
  });
  it('leaves every building in an older town where it was, and adds the new good', () => {
    const g = new Game(createState(3)); g.step(DAY);
    const s = JSON.parse(g.save()); s.version = 14; delete s.market.tins; delete s.keep.tins;
    const n = Game.load(JSON.stringify(s))!;
    expect(n.state.owned).toEqual(g.state.owned); expect(Object.keys(n.state.structures)).toEqual(Object.keys(g.state.structures));
    for (const k of ALL_GOODS) expect(n.state.market[k]).toBeGreaterThan(0);
    n.step(DAY);
  });
});

describe('a fishing dock', () => {
  it('lands fish while people are at work, and needs nothing delivered', () => {
    const g = rich(), x = put(g, 'dock', east, 2, 3);
    expect(outputOf(x)).toBe('fish');
    until(g, 15 * 60);
    expect(x.stock.fish).toBeGreaterThan(0); expect(Number.isInteger(x.stock.fish)).toBe(true);
    const n = x.stock.fish!; until(g, 23 * 60); const late = x.stock.fish!; until(g, 4 * 60);
    expect(late).toBeGreaterThanOrEqual(n); expect(x.stock.fish).toBe(late);
  });
  it('keeps its boats in during a storm, until the top level', () => {
    const g = rich('storm'), x = put(g, 'dock', east, 2, 3);
    until(g, 11 * 60);
    expect(x.progress).toBe(0); expect(statusOf(g.state, x)).toMatchObject({ tone: 'idle', short: 'boats in' });
    expect(boatSpots(g.state, x).every((q) => !q.out)).toBe(true);
    x.level = 3; g.state.rev++; g.step(30);
    expect(x.progress).toBeGreaterThan(0);
  });
  it('waits when there is nowhere to put the catch, and never holds more than it can', () => {
    const g = rich(), x = put(g, 'dock', east, 2, 3), max = storageOf(x);
    x.stock.fish = max; until(g, 12 * 60);
    expect(x.stock.fish).toBe(max); expect(statusOf(g.state, x).tone).toBe('warn');
    x.stock.fish = max - 6; x.progress = 100; g.step(5);
    expect(x.stock.fish).toBeLessThanOrEqual(max);
  });
  it('feeds a cannery, by truck', () => {
    const g = rich(); for (const r of [1, 2, 3]) clear(0, r, g);
    put(g, 'dock', 0, 1, 2); put(g, 'warehouse', 1, 3, 1); const c = put(g, 'cannery', 2, 2, 1);
    let made = 0; for (let d = 0; d < 6 && !made; d++) { until(g, 20 * 60); made = index(g.state).structures.reduce((n, x) => n + (x.stock.tins ?? 0), 0) + c.last.goods; }
    expect(made).toBeGreaterThan(0);
  });
});

describe('a cruise terminal', () => {
  it('brings a shipload on time, with more to spend and no need of a room', () => {
    const g = rich(), s = g.state, x = put(g, 'cruise', east, 2, 4); put(g, 'hotel', 8, 2);
    until(g, 569); const before = new Set(Object.keys(s.people)), n = ridersOf(s, x);
    g.step();
    const off = index(s).people.filter((p) => p.via === x.id && !before.has(`${p.id}`));
    expect(off.length).toBeGreaterThan(10); expect(off.length).toBeLessThanOrEqual(n);
    expect(off.every((p) => !p.nights)).toBe(true);
    expect(visitorNews(s)).toMatchObject({ ships: n, flights: 0, trains: 0 });
    for (let i = 0; i < 2 * DAY; i++) g.step();
    expect(off.some((p) => s.people[p.id])).toBe(false);
  });
  it('sails once a day, twice at the top level, and not in a storm', () => {
    const g = rich(), s = g.state, x = put(g, 'cruise', east, 2, 4);
    expect(timesOf(x)).toEqual([570]); x.level = 3; expect(timesOf(x)).toEqual([570, 930]); x.level = 1;
    expect(statusOf(s, x).long).toContain('The next ship is at');
    s.weather = 'storm'; s.rev++; until(g, 569); const n = s.stats.visitors; const was = x.today.visits; g.step(2);
    expect(x.today.visits).toBe(was); expect(s.stats.visitors).toBe(n);
    expect(statusOf(s, x)).toMatchObject({ tone: 'warn', short: 'no ships' }); expect(lineSpot(s, x, 600)).toBeNull();
  });
});

describe('out at sea', () => {
  /** How far out a spot is from the edge of the map, and how far along the shore from the middle of its block. */
  const where = (s: GameState, x: Structure, q: { x: number; z: number }) => { const w = seaward(s, x.c, x.r)!; return { out: q.x * w.c + q.z * w.r - PITCH / 2, side: Math.abs(q.x * w.r - q.z * w.c) }; };
  const shores = [[0, 1], [east, 2], [5, WORLD.r0], [5, south], [0, south]] as const;
  it('ships and boats stay on the water, and in front of their own block', () => {
    for (const [c, r] of shores) {
      const g = rich(); clear(c, r, g); const ship = put(g, 'cruise', c, r, 4);
      let seen = 0;
      for (let t = 0; t < DAY; t++) { const at = lineSpot(g.state, ship, t); if (!at) continue; seen++; const q = where(g.state, ship, at); expect(q.side).toBeLessThan(PITCH / 2); expect(q.out - 6.5).toBeGreaterThan(4.3); expect(q.out + 6.6).toBeLessThan(SEA.wide * PITCH); }
      expect(seen).toBe(359);
      g.dispatch({ type: 'demolish', id: ship.id }); const x = put(g, 'dock', c, r, 3); x.level = 3; until(g, 10 * 60);
      for (let p = 0; p <= 100; p++) { x.progress = p; const all = boatSpots(g.state, x); expect(all).toHaveLength(3); for (const at of all) { const q = where(g.state, x, at); expect(q.side).toBeLessThan(PITCH / 2); expect(q.out).toBeGreaterThan(5); expect(q.out).toBeLessThan(SEA.wide * PITCH - 2); } }
    }
  });
  it('keeps boats off the pier and off each other, all the way out and back', () => {
    // A boat is about 3.1 long and 1.3 wide. Its corners, and points along its sides, seen from its dock with the sea at +z.
    const shape = (x: number, z: number, turn: number) => [-1.55, -0.8, 0, 0.8, 1.55].flatMap((l) => [-0.66, 0.66].map((w) => [x + Math.sin(turn) * l + Math.cos(turn) * w, z + Math.cos(turn) * l - Math.sin(turn) * w]));
    const s = createState(1);
    for (const level of [1, 2, 3]) {
      const x = { def: 'dock', c: 5, r: south, level } as Structure, end = pierEnd(level), on = ([a, b]: number[]) => (Math.abs(a) < PIER.wide / 2 && b > end - PIER.deep && b < end) || (Math.abs(a) < PIER.walk / 2 && b < end);
      for (let i = 0; i <= 1000; i++) {
        const now = boatsAt(s, x, i / 1000), next = boatsAt(s, x, Math.min(1, (i + 1) / 1000));
        for (const [n, q] of now.entries()) {
          expect(shape(q.x, q.z, q.turn).some(on), `level ${level}, boat ${n}, ${i}`).toBe(false);
          // No sudden spins, and bow first once it is out fishing.
          expect(Math.cos(next[n].turn - q.turn), `turn ${i}`).toBeGreaterThan(0.98);
          if (i > 250 && i < 750) expect(Math.cos(q.turn - Math.atan2(next[n].x - q.x, next[n].z - q.z))).toBeGreaterThan(0.98);
        }
        // Side by side is close enough beside the pier, where they all face the same way.
        for (let a = 0; a < now.length; a++) { expect(Math.hypot(next[a].x - now[a].x, next[a].z - now[a].z)).toBeLessThan(0.25); for (let b = 0; b < a; b++) expect(Math.hypot(now[a].x - now[b].x, now[a].z - now[b].z), `boats ${a} and ${b} at ${i}`).toBeGreaterThan(i > 110 && i < 890 ? 3.1 : 2); }
      }
      expect(boatsAt(s, x, 0).map((q) => [q.x.toFixed(3), q.z.toFixed(3)])).toEqual(boatsAt(s, x, 1).map((q) => [q.x.toFixed(3), q.z.toFixed(3)]));
    }
  });
  it('folds the sea, the bridge, piers, boats and the ship', () => {
    const square = { u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 }, sheet = { cells: new Proxy({}, { get: () => square }), people: { first: square, across: 1, stars: 2 } } as unknown as Sheet, s = createState(1);
    for (const make of [(m: Model) => foldCoast(m, s, () => '#88aa66'), (m: Model) => foldWaves(m, s, 0), (m: Model) => foldWaves(m, s, 1), (m: Model) => foldBridge(m, s), foldShip, (m: Model) => foldPier(m, 'cruise', 1), ...[1, 2, 3].map((l) => (m: Model) => foldPier(m, 'dock', l)), ...[0, 1, 2].map((i) => (m: Model) => foldBoat(m, i))]) {
      const m = new Model(sheet, dice(4)); make(m); const f = m.done();
      expect(f.card).toBeTruthy(); for (const q of [f.card, f.cut]) if (q) for (const a of Object.values(q.attributes)) expect(a.array.every((v: number) => Number.isFinite(v))).toBe(true);
    }
  });
  it('only asks for the sea where it makes sense', () => {
    expect(STRUCTURE_LIST.filter((d) => d.coast).map((d) => d.id).sort()).toEqual(['crabber', 'cruise', 'dock', 'port', 'resort', 'saltworks']);
    for (const d of STRUCTURE_LIST) { if (d.line?.by === 'ship' || d.boats) expect(d.coast, d.id).toBe(true); }
  });
});
