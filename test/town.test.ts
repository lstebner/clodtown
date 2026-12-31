import { describe, expect, it } from 'vitest';
import { auraOf, bedsOf, rentOf, topLevel, campOptions, createState, DAY, Game, homesAndJobs, index, isCamp, maxJobs, mod, modText, offerOrder, perkTotals, quote, STRUCTURE_LIST, STRUCTURES, trucksOf, upgradeQuote, wageOf } from '../src/sim';
import { botTurn } from '../scripts/bot';

function play(seed: number, days: number) {
  const g = new Game(createState(seed));
  for (let m = 1; m <= days * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); }
  return g;
}

describe('staff and pay', () => {
  it('pays by kind of work', () => {
    const s = new Game(createState(1)).state, farmhand = index(s).people.find((p) => p.job)!;
    expect(wageOf(s, farmhand)).toBe(STRUCTURES.farm.wage);
    expect(STRUCTURES.casino.wage).toBeGreaterThan(STRUCTURES.stand.wage);
    for (const d of STRUCTURE_LIST) if (d.jobs) expect(d.wage, d.id).toBeGreaterThan(0);
  });
  it('has a driver for every truck on both shifts, at every level', () => {
    for (const def of ['warehouse', 'depot']) for (const level of [1, 2, 3]) {
      const x = { def, level } as Parameters<typeof maxJobs>[0];
      expect(maxJobs(x)).toBe(trucksOf(x) * 2);
      if (level === 1) expect(maxJobs(x)).toBe(STRUCTURES[def].jobs);
    }
  });
  it('says whether to build homes or workplaces', () => {
    const g = new Game(createState(1)), s = g.state;
    expect(homesAndJobs(s)).toMatchObject({ beds: 2, tents: 0, idle: 2, need: 'work' });
    const farm = index(s).structures.find((x) => x.def === 'farm')!, flats = index(s).structures.find((x) => x.def === 'apartment')!;
    farm.slots = 9; s.rev++;
    expect(homesAndJobs(s).need).toBeNull();
    index(s).people.forEach((p) => { p.job = farm.id; });
    s.structures[flats.id].def = 'house'; s.rev++;
    expect(homesAndJobs(s)).toMatchObject({ beds: 0, need: 'homes' });
  });
});

describe('orders and exports', () => {
  const trading = () => {
    const g = new Game(createState(3)), s = g.state;
    s.cash = 1e5;
    [['warehouse', 3, 2], ['farm', 3, 3], ['farm', 2, 3]].forEach(([def, c, r]) => { const k = g.dispatch({ type: 'build', def: def as string, c: c as number, r: r as number }); if (k.ok) { s.structures[k.id!].buildLeft = 0; s.structures[k.id!].lumberDue = 0; } });
    const farms = index(s).structures.filter((x) => x.farm);
    farms.forEach((x, i) => g.dispatch({ type: 'setCrop', id: x.id, crop: (['strawberry', 'corn', 'strawberry'] as const)[i] }));
    return { g, s, w: index(s).structures.find((x) => x.def === 'warehouse')! };
  };
  it('never asks for one good twice, and mixes them up', () => {
    const { s } = trading(), seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      s.orders = []; offerOrder(s); offerOrder(s); offerOrder(s);
      expect(s.orders).toHaveLength(2);
      expect(s.orders[0].good).not.toBe(s.orders[1].good);
      expect(s.orders[0].town).not.toBe(s.orders[1].town);
      seen.add(s.orders[0].good);
    }
    expect(seen.size).toBe(2);
  });
  it('sends an order only what it needs from goods the player keeps', () => {
    const { g, s, w } = trading();
    w.stock = { wool: 100 }; s.keep.wool = 100;
    s.orders = [{ id: 999, town: 'Oakvale', good: 'wool', qty: 30, got: 0, reward: 100, expires: s.time + 9 * DAY, accepted: true }];
    g.step(3 * DAY);
    expect(s.orders).toHaveLength(0);
    expect(w.stock.wool).toBe(70);
    expect(s.stats.goods).toBeGreaterThanOrEqual(30);
  });
});

