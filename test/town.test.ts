import { describe, expect, it } from 'vitest';
import { cellPos, crews, isShut, isUsable, lumberGap, statusOf, upgradeTime, TICKS_PER_SECOND, auraOf, bedsOf, rentOf, topLevel, campOptions, createState, DAY, Game, homesAndJobs, index, isCamp, maxJobs, mod, modText, offerOrder, perkTotals, quote, STRUCTURE_LIST, STRUCTURES, trucksOf, upgradeQuote, wageOf, saleQuote, saleLeft, exportPrice, storageOf } from '../src/sim';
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
    // Other towns may have written in since.
    expect(s.orders.some((o) => o.id === 999)).toBe(false);
    expect(w.stock.wool).toBe(70);
    expect(s.stats.goods).toBeGreaterThanOrEqual(30);
  });
  it('sells extras by itself, but waits while the price is low and there is room', () => {
    const sold = (price: number, stock: number, off = false) => {
      const { g, s, w } = trading(); s.orders = []; w.stock = { wool: stock };
      if (off) g.dispatch({ type: 'autoSell', good: 'wool', on: false });
      // Prices drift at midnight, so stay within the day.
      s.market.wool = price; g.step(12 * 60); return stock - w.stock.wool!;
    };
    expect(sold(1, 100)).toBeGreaterThan(0);
    expect(sold(0.7, 100)).toBe(0);
    expect(sold(0.7, storageOf(trading().w))).toBeGreaterThan(0);
    expect(sold(1, 100, true)).toBe(0);
  });
  it('still fills an order for something that is not for sale', () => {
    const { g, s, w } = trading();
    w.stock = { wool: 100 }; s.market.wool = 0.5; g.dispatch({ type: 'autoSell', good: 'wool', on: false });
    s.orders = [{ id: 999, town: 'Oakvale', good: 'wool', qty: 30, got: 0, reward: 100, expires: s.time + 9 * DAY, accepted: true }];
    g.step(3 * DAY);
    // Other towns may have written in since.
    expect(s.orders.some((o) => o.id === 999)).toBe(false);
    expect(w.stock.wool).toBe(70);
  });
  it('sells as much as the player says, for about what it said, and can be stopped', () => {
    const { g, s, w } = trading(), sell = (qty: number) => g.dispatch({ type: 'sellGoods', good: 'wool', qty }).ok; s.orders = []; w.stock = { wool: 90 }; s.keep.wool = 90;
    const q = saleQuote(s, 'wool', 999);
    expect(q).toMatchObject({ max: 90, qty: 90 }); expect(q.pay).toBeLessThan(90 * exportPrice(s, 'wool'));
    expect(saleQuote(s, 'wool', 30).pay).toBeLessThan(q.pay); expect(saleQuote(s, 'wool', 0)).toMatchObject({ qty: 0, pay: 0 });
    expect(sell(0)).toBe(false); expect(sell(30)).toBe(true); expect(saleLeft(s, 'wool')).toBe(30);
    // A second sale adds to the first, up to what there is.
    expect(sell(999)).toBe(true); expect(saleLeft(s, 'wool')).toBe(90); expect(sell(1)).toBe(false);
    g.dispatch({ type: 'stopSale', good: 'wool' });
    expect(saleLeft(s, 'wool')).toBe(0); expect(w.stock.wool).toBe(90);
    sell(40); const before = s.stats.exports, pay = saleQuote(s, 'wool', 40).pay;
    for (let d = 0; d < 4 && saleLeft(s, 'wool'); d++) g.step(DAY);
    expect(w.stock.wool).toBe(50);
    expect(s.stats.exports - before).toBeGreaterThan(pay * 0.6);
  });
  it('counts loads that are still waiting for a truck, and calls them back when a good stops selling', () => {
    const { g, s, w } = trading(); s.orders = []; w.stock = { wool: 90 }; s.keep.wool = 0;
    for (const p of index(s).people) p.job = null; w.slots = 0; s.rev++; g.step(60);
    const queued = () => s.jobs.filter((j) => j.kind === 'export' && j.good === 'wool').length;
    expect(queued()).toBeGreaterThan(0); expect(saleQuote(s, 'wool', 999).max).toBe(90);
    g.dispatch({ type: 'autoSell', good: 'wool', on: false }); g.step(60);
    expect(queued()).toBe(0);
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
    g.step(2 * DAY);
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

describe('building sites', () => {
  const free = (g: Game) => g.state.owned.flatMap((o, i) => (o && !index(g.state).grid.has(i) ? [cellPos(i)] : []));
  const put = (g: Game, def: string, done = false) => {
    const k = g.dispatch({ type: 'build', def, ...free(g)[0] }) as { ok: true; id: number }, x = g.state.structures[k.id];
    if (done) { x.buildLeft = x.lumberDue = 0; g.state.vehicles = {}; g.state.rev++; }
    return x;
  };
  const rich = () => { const g = new Game(createState(1)); g.state.cash = 1e6; g.state.unlocked = STRUCTURE_LIST.map((d) => d.id); return g; };
  it('takes about two minutes for apartments and over ten for a theme park', () => {
    const minutes = (id: string) => STRUCTURES[id].build / TICKS_PER_SECOND / 60;
    expect(minutes('apartment')).toBeCloseTo(2, 0);
    expect(minutes('themepark')).toBeGreaterThan(10);
  });
  it('works on two sites at once, in order, and more with a construction company', () => {
    const g = rich(), s = g.state, sites = ['house', 'house', 'house', 'house'].map((d) => put(g, d));
    sites.forEach((x) => { x.lumberDue = 0; }); g.step(10);
    expect(sites.map((x) => x.buildLeft < x.buildTotal)).toEqual([true, true, false, false]);
    expect(statusOf(s, sites[2]).short).toBe('needs crew');
    g.dispatch({ type: 'buildFirst', id: sites[3].id });
    expect(crews(s).waiting.map((x) => x.id)).toEqual([sites[3].id, sites[2].id]);
    // Sites already started are never dropped for one that jumped the line.
    expect(crews(s).active.map((x) => x.id)).toEqual([sites[0].id, sites[1].id]);
    const co = put(g, 'builders', true); index(s).people[0].job = co.id; s.rev++;
    expect(crews(s).limit).toBe(4);
    co.level = 3; expect(crews(s).limit).toBe(6);
  });
  it('shuts a business only while it is being upgraded, and sends everyone out', () => {
    const g = rich(), s = g.state, x = put(g, 'arcade', true);
    const hand = index(s).people.find((p) => p.job === null)!; hand.job = x.id; hand.pinned = true;
    s.weatherUntil = 1e9;
    g.dispatch({ type: 'upgrade', id: x.id });
    expect(isUsable(x)).toBe(true);
    let shut = 0, inside = 0;
    for (let m = 0; m < 2 * DAY && x.level < 2; m++) { g.step(); if (isShut(x)) { shut++; inside += index(s).people.filter((p) => p.at === x.id && p.doing !== 'idle').length; } }
    expect(x).toMatchObject({ level: 2, upgrading: false });
    expect(shut).toBeGreaterThan(300);
    expect(inside).toBe(0);
    expect(isUsable(x)).toBe(true);
  });
  it('keeps homes lived in during an upgrade', () => {
    const g = rich(), s = g.state, x = index(s).structures.find((q) => q.def === 'apartment')!;
    g.dispatch({ type: 'upgrade', id: x.id });
    let working = 0;
    for (let m = 0; m < 2 * DAY && x.level < 2; m++) { g.step(); if (x.begun) { working++; expect(isUsable(x)).toBe(true); expect(index(s).homes.get(x.id)!.length).toBeGreaterThanOrEqual(4); } }
    expect(working).toBeGreaterThan(300);
    expect(x.level).toBe(2);
  });
  it('waits for the town\'s own lumber when asked, and can import it later', () => {
    const g = rich(), s = g.state, cash = quote(s, 'arcade');
    g.dispatch({ type: 'setWaitLumber', wait: true });
    expect(quote(s, 'arcade')).toMatchObject({ cost: cash.cash, buy: 0, wait: cash.lumber });
    const x = put(g, 'arcade');
    g.step(DAY);
    expect(x.lumberDue).toBe(cash.lumber);
    expect(Object.values(s.vehicles).some((v) => v.kind === 'supplier')).toBe(false);
    expect(statusOf(s, x).long).toMatch(/no Lumber Mill/);
    expect(lumberGap(s, x).qty).toBe(cash.lumber);
    expect(g.dispatch({ type: 'importLumber', id: x.id }).ok).toBe(true);
    expect(g.dispatch({ type: 'importLumber', id: x.id }).ok).toBe(false);
    g.step(DAY);
    expect(x.lumberDue).toBe(0);
  });
  it('sends a waiting site lumber as the town gets some', () => {
    const g = rich(), s = g.state, w = put(g, 'warehouse', true);
    index(s).people.forEach((p) => { p.job = w.id; p.pinned = true; });
    g.dispatch({ type: 'setWaitLumber', wait: true });
    const x = put(g, 'arcade'), need = x.lumberDue;
    g.step(DAY); expect(x.lumberDue).toBe(need);
    w.stock.lumber = need + 5;
    g.step(DAY); expect(x.lumberDue).toBe(0);
    expect(s.structures[w.id].stock.lumber).toBe(5);
  });
  it('gives every town a construction company by level 4, without spending a blueprint', () => {
    const g = new Game(createState(1)), s = g.state;
    s.level = 6;
    const back = Game.load(g.save())!.state;
    expect(back.unlocked).toContain('builders');
    expect(back.blueprints).toBe(0);
  });
  it('finishes an upgrade that an older save had under way', () => {
    const g = rich(), s = g.state, x = index(s).structures.find((q) => q.def === 'farm')!;
    g.dispatch({ type: 'upgrade', id: x.id }); delete x.turn;
    const back = Game.load(g.save())!; back.step(2 * DAY);
    expect(back.state.structures[x.id].level).toBe(2);
    expect(upgradeTime(x)).toBeLessThan(STRUCTURES.farm.build);
  });
});
