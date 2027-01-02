import { describe, expect, it } from 'vitest';
import { CAMPAIGNS, DAY, DAYS_PER_MONTH, FAIRS, Game, islandOf, STRUCTURE_LIST, activityOf, buildWait, campaignCost, cellPos, createState, defOf, doorOf, expectedVisitors, index, minuteOf, nextFair, offerOrder, priceAt, ridersOf, roomRate, roomsOf, seasonOf, statusOf, timesOf, venueOf, visitorNews, type Structure } from '../src/sim';
import { bookRoom, exitFor, fairOn, newVisitor, visitorLimit } from '../src/sim/travel';
import { botTurn } from '../scripts/bot';

/** A town with money, every blueprint and clear skies, and nobody but the founders. */
function rich(seed = 1) {
  const g = new Game(createState(seed)), s = g.state;
  s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.owned = s.owned.map(() => true); s.weather = 'clear'; s.weatherUntil = Infinity; s.rev++;
  return g;
}
function put(g: Game, def: string, staff = 0, at = g.state.owned.findIndex((own, i) => own && cellPos(i).r >= 0 && !index(g.state).grid.has(i))): Structure {
  const r = g.dispatch({ type: 'build', def, ...cellPos(at) });
  if (!r.ok) throw new Error(r.error);
  const x = g.state.structures[r.id!];
  x.buildLeft = x.lumberDue = 0; g.state.rev++;
  // Founders with no homes of their own to go to, so they stay at work.
  index(g.state).people.filter((p) => p.kind === 'resident' && !p.pinned).slice(0, staff).forEach((p, i) => { p.job = x.id; p.pinned = true; p.shift = i % 2 ? 'late' : 'early'; });
  g.state.rev++;
  return x;
}
const until = (g: Game, minute: number) => { do g.step(); while (minuteOf(g.state.time) !== minute); };
const visitors = (g: Game) => index(g.state).people.filter((p) => p.kind === 'visitor');
const guest = (g: Game, wallet = 300) => { const p = newVisitor(g.state); Object.assign(p, { wallet, nights: 1, wants: [], pos: { x: 0, y: 3 }, until: g.state.time + 1, happiness: 60 }); g.state.rev++; return p; };

describe('hotels', () => {
  it('put visitors up for the night, are paid once, and send them out again in the morning', () => {
    const g = rich(), s = g.state, x = put(g, 'motel', 4);
    until(g, 18 * 60);
    const p = guest(g), before = p.wallet, rate = roomRate(s, x);
    until(g, 23 * 60);
    expect(s.people[p.id].at).toBe(x.id);
    expect(activityOf(s, p)).toBe(`Asleep at ${x.name}`);
    expect(p.wallet).toBe(before - rate);
    expect(visitorNews(s).booked).toBeGreaterThan(0);
    while (!p.stayed && minuteOf(s.time) !== 600) g.step();
    expect(p.stayed).toBe(true);
    expect(minuteOf(s.time)).toBeGreaterThanOrEqual(480);
    expect(p.room).toBeUndefined();
  });
  it('never take more guests than they have rooms', () => {
    const g = rich(), s = g.state, x = put(g, 'motel', 4);
    until(g, 18 * 60);
    for (let i = 0; i < 40; i++) guest(g);
    for (let i = 0; i < 300; i++) { g.step(); expect(visitors(g).filter((p) => p.room === x.id).length).toBeLessThanOrEqual(roomsOf(x)); }
    expect(visitors(g).filter((p) => p.at === x.id && p.doing === 'sleep').length).toBe(roomsOf(x));
    expect(Object.keys(s.buzz)).toContain('rooms');
  });
  it('turn nobody away in their sleep when one is demolished or closed', () => {
    for (const how of ['demolish', 'shut'] as const) {
      const g = rich(), s = g.state, x = put(g, 'motel', 4);
      until(g, 18 * 60); const p = guest(g); until(g, 23 * 60);
      expect(p.at).toBe(x.id);
      if (how === 'demolish') g.dispatch({ type: 'demolish', id: x.id });
      else { x.fire = 1; s.rev++; }
      g.step(2 * DAY);
      expect(s.people[p.id]).toBeUndefined();
    }
  });
  it('let the better-off choose the better hotel', () => {
    const g = rich(), s = g.state, cheap = put(g, 'motel', 2), grand = put(g, 'hotel', 2);
    until(g, 10 * 60);
    const pick = (wallet: number) => Array.from({ length: 40 }, () => { const p = guest(g, wallet), x = bookRoom(s, p); delete s.people[p.id]; s.rev++; return x?.id; });
    expect(pick(900).filter((id) => id === grand.id).length).toBeGreaterThan(30);
    expect(pick(50).every((id) => id === cheap.id)).toBe(true);
    expect(pick(5).every((id) => id === undefined)).toBe(true);
  });
});