describe('town records', () => {
  it('keeps lifetime totals that match the daily history', () => {
    const s = play(1, 12).state, sum = (k: 'in' | 'out') => s.history.reduce((n, d) => n + d[k], 0) + s.flow[k];
    expect(Math.abs(s.stats.earned - sum('in'))).toBeLessThan(12);
    expect(Math.abs(s.stats.spent - sum('out'))).toBeLessThan(12);
    expect(s.best!.net).toBe(Math.max(...s.history.map((d) => d.in - d.out).map(Math.round)));
  });
  it('adds up perks that affect the same thing', () => {
    const s = new Game(createState(1)).state;
    s.perks = ['p-growth', 'n-farmer', 'p-happy', 'n-mayor', 'p-land'];
    expect(Object.fromEntries(perkTotals(s).map((q) => [q.key, modText(q.key, q.value)]))).toEqual({ growth: '+38%', happy: '+11', land: '-40%' });
    expect(mod(s, 'yield')).toBe(1);
  });
  it('upgrades a version 5 save, with drivers for its trucks', () => {
    const g = play(2, 12), s = g.state, old = JSON.parse(g.save());
    old.version = 5;
    const w = Object.values(old.structures as typeof s.structures).filter((x) => x.def === 'warehouse');
    expect(w.length).toBeGreaterThan(0);
    w.forEach((x) => { x.level = 3; x.slots = 7; }); 
    delete old.asked; delete old.best; delete old.counted; delete old.stats.earned; delete old.stats.spent; delete old.stats.goods;
    const back = Game.load(JSON.stringify(old))!;
    expect(back.state.structures[w[0].id].slots).toBe(10);
    expect(back.state.stats.earned).toBeGreaterThan(0);
    expect(back.state.best).toEqual(s.best);
    back.step(DAY);
    w[0].slots = 3;
    expect(Game.load(JSON.stringify(old))!.state.structures[w[0].id].slots).toBe(3);
  });
});

describe('what a camp can become', () => {
  it('offers any unlocked home big enough, and builds the one chosen', () => {
    const g = new Game(createState(1, 'Newtown', 'fresh')), s = g.state, x = index(s).structures.find(isCamp)!;
    s.cash = 1e5;
    expect(campOptions(s).map((d) => d.id)).toEqual(['apartment']);
    expect(g.dispatch({ type: 'upgrade', id: x.id, to: 'highrise' }).ok).toBe(false);
    s.unlocked.push('highrise', 'skyscraper');
    expect(campOptions(s).map((d) => d.id)).toEqual(['apartment', 'highrise', 'skyscraper']);
    expect(upgradeQuote(s, x, 'highrise').cost).toBeLessThan(quote(s, 'highrise').cost);
    expect(g.dispatch({ type: 'upgrade', id: x.id, to: 'highrise' }).ok).toBe(true);
    g.step(DAY);
    expect(s.structures[x.id]).toMatchObject({ def: 'highrise', name: 'Highrise', upgrading: false });
    expect(index(s).homes.get(x.id)!.length).toBeGreaterThanOrEqual(4);
  });
});

describe('big housing', () => {
  it('keeps growing to level 5, with rent and looks settled at level 3', () => {
    const g = new Game(createState(1)), s = g.state, x = index(s).structures.find((q) => q.def === 'apartment')!;
    const seen = [];
    for (;;) {
      seen.push([bedsOf(x), rentOf(x), auraOf(x)]);
      s.cash = 1e5;
      if (!g.dispatch({ type: 'upgrade', id: x.id }).ok) break;
      const people = x.level; g.step(DAY); expect(x.level).toBe(people + 1);
    }
    expect(seen.map((q) => q[0])).toEqual([6, 9, 12, 18, 24]);
    expect(new Set(seen.slice(2).map((q) => `${q[1]},${q[2]}`)).size).toBe(1);
    expect(s.structures[x.id].level).toBe(5);
    expect(topLevel({ def: 'highrise' } as typeof x)).toBe(5);
    expect(topLevel({ def: 'warehouse' } as typeof x)).toBe(3);
  });
  it('leaves a shift worth more than a night of rent', () => {
    const least = Math.min(...STRUCTURE_LIST.filter((d) => d.jobs).map((d) => d.wage));
    for (const d of STRUCTURE_LIST) if (d.beds && d.id !== 'villa') expect(d.rent! * 1.4, d.id).toBeLessThanOrEqual(least);
  });
});
