import { describe, expect, it } from 'vitest';
import { DAY, Game, STRUCTURE_LIST, appealAt, buildWait, cellPos, createState, expectedVisitors, happinessTarget, index, isBuilt, powerPay, powerShare, statusOf, waterSupply, type Structure, type Weather } from '../src/sim';
import { growthFactor } from '../src/sim/production';
import { enrol } from '../src/sim/util';

/** A town with money and everything unlocked, at noon in summer. */
function town() {
  const g = new Game(createState(3)), s = g.state;
  s.guide = undefined; s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.owned = s.owned.map(() => true); s.time = 14 * DAY + 720; s.rev++;
  weather(g, 'clear');
  return g;
}
const weather = (g: Game, w: Weather) => { g.state.weather = w; g.state.weatherUntil = Infinity; g.state.rainedUntil = 0; g.state.rev++; };
function put(g: Game, def: string, level = 1): Structure {
  const s = g.state, at = s.owned.findIndex((own, i) => own && !index(s).grid.has(i)), r = g.dispatch({ type: 'build', def, ...cellPos(at) });
  if (!r.ok) throw new Error(r.error);
  const x = s.structures[r.id!];
  x.buildLeft = x.lumberDue = 0; x.level = level; s.rev++;
  return x;
}
const share = (g: Game, x: Structure, w: Weather) => { weather(g, w); return powerShare(g.state, x); };

describe('power', () => {
  it('comes from clear days for solar and from rough weather for wind', () => {
    const g = town(), sun = put(g, 'solar'), wind = put(g, 'wind');
    expect(share(g, sun, 'clear')).toBeGreaterThan(0.9);
    expect(share(g, sun, 'clear')).toBeGreaterThan(share(g, sun, 'cloudy'));
    expect(share(g, sun, 'cloudy')).toBeGreaterThan(share(g, sun, 'storm'));
    expect(share(g, wind, 'storm')).toBeGreaterThan(share(g, wind, 'cloudy'));
    expect(share(g, wind, 'cloudy')).toBeGreaterThan(share(g, wind, 'clear'));
    g.state.time += 720; g.state.rev++;
    expect(share(g, sun, 'clear')).toBe(0);
    expect(statusOf(g.state, sun).short).toBe('dark');
    expect(share(g, wind, 'clear')).toBeGreaterThan(0);
  });
  it('has a floor at the top level', () => {
    const g = town(), sun = put(g, 'solar', 3), wind = put(g, 'wind', 3);
    expect(share(g, sun, 'storm')).toBeGreaterThan(0.45);
    expect(share(g, wind, 'clear')).toBeGreaterThanOrEqual(0.8);
  });
  it('is paid for every hour, needs no staff, and stops for repairs', () => {
    const g = town(), s = g.state, x = put(g, 'solar'), before = x.today.in;
    g.step(60);
    expect(x.today.in - before).toBeGreaterThan(20);
    x.repairLeft = 9999; s.rev++;
    expect(powerPay(s, x)).toBe(0);
  });
  it('takes weeks to pay for itself, in any season', () => {
    for (const def of ['solar', 'wind']) for (const day of [2, 14, 26, 38]) {
      const g = town(), s = g.state, x = put(g, def); s.time = day * DAY; s.weatherUntil = 0; s.rev++;
      g.step(8 * DAY - 5);
      const daily = (x.last.in - x.last.out);
      expect(daily, `${def} from day ${day}`).toBeLessThan(500);
    }
  });
});

describe('the water works', () => {
  const works = (level = 1) => { const g = town(), s = g.state, x = put(g, 'water', level), p = index(s).people.find((q) => q.kind === 'resident')!; p.job = x.id; s.rev++; return { g, s, x, p }; };
  const mood = (g: Game) => { const s = g.state; return happinessTarget(s, index(s).people.find((q) => q.kind === 'resident')!).find((r) => r.label === 'Clean water')?.value; };
  it('makes residents happier, once somebody works there', () => {
    const g = town(), x = put(g, 'water');
    expect(waterSupply(g.state).share).toBe(0);
    expect(mood(g)).toBeUndefined();
    index(g.state).people.find((q) => q.kind === 'resident')!.job = x.id; g.state.rev++;
    expect(waterSupply(g.state).share).toBe(1);
    expect(mood(g)).toBe(5);
  });
  it('is shared out when there is not enough', () => {
    const { g, s } = works();
    const home = put(g, 'skyscraper');
    for (let i = 0; i < 296; i++) { const q = structuredClone(index(s).people.find((k) => k.kind === 'resident')!); q.id = s.nextId++; q.home = home.id; q.job = null; enrol(s, q); }
    s.rev++;
    expect(waterSupply(s)).toMatchObject({ served: 150, needed: 300, share: 0.5 });
    expect(statusOf(s, index(s).structures.find((x) => x.def === 'water')!)).toMatchObject({ tone: 'warn', short: '50% served' });
  });
  it('waters the fields in dry weather at the top level', () => {
    const { g, s, x } = works(2), farm = put(g, 'farm'), dry = growthFactor(s, farm);
    x.level = 3; s.rev++;
    expect(growthFactor(s, farm)).toBeCloseTo(dry * 1.2);
    weather(g, 'rain'); const wet = growthFactor(s, farm);
    x.level = 2; s.rev++;
    expect(growthFactor(s, farm)).toBeCloseTo(wet);
  });
});

describe('statues and the monument', () => {
  it('a statue improves the blocks around it, more so at each level', () => {
    const g = town(), s = g.state, x = put(g, 'statue'), at = [x.c + 1, x.r + 1] as const, looks = [1, 2, 3].map((l) => { x.level = l; s.rev++; return appealAt(s, ...at); });
    expect(looks[1] - looks[0]).toBeCloseTo(2);
    expect(looks[2] - looks[1]).toBeCloseTo(2);
  });
  it('a top statue brings a few visitors, and a monument many', () => {
    const g = town(), s = g.state, x = put(g, 'statue'), plain = expectedVisitors(s);
    x.level = 3; s.rev++;
    expect(expectedVisitors(s)).toBeGreaterThan(plain);
    const before = expectedVisitors(s), m = put(g, 'monument');
    for (const [level, draw] of [[1, 1.15], [2, 1.25], [3, 1.5]]) { m.level = level; s.rev++; expect(expectedVisitors(s) / before).toBeCloseTo(draw); }
  });
  it('a town can only have one monument', () => {
    const g = town();
    put(g, 'monument');
    expect(buildWait(g.state, 'monument')).toContain('only have one');
    expect(index(g.state).structures.filter((x) => x.def === 'monument' && isBuilt(x))).toHaveLength(1);
  });
});