describe('advertising', () => {
  it('brings more people for a daily fee, and only while someone works there', () => {
    const g = rich(), s = g.state, plain = expectedVisitors(s), x = put(g, 'agency');
    expect(x.campaign).toBe('flyers');
    expect(expectedVisitors(s)).toBeCloseTo(plain);
    expect(statusOf(s, x).tone).toBe('warn');
    index(s).people[0].job = x.id; s.rev++;
    expect(expectedVisitors(s)).toBeCloseTo(plain * CAMPAIGNS[0].draw);
    s.cash = -1; s.rev++;
    expect(expectedVisitors(s)).toBeCloseTo(plain);
  });
  it('charges at midnight', () => {
    const g = rich(), x = put(g, 'agency', 1);
    until(g, 0);
    expect(x.last.out).toBeGreaterThanOrEqual(CAMPAIGNS[0].cost + defOf(x).upkeep);
  });
  it('costs a big town more', () => {
    const g = rich(), s = g.state;
    expect(campaignCost(s, CAMPAIGNS[0])).toBe(CAMPAIGNS[0].cost);
    for (let i = 0; i < 180; i++) newVisitor(s).kind = 'resident';
    s.rev++;
    expect(campaignCost(s, CAMPAIGNS[0])).toBeGreaterThan(CAMPAIGNS[0].cost * 2.9);
  });
  it('adds up different campaigns but not the same one twice', () => {
    const g = rich(), s = g.state, plain = expectedVisitors(s), a = put(g, 'agency', 1), b = put(g, 'agency', 1);
    const one = expectedVisitors(s);
    expect(one / plain).toBeCloseTo(1.15);
    g.dispatch({ type: 'setCampaign', id: b.id, campaign: 'dayout' });
    expect(expectedVisitors(s) / plain).toBeCloseTo(1.15 * 1.2);
    g.dispatch({ type: 'setCampaign', id: a.id, campaign: null });
    expect(expectedVisitors(s) / plain).toBeCloseTo(1.2);
  });
  it('keeps the bigger campaigns for bigger agencies', () => {
    const g = rich(), x = put(g, 'agency', 1);
    expect(g.dispatch({ type: 'setCampaign', id: x.id, campaign: 'tv' }).ok).toBe(false);
    x.level = 3;
    expect(g.dispatch({ type: 'setCampaign', id: x.id, campaign: 'tv' }).ok).toBe(true);
    expect(g.dispatch({ type: 'setCampaign', id: x.id, campaign: 'skywriting' }).ok).toBe(false);
  });
  it('a food magazine only promises places the town has', () => {
    const g = rich(), s = g.state, x = put(g, 'agency', 1);
    g.dispatch({ type: 'setCampaign', id: x.id, campaign: 'magazine' });
    put(g, 'diner'); s.unlocked = ['diner', 'arcade', 'cinema', 'casino'];
    const first = Array.from({ length: 200 }, () => newVisitor(s).wants[0]);
    expect(first.filter((t) => t === 'meals').length).toBeGreaterThan(100);
  });
});

describe('the fairground', () => {
  it('has a different fair for the middle month of every season', () => {
    const days = Array.from({ length: 48 }, (_, d) => d * DAY);
    expect(days.filter(fairOn)).toHaveLength(16);
    for (const season of Object.keys(FAIRS)) expect(days.filter((t) => fairOn(t) && seasonOf(t) === season)).toHaveLength(DAYS_PER_MONTH);
    expect(nextFair(0)).toMatchObject({ days: 4, fair: { name: 'Flower Show' } });
    expect(nextFair(8 * DAY)).toMatchObject({ days: 8, fair: { name: 'Country Fair' } });
  });
  it('needs no staff, draws a crowd while it is on, and is an open field otherwise', () => {
    const g = rich(), s = g.state, plain = expectedVisitors(s), x = put(g, 'fairground');
    expect(statusOf(s, x).short).toBe('fair in 4d');
    expect(expectedVisitors(s)).toBeCloseTo(plain);
    while (!fairOn(s.time)) g.step();
    expect(s.log.some((l) => l.text.includes('Flower Show has come'))).toBe(true);
    until(g, 12 * 60);
    expect(statusOf(s, x).tone).toBe('good');
    expect(priceAt(s, x)).toBe(FAIRS.spring.price);
    until(g, 0);
    expect(x.last.visits).toBeGreaterThan(0);
    s.time += 12 * DAY;
    expect(venueOf(s, x)!.price).toBe(FAIRS.summer.price);
    expect(visitors(g).flatMap((p) => p.likes)).not.toContain('fair');
  });
});

