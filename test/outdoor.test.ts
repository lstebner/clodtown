import { describe, expect, it } from 'vitest';
import { DAY, Game, STRUCTURE_LIST, cellPos, createState, daysShut, defOf, doorOf, expectedVisitors, happinessTarget, homesAndJobs, index, minuteOf, priceAt, seasonOf, statusOf, type Structure } from '../src/sim';
import { venueOpen } from '../src/sim/people';
import { wishable } from '../src/sim/travel';

const OUTDOOR = STRUCTURE_LIST.filter((d) => d.outdoor).map((d) => d.id);
/** A town with money and everything unlocked, at noon on a clear day. */
function town(day: number) {
  const g = new Game(createState(3)), s = g.state;
  s.guide = undefined; s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.owned = s.owned.map(() => true); s.weather = 'clear'; s.weatherUntil = Infinity;
  s.time = day * DAY + 720; s.rev++;
  return g;
}
function put(g: Game, def: string, level = 1): Structure {
  const s = g.state, at = s.owned.findIndex((own, i) => own && !index(s).grid.has(i)), r = g.dispatch({ type: 'build', def, ...cellPos(at) });
  if (!r.ok) throw new Error(r.error);
  const x = s.structures[r.id!];
  x.buildLeft = x.lumberDue = 0; x.level = level; s.rev++;
  return x;
}
/** Puts the first few residents to work there, this minute. */
function staff(g: Game, x: Structure, n = 2) {
  for (const p of index(g.state).people.filter((q) => q.kind === 'resident' && !q.job).slice(0, n)) Object.assign(p, { job: x.id, at: x.id, doing: 'work', trip: null, shift: 'early', until: g.state.time + 200 });
  g.state.rev++;
}
const WINTER = 36, SUMMER = 14;

describe('open-air places', () => {
  it('are the ones it would be too cold for', () => {
    expect([...OUTDOOR].sort()).toEqual(['golf', 'karts', 'pool', 'putt', 'skatepark', 'zoo']);
    expect([seasonOf(SUMMER * DAY), seasonOf(WINTER * DAY)]).toEqual(['summer', 'winter']);
    expect([WINTER, 47].map((day) => { const g = town(day); return daysShut(g.state, put(g, 'pool')); })).toEqual([12, 1]);
  });
  it('open in summer and close all winter, until they have a roof', () => {
    for (const def of OUTDOOR) for (const [day, level, open] of [[SUMMER, 1, true], [WINTER, 1, false], [WINTER, 2, false], [WINTER, 3, true]] as const) {
      const g = town(day), x = put(g, def, level);
      if (defOf(x).jobs) staff(g, x);
      expect(venueOpen(g.state, x), `${def} level ${level} on day ${day}`).toBe(open);
      if (!open) expect(statusOf(g.state, x)).toMatchObject({ short: 'winter break', long: expect.stringContaining('12 days') });
    }
  });
  it('close for a storm unless they have a roof', () => {
    for (const def of OUTDOOR) for (const level of [1, 3]) {
      const g = town(SUMMER), x = put(g, def, level);
      if (defOf(x).jobs) staff(g, x);
      g.state.weather = 'storm'; g.state.rev++;
      expect(venueOpen(g.state, x), `${def} level ${level}`).toBe(level === 3);
    }
  });
  it('bring nobody to town while they are closed, and nobody wishes for them', () => {
    const g = town(WINTER), s = g.state, before = expectedVisitors(s), x = put(g, 'pool');
    expect(expectedVisitors(s)).toBeCloseTo(before);
    expect(wishable(s)).not.toContain('swim');
    x.level = 3; s.rev++;
    expect(expectedVisitors(s)).toBeGreaterThan(before);
    expect(wishable(s)).toContain('swim');
  });
  it('advertise no jobs in winter, and let their staff find other work', () => {
    const g = town(WINTER), s = g.state, jobs = homesAndJobs(s).jobs, x = put(g, 'pool');
    expect(homesAndJobs(s).jobs).toBe(jobs);
    const [a, b] = index(s).people.filter((p) => p.kind === 'resident');
    a.job = b.job = x.id; b.pinned = true; s.rev++;
    put(g, 'arcade'); put(g, 'diner');
    g.step(DAY);
    expect(s.structures[a.job!].def).not.toBe('pool');
    expect(b.job).toBe(x.id);
    expect(x.today.visits + x.last.visits).toBe(0);
  });
  it('say so when they close and when they open again', () => {
    const g = town(WINTER - 1), s = g.state;
    put(g, 'skatepark'); put(g, 'putt', 3);
    do g.step(); while (minuteOf(s.time) !== 5);
    expect(s.log.some((l) => l.text.startsWith('An outdoor place has closed for the winter'))).toBe(true);
    s.time = 48 * DAY - 5; g.step(10);
    expect(s.log.some((l) => l.text === 'An outdoor place has opened again for the spring.')).toBe(true);
  });
});

describe('the public pool', () => {
  it('is cheap at every level and price setting', () => {
    const g = town(SUMMER), x = put(g, 'pool');
    for (const level of [1, 2, 3]) for (const price of [0.8, 1, 1.2]) {
      Object.assign(x, { level, price }); g.state.rev++;
      expect(priceAt(g.state, x)).toBeGreaterThanOrEqual(5);
      expect(priceAt(g.state, x)).toBeLessThanOrEqual(10);
    }
  });
  it('keeps residents happier for two days after a swim', () => {
    const g = town(SUMMER), s = g.state, x = put(g, 'pool'), p = index(s).people.find((q) => q.kind === 'resident')!;
    const mood = () => happinessTarget(s, p).find((r) => r.label === 'Went swimming')?.value;
    for (const q of index(s).people.filter((q) => q.kind === 'resident' && q !== p).slice(0, 2)) Object.assign(q, { job: x.id, at: x.id, doing: 'work', trip: null, shift: 'early', until: s.time + 400 });
    Object.assign(p, { wallet: 100, target: x.id, doing: 'visit', at: null, trip: null, pos: doorOf(x), until: s.time }); s.rev++;
    expect(mood()).toBeUndefined();
    // Walks in from the door.
    p.trip = { pts: [doorOf(x), doorOf(x)], len: 0, d: 0, speed: 1 };
    for (let i = 0; i < 5; i++) g.step();
    expect(p.at).toBe(x.id);
    expect(mood()).toBe(8);
    s.time += 2 * DAY;
    expect(mood()).toBeUndefined();
  });
});

describe('the bakery', () => {
  it('sells wheat and nothing else', () => {
    const g = town(SUMMER), s = g.state, x = put(g, 'bakery');
    staff(g, x);
    expect(venueOpen(s, x)).toBe(false);
    expect(statusOf(s, x)).toMatchObject({ short: 'sold out', long: expect.stringContaining('wheat') });
    x.stock.wheat = 10; s.rev++;
    expect(venueOpen(s, x)).toBe(true);
  });
  it('gets its wheat from a farm by truck, and sells it', () => {
    const g = town(SUMMER), s = g.state, farm = put(g, 'farm'), x = put(g, 'bakery');
    s.crops.push('wheat'); put(g, 'warehouse'); put(g, 'apartment'); put(g, 'apartment'); put(g, 'highrise');
    expect(g.dispatch({ type: 'setCrop', id: farm.id, crop: 'wheat' }).ok).toBe(true);
    let sold = 0;
    for (let d = 0; d < 12; d++) { g.step(DAY); s.weather = 'clear'; sold += x.last.visits; }
    expect(sold).toBeGreaterThan(5);
  });
});