describe('trains and planes', () => {
  it('trains come on time with visitors, who leave by train as well', () => {
    const g = rich(), s = g.state, x = put(g, 'station', 4);
    until(g, 11 * 60 + 59);
    const before = x.today.visits, expected = ridersOf(s, x);
    g.step();
    expect(x.today.visits - before).toBe(expected);
    expect(expected).toBeGreaterThan(5);
    const riders = visitors(g).filter((p) => p.via === x.id);
    expect(riders.length).toBeGreaterThanOrEqual(expected);
    const p = riders[riders.length - 1]; p.wants = []; p.nights = 0; p.until = s.time + 1; g.step(2);
    expect(activityOf(s, p)).toBe(`Heading for ${x.name} to go home`);
    // The station goes, and they walk to the gate instead.
    const q = visitors(g).find((r) => r.via === x.id)!;
    g.dispatch({ type: 'demolish', id: x.id }); q.wants = []; q.nights = 0; g.step(DAY);
    expect(s.people[q.id]).toBeUndefined();
  });
  it('nothing stops at a station with no staff, and storms ground flights', () => {
    const g = rich(), s = g.state, x = put(g, 'station'), port = put(g, 'airport', 4);
    index(s).people.forEach((p) => { p.job = port.id; p.pinned = true; }); x.slots = 0;
    s.weather = 'storm'; s.rev++;
    until(g, 23 * 60);
    expect(x.today.visits + port.today.visits).toBe(0);
    expect(statusOf(s, port).short).toBe('grounded');
    s.weather = 'clear'; until(g, 23 * 60);
    expect(port.today.visits).toBeGreaterThan(10);
    const flown = Array.from({ length: 60 }, () => newVisitor(s, 2.5).wallet), driven = Array.from({ length: 60 }, () => newVisitor(s).wallet);
    const sum = (a: number[]) => a.reduce((x, y) => x + y);
    expect(sum(flown)).toBeGreaterThan(sum(driven) * 1.8);
  });
  it('an extra one comes at the top level', () => {
    const g = rich(), x = put(g, 'station', 1), n = timesOf(x).length;
    x.level = 3;
    expect(timesOf(x)).toHaveLength(n + 1);
  });
  it('one airport is enough for a town', () => {
    const g = rich(), s = g.state;
    expect(buildWait(s, 'airport')).toBeNull();
    const x = put(g, 'airport');
    expect(() => put(g, 'airport')).toThrow('only have one airport');
    g.dispatch({ type: 'demolish', id: x.id });
    expect(buildWait(s, 'airport')).toBeNull();
  });
  it('exports leave from the nearest way out, and are paid for there', () => {
    const g = rich(), s = g.state, at = s.owned.findIndex((_, i) => cellPos(i).c === 9 && cellPos(i).r === 4);
    const x = put(g, 'station', 1, at), w = put(g, 'warehouse', 3, at - 1);
    expect(exitFor(s, doorOf(w))).toBe(x.id);
    expect(exitFor(s, islandOf(s).gate)).toBe(0);
    w.stock.corn = 200; until(g, 13 * 60);
    expect(s.stats.exports).toBeGreaterThan(0);
    expect(s.jobs.filter((j) => j.kind === 'export').every((j) => j.to === x.id)).toBe(true);
  });
  it('bigger orders only come to towns with a station', () => {
    const orders = (station: boolean) => {
      const g = rich(3), s = g.state, w = put(g, 'warehouse', 1); if (station) put(g, 'station', 1);
      put(g, 'pasture'); w.stock.wool = 50;
      return Array.from({ length: 40 }, () => { s.orders = []; offerOrder(s); return s.orders[0]; });
    };
    expect(orders(false).every((o) => !o.rail && o.qty <= 60)).toBe(true);
    const big = orders(true).filter((o) => o.rail);
    expect(big.length).toBeGreaterThan(8);
    for (const o of big) expect(o.qty).toBeGreaterThanOrEqual(96);
  });
  it('each of these makes room for more visitors, and the limit holds', () => {
    const g = rich(), s = g.state, limits = [visitorLimit(s)];
    for (const def of ['motel', 'hotel', 'station', 'airport']) { put(g, def, 1); limits.push(visitorLimit(s)); }
    for (let i = 1; i < limits.length; i++) expect(limits[i]).toBeGreaterThan(limits[i - 1]);
    while (visitors(g).length < limits[4]) { const p = newVisitor(s); p.until = Infinity; s.rev++; }
    until(g, 12 * 60 + 1);
    expect(visitors(g).filter((p) => p.until === Infinity).length).toBe(limits[4]);
    expect(visitors(g).length).toBe(limits[4]);
  });
});

it('a long game with all of it keeps every number sound', () => {
  const g = rich(5), s = g.state;
  s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.level = 20;
  for (const def of ['apartment', 'apartment', 'highrise', 'highrise', 'motel', 'hotel', 'agency', 'fairground', 'station', 'airport', 'warehouse', 'farm', 'diner', 'arcade']) put(g, def);
  for (let m = 1; m <= 8 * DAY; m++) {
    g.step(); if (m % 60 === 0) botTurn(g);
    if (m % 97 === 0) for (const p of index(s).people) {
      expect(Number.isFinite(p.wallet) && p.wallet >= 0 && Number.isFinite(p.happiness)).toBe(true);
      if (p.kind === 'resident') expect(p.room ?? p.nights ?? p.via).toBeUndefined();
    }
  }
  // Nobody is stuck in town for good.
  expect(visitors(g).every((p) => s.time - p.arrived < 5 * DAY)).toBe(true);
  const back = Game.load(g.save())!; back.step(DAY);
  expect(index(back.state).people.length).toBeGreaterThan(10);
}, 20000);
