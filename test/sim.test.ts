import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_GOODS, BANK, siteWait, creditGain, creditLimit, interestOn, interestRate, CARD, CARDS, SAVE_VERSION, guideDefs, guideNow, guideShows, guideSteps, addressOf, avenueName, isCamp, seasonOf, streetName, sunOf, STRUCTURES, defOf, happinessTarget, isDepot, milestoneAt, appealAt, expectedVisitors, upgradeQuote, DAY, DISTRICTS, Game, STRUCTURE_LIST, cell, cellPos, districtCost, isOpen, activityOf, createState, index, isBehind, lakeActivity, owed, levelProgress, quote, statusOf, xpFor, xpOf, vehicleText, type SimEvent, landCost, canBuyLand, hasStreet, hasAvenue, along, districtState } from '../src/sim';
import { everyone, isDaytime, makeTrip, rand, roadOpen } from '../src/sim/util';
import { jobSeekers, rehouse } from '../src/sim/people';
import { buildSpeed, growthFactor, updateStructures } from '../src/sim/production';
import { botTurn } from '../scripts/bot';

function play(seed: number, days: number, each?: (g: Game) => void) {
  const g = new Game(createState(seed));
  for (let m = 1; m <= days * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); each?.(g); }
  return g;
}

describe('architecture', () => {
  it('keeps the sim free of the UI, and the UI on the public entry point', () => {
    for (const f of readdirSync('src/sim')) {
      const t = readFileSync(`src/sim/${f}`, 'utf8');
      for (const [, path] of t.matchAll(/from '([^']+)'/g)) expect(path, f).toMatch(/^\.\//);
      expect(t, f).not.toMatch(/\b(document|window|localStorage|setTimeout|Math\.random|Date\.now)\b/);
    }
    for (const f of readdirSync('src/ui')) {
      if (!/\.tsx?$/.test(f)) continue;
      for (const [, path] of readFileSync(`src/ui/${f}`, 'utf8').matchAll(/from '([^']*sim[^']*)'/g)) expect(path, f).toBe('../sim');
    }
  });
});

describe('simulation', () => {
  it('replays identically from a seed, including through a save', () => {
    const a = play(5, 6), b = play(5, 6);
    expect(a.save()).toBe(b.save());
    const c = Game.load(a.save())!;
    a.step(2 * DAY); c.step(2 * DAY);
    expect(c.save()).toBe(a.save());
  });

  it('stays sane over a long game', { timeout: 40000 }, () => {
    const g = play(2, 40, (g) => {
      const s = g.state;
      if (s.time % 7) return;
      if (!Number.isFinite(s.cash)) throw new Error('cash is not a number');
      const trucks = new Set(Object.values(s.vehicles).flatMap((v) => v.crew));
      for (const p of index(s).people) {
        if (p.doing === 'drive' && !trucks.has(p.id)) throw new Error(`${p.name} is driving nothing`);
        if (p.at && !s.structures[p.at]) throw new Error(`${p.name} is in a missing building`);
        if (p.wallet < 0 || !Number.isFinite(p.pos.x + p.pos.y + p.happiness)) throw new Error(`${p.name} is broken`);
        if (s.time - p.until > 600 && !p.trip && p.doing !== 'drive') throw new Error(`${p.name} is stuck: ${p.doing}`);
        activityOf(s, p);
      }
      for (const v of Object.values(s.vehicles)) vehicleText(s, v);
      for (const x of index(s).structures) {
        statusOf(s, x);
        for (const [k, n] of Object.entries(x.stock)) if (n < 0 || n > 700) throw new Error(`${x.name} holds ${n} ${k}`);
      }
      const fresh = s.jobs.filter((j) => j.vehicle !== null);
      for (const j of fresh) if (s.vehicles[j.vehicle!]?.job !== j.id) throw new Error('orphaned job');
    });
    expect(g.state.stats.deliveries).toBeGreaterThan(50);
  });

  it.each([1, 2, 3, 4, 5, 6])('grows for a casual player (seed %i)', (seed) => {
    const s = play(seed, 20).state;
    expect(index(s).people.filter((p) => p.kind === 'resident').length).toBeGreaterThan(14);
    expect(s.goalsDone.length).toBeGreaterThan(5);
  });

  it('never traps a player who goes broke', () => {
    const g = new Game(createState(3));
    g.state.cash = -4000;
    g.step(5 * DAY);
    expect(g.state.cash).toBeGreaterThan(0);
  });

  it('survives demolishing everything while it is in use', () => {
    const g = play(4, 12);
    for (const x of index(g.state).structures) { g.dispatch({ type: 'demolish', id: x.id }); g.step(40); }
    // The last people out pitch a camp, so that goes too.
    for (const x of index(g.state).structures) g.dispatch({ type: 'demolish', id: x.id });
    g.step(2 * DAY);
    expect(index(g.state).structures).toHaveLength(0);
    expect(g.state.jobs).toHaveLength(0);
    expect(index(g.state).people.filter((p) => p.kind === 'resident')).toHaveLength(0);
  });

  it('puts out fires with a crew, and is wrecked without one', () => {
    for (const staffed of [true, false]) {
      const g = play(1, 12), s = g.state;
      const station = index(s).structures.find((x) => x.def === 'fire')!;
      expect(station).toBeDefined();
      if (!staffed) g.dispatch({ type: 'setSlots', id: station.id, slots: 0 });
      else expect(index(s).staff.get(station.id)?.length).toBeGreaterThan(0);
      const x = index(s).structures.find((q) => q.def === 'arcade')!;
      x.fire = 1; s.weather = 'clear'; s.weatherUntil = s.time + 1000;
      g.step(260);
      expect(x.fire).toBe(0);
      expect(!!x.ruined).toBe(!staffed);
    }
  });
});

describe('commands', () => {
  it('refuses what is not allowed, with a reason', () => {
    const g = new Game(createState(1));
    expect(g.dispatch({ type: 'build', def: 'casino', c: 4, r: 4 })).toMatchObject({ ok: false });
    expect(g.dispatch({ type: 'build', def: 'park', c: 9, r: 0 })).toMatchObject({ ok: false });
    expect(g.dispatch({ type: 'build', def: 'park', c: 2, r: 1 })).toMatchObject({ ok: false });
    expect(g.dispatch({ type: 'buyLand', c: 9, r: 5 })).toMatchObject({ ok: false });
    g.state.cash = 10;
    expect(g.dispatch({ type: 'build', def: 'park', c: 4, r: 4 })).toMatchObject({ ok: false, error: 'You need $340 more. The bank could lend it.' });
  });
  it('charges for building and reports sales as events', () => {
    const g = new Game(createState(1)), seen: SimEvent[] = [];
    g.on((e) => seen.push(e));
    const before = g.state.cash;
    expect(g.dispatch({ type: 'build', def: 'arcade', c: 1, r: 1 }).ok).toBe(true);
    expect(g.state.cash).toBe(before - 1100);
    g.step(3 * DAY);
    expect(seen.some((e) => e.type === 'cash')).toBe(true);
  });
  it('pays extra for a completed foreign order', () => {
    const g = new Game(createState(1)), s = g.state;
    const w = g.dispatch({ type: 'build', def: 'warehouse', c: 0, r: 3 }) as { id: number };
    s.structures[w.id].buildLeft = 1; s.structures[w.id].stock.corn = 30;
    s.orders.push({ id: 999, town: 'Oakvale', good: 'corn', qty: 24, got: 0, reward: 500, expires: s.time + 9 * DAY, accepted: false });
    g.dispatch({ type: 'acceptOrder', id: 999 });
    g.step(3 * DAY);
    expect(s.orders.some((o) => o.id === 999)).toBe(false);
    expect(s.stats.exports).toBeGreaterThan(0);
  });
});

describe('lumber', () => {
  const withWarehouse = () => {
    const g = play(1, 4), s = g.state;
    const w = index(s).structures.find((x) => x.def === 'warehouse')!;
    s.cash = 20000; s.rev++;
    return { g, s, w };
  };
  it('buys what is missing and holds up building until it arrives', () => {
    const g = new Game(createState(1)), s = g.state;
    expect(quote(s, 'apartment')).toMatchObject({ cost: 1300, cash: 910, lumber: 13, buy: 13 });
    const { id } = g.dispatch({ type: 'build', def: 'apartment', c: 4, r: 4 }) as { id: number };
    g.step(5);
    expect(s.structures[id]).toMatchObject({ lumberDue: 13, buildLeft: STRUCTURES.apartment.build });
    g.step(200);
    expect(s.structures[id].lumberDue).toBe(0);
    expect(s.structures[id].buildLeft).toBeLessThan(STRUCTURES.apartment.build);
  });
  it("uses the town's own lumber first, and never charges for it", () => {
    const { g, s, w } = withWarehouse();
    w.stock.lumber = 50; s.rev++;
    const q = quote(s, 'apartment');
    expect(q).toMatchObject({ own: 13, buy: 0, cost: 910 });
    const c = s.owned.findIndex((o, i) => o && !index(s).grid.has(i));
    const r = g.dispatch({ type: 'build', def: 'apartment', ...cellPos(c) }) as { id: number };
    expect(s.cash).toBe(20000 - 910);
    expect(Object.values(s.vehicles).some((v) => v.kind === 'supplier' && v.target === r.id)).toBe(false);
    g.step(DAY);
    expect(s.structures[r.id].lumberDue).toBe(0);
  });
  it('upgrades once lumber arrives and the work is done', () => {
    const { g, s, w } = withWarehouse();
    expect(g.dispatch({ type: 'upgrade', id: w.id }).ok).toBe(true);
    expect(w.level).toBe(1);
    expect(g.dispatch({ type: 'upgrade', id: w.id }).ok).toBe(false);
    g.step(DAY);
    expect(w).toMatchObject({ level: 2, upgrading: false, lumberDue: 0 });
    expect(s.structures[w.id].slots).toBe(8);
  });
  it('replaces lumber lost when its warehouse is demolished', () => {
    const { g, s, w } = withWarehouse();
    w.stock.lumber = 50; s.rev++;
    const c = s.owned.findIndex((o, i) => o && !index(s).grid.has(i));
    const r = g.dispatch({ type: 'build', def: 'apartment', ...cellPos(c) }) as { id: number };
    g.dispatch({ type: 'demolish', id: w.id });
    g.step(DAY);
    expect(s.structures[r.id].lumberDue).toBe(0);
  });
  it('gives no profit from building and cancelling', () => {
    const g = new Game(createState(1)), s = g.state;
    s.market.lumber = 0.6;
    const { id } = g.dispatch({ type: 'build', def: 'highrise', c: 4, r: 4 }).ok ? { id: 0 } : (g.dispatch({ type: 'build', def: 'arcade', c: 4, r: 4 }) as { id: number });
    g.dispatch({ type: 'demolish', id });
    expect(s.cash).toBeLessThan(5500);
    g.step(200);
    expect(Object.values(s.vehicles).some((v) => v.kind === 'supplier')).toBe(false);
  });
  it('stores bought lumber in a warehouse', () => {
    const { g, w } = withWarehouse(), before = w.stock.lumber ?? 0;
    expect(g.dispatch({ type: 'buyLumber', qty: 24 }).ok).toBe(true);
    g.step(200);
    expect(w.stock.lumber).toBe(before + 24);
  });
});

describe('bank', () => {
  const town = () => { const g = new Game(createState(1)); return { g, s: g.state }; };
  const borrow = (g: Game, amount: number) => g.dispatch({ type: 'borrow', amount }).ok, repay = (g: Game, amount: number) => g.dispatch({ type: 'repay', amount }).ok;
  it('lends up to a limit, and adds interest every midnight', () => {
    const { g, s } = town();
    expect(borrow(g, 50000)).toBe(false);
    expect(borrow(g, 1000)).toBe(true);
    expect(s.cash).toBe(6500);
    expect(owed(s)).toBe(1000);
    const first = interestOn(s, 1000);
    g.step(DAY);
    expect(owed(s)).toBe(1000 + first);
    g.step(DAY);
    expect(owed(s)).toBe(1000 + first + interestOn(s, 1000 + first));
  });
  it('adds new loans to the same debt, and moves the due date by how much was added', () => {
    const { g, s } = town();
    borrow(g, 1000); g.step(6 * DAY);
    const before = owed(s), due = s.bank.due;
    borrow(g, 100);
    expect(owed(s)).toBe(before + 100);
    expect(s.bank.due).toBeGreaterThan(due);
    expect(s.bank.due - due).toBeLessThan(DAY);
  });
  it('never takes money by itself, and warns before the due date', () => {
    const { g, s } = town(), heard: string[] = [];
    g.on((e) => { if (e.type === 'toast') heard.push(e.text); });
    borrow(g, 1000); const due = s.bank.due;
    let before = s.cash; g.step(1); expect(s.cash).toBe(before);
    for (let day = 0; day < 14; day++) { before = owed(s); g.step(DAY); expect(owed(s)).toBeGreaterThan(before); }
    expect(s.bank.due).toBe(due);
    expect(heard.filter((x) => x.includes('due in two days'))).toHaveLength(1);
    expect(heard.filter((x) => x.includes('overdue'))).toHaveLength(1);
  });
  it('stops adding interest a season after the due date', () => {
    const { g, s } = town();
    borrow(g, 1000); g.step(25 * DAY);
    const most = owed(s);
    expect(most).toBeLessThan(2200);
    g.step(3 * DAY);
    expect(owed(s)).toBe(most);
  });
  it('raises the credit score for paying early, more the sooner it is, and then lends more for less', () => {
    const after = (days: number) => { const { g, s } = town(); borrow(g, 1000); g.step(days * DAY); s.cash = 9000; repay(g, 9000); expect(owed(s)).toBe(0); return s; };
    const fresh = town().s, soon = after(1), later = after(8);
    expect(later.bank.credit).toBeGreaterThan(fresh.bank.credit);
    expect(soon.bank.credit).toBeGreaterThan(later.bank.credit);
    expect(soon.cash).toBeGreaterThan(later.cash);
    expect(interestRate(soon)).toBeLessThan(interestRate(fresh));
    expect(creditLimit(soon)).toBeGreaterThan(creditLimit(fresh));
  });
  it('lends a new town a little, and about $20,000 once it has a great rating', () => {
    const { s } = town(), at = (credit: number) => { s.bank.credit = credit; return creditLimit(s); };
    expect(at(BANK.credit)).toBeGreaterThan(1500);
    expect(at(BANK.credit)).toBeLessThan(3000);
    expect(at(85)).toBeGreaterThan(18000);
    expect(at(85)).toBeLessThan(23000);
  });
  it('gives nothing for borrowing and paying back on the same day', () => {
    const { g, s } = town(), { credit } = s.bank;
    for (let i = 0; i < 5; i++) { borrow(g, 2000); repay(g, 2000); }
    expect(s.bank.credit).toBe(credit);
    // A small loan kept overnight doesn't vouch for a big one that wasn't.
    borrow(g, 100); g.step(DAY); const gain = creditGain(s); borrow(g, 1900);
    expect(creditGain(s)).toBeLessThanOrEqual(gain);
  });
  it('takes part of the debt, and never more than is owed', () => {
    const { g, s } = town();
    expect(repay(g, 100)).toBe(false);
    borrow(g, 1000);
    expect(repay(g, 400)).toBe(true);
    expect(owed(s)).toBe(600);
    expect(repay(g, 99999)).toBe(true);
    expect(s.cash).toBe(5500);
  });
  it('marks a late town down, and lends no more until it has paid', () => {
    const { g, s } = town();
    borrow(g, 1000); g.step(13 * DAY);
    expect(isBehind(s)).toBe(true);
    expect(s.bank.credit).toBeLessThan(BANK.credit);
    expect(borrow(g, 500)).toBe(false);
    const { credit } = s.bank;
    s.cash = 9000; repay(g, 9000);
    expect(isBehind(s)).toBe(false);
    expect(s.bank.credit).toBe(credit);
    expect(borrow(g, 500)).toBe(true);
  });
  it('turns the loans in a version 9 save into one debt', () => {
    const s = JSON.parse(town().g.save()); s.version = 9; delete s.bank;
    s.loans = [{ id: 1, amount: 1000, left: 1100, daily: 92, behind: 0 }, { id: 2, amount: 500, left: 275, daily: 46, behind: 46 }];
    const g = Game.load(JSON.stringify(s))!;
    expect(owed(g.state)).toBe(1250);
    expect(isBehind(g.state)).toBe(false);
    expect('loans' in g.state).toBe(false);
  });
  it('offers credit before a grant', () => {
    const g = new Game(createState(1)), s = g.state;
    s.cash = -100; g.step(DAY);
    expect(s.cash).toBeLessThan(200);
    expect(s.log.some((l) => l.text.includes('bank is willing'))).toBe(true);
  });
});

it('upgrades saves from version 1', () => {
  const s = JSON.parse(play(1, 8).save());
  s.version = 1; delete s.bank; delete s.level; delete s.peakPop; delete s.stats.upgrades; s.taken.push('b-timber'); s.offers = [{ id: 1, reason: 'x', cards: ['b-timber', 'p-walk'] }];
  for (const x of Object.values<any>(s.structures)) { delete x.lumberDue; delete x.upgrading; }
  const g = Game.load(JSON.stringify(s))!;
  g.step(2 * DAY);
  expect(g.state).toMatchObject({ version: SAVE_VERSION, bank: { owed: 0 } });
  expect(g.state.offers[0].cards).toHaveLength(2);
  expect(g.state.offers[0].cards).toContain('p-walk');
  expect(g.state.offers[0].cards.every((id) => CARD[id])).toBe(true);
  expect(g.state.unlocked).toContain('mill');
});

describe('levels', () => {
  it('gives exactly one card per level', () => {
    const g = new Game(createState(2)), s = g.state;
    let levels = 0;
    g.on((e) => { if (e.type === 'level') levels++; });
    for (let m = 1; m <= 15 * DAY; m++) {
      g.step();
      if (m % 60) continue;
      // Leave the cards unpicked so they can be counted.
      const offers = s.offers; s.offers = []; botTurn(g); s.offers = [...offers, ...s.offers];
    }
    expect(s.level).toBeGreaterThan(5);
    expect(levels).toBe(s.level - 1);
    expect(s.offers.map((o) => o.reason)).toEqual(Array.from({ length: levels }, (_, i) => `Level ${i + 2}`));
    expect(s.unlocked).toEqual(expect.arrayContaining(['mill', 'fire', 'dump']));
  });
  it('cannot be farmed by evicting and reinviting', () => {
    const g = play(1, 5), s = g.state, before = xpOf(s);
    const p = index(s).people.find((q) => q.kind === 'resident')!;
    g.dispatch({ type: 'evict', person: p.id });
    expect(xpOf(s)).toBe(before);
  });
  it('starts older towns at the level they earned, without a flood of cards', () => {
    const s = JSON.parse(play(1, 12).save());
    s.version = 2; s.offers = []; delete s.level; delete s.peakPop; delete s.stats.upgrades;
    const g = Game.load(JSON.stringify(s))!;
    expect(g.state.level).toBeGreaterThan(4);
    expect(xpFor(g.state.level)).toBeLessThanOrEqual(xpOf(g.state));
    expect(levelProgress(g.state).now).toBeLessThan(levelProgress(g.state).need);
    g.step(60);
    expect(g.state.offers.length).toBeLessThan(2);
  });
});

it('trucks brake for the cow, never touch her, and carry on afterwards', () => {
  const g = new Game(createState(1)), s = g.state, y = 3;
  s.scenes = [{ id: 9001, kind: 'cow', pos: { x: 3, y }, trip: { pts: [{ x: 3, y }, { x: 4, y }, { x: 4, y: 1 }], len: 3, d: 0, speed: 0.02 }, until: s.time + 400 }];
  s.vehicles[9002] = { id: 9002, kind: 'bus', home: 0, state: 'toHome', pos: { x: 0, y }, trip: { pts: [{ x: 0, y }, { x: 9, y }], len: 9, d: 0, speed: 0.15 }, job: null, target: null, good: null, cargo: 0, crew: [], timer: 0, load: 0 };
  let last = 1, closest = 9, slowest = 1, change = 0;
  for (let i = 0; i < 200 && s.vehicles[9002]; i++) {
    g.step();
    const v = s.vehicles[9002], d = s.scenes[0];
    if (!v) break;
    if (d) closest = Math.min(closest, Math.abs(v.pos.x - d.pos.x) + Math.abs(v.pos.y - d.pos.y));
    change = Math.max(change, Math.abs(v.pace! - last)); slowest = Math.min(slowest, v.pace!); last = v.pace!;
  }
  expect(closest).toBeGreaterThan(0.29);
  expect(slowest).toBeLessThan(0.2);
  expect(change).toBeLessThan(0.3);
  expect(s.vehicles[9002]).toBeUndefined();
});

describe('districts', () => {
  const why = (r: ReturnType<Game['dispatch']>) => (r.ok ? '' : r.error);
  const rich = (seed = 1, days = 3) => { const g = play(seed, days); g.state.cash = 1e6; g.state.rev++; return g; };
  /** Develops blocks in a line, which only works outward from the town. */
  const develop = (g: Game, blocks: [number, number][]) => { for (const [c, r] of blocks) expect(g.dispatch({ type: 'buyLand', c, r }), `${c},${r}`).toEqual({ ok: true }); };
  it('sells the rights in order, at a rising price, once a road reaches them', () => {
    const g = rich(), s = g.state, first = districtCost(s);
    expect(g.dispatch({ type: 'buyDistrict', id: 'southeast' })).toEqual({ ok: false, error: 'Buy South or East first.' });
    // Old Town starts one row short of its northern edge.
    expect(districtState(s, 'north')).toBe('later');
    expect(why(g.dispatch({ type: 'buyDistrict', id: 'north' }))).toMatch(/roads don't reach it/);
    develop(g, [[3, 0]]);
    const cash = s.cash;
    expect(districtState(s, 'north')).toBe('sale');
    expect(g.dispatch({ type: 'buyDistrict', id: 'north' }).ok).toBe(true);
    expect(s.cash).toBe(cash - first);
    expect(districtCost(s)).toBeGreaterThan(first);
    expect(s.owned.length).toBe(360);
  });
  it('has its blocks developed one at a time, from a road outward', () => {
    const g = rich(), s = g.state;
    expect(why(g.dispatch({ type: 'buyLand', c: 3, r: -1 }))).toMatch(/rights/);
    develop(g, [[3, 0]]); g.dispatch({ type: 'buyDistrict', id: 'north' });
    expect(why(g.dispatch({ type: 'build', def: 'park', c: 3, r: -1 }))).toMatch(/not been developed/);
    expect(why(g.dispatch({ type: 'buyLand', c: 3, r: -3 }))).toMatch(/touch/);
    const before = landCost(s);
    develop(g, [[3, -1]]);
    expect(landCost(s), 'one price, going up with every block').toBeGreaterThan(before);
    expect(why(g.dispatch({ type: 'buyLand', c: 3, r: -1 }))).toMatch(/already/);
    expect(g.dispatch({ type: 'build', def: 'park', c: 3, r: -1 }).ok).toBe(true);
  });
  it('charges more for every block, and never starts again in a new district', () => {
    const s = createState(1); s.districts.push('north', 'east');
    for (let n = 0, i = 0; i < s.owned.length; i++) { const { c, r } = cellPos(i); if (!s.owned[i] && isOpen(s, c, r)) { expect(landCost(s)).toBe(200 + n * 35); s.owned[i] = true; n++; } }
  });
  /** Whether a point is on a stretch of road that exists. */
  const onRoad = (s: Game['state'], { x, y }: { x: number; y: number }) => {
    const near = (v: number) => Math.abs(v - Math.round(v)) < 1e-6, [X, Y] = [Math.round(x), Math.round(y)];
    if (near(x) && near(y)) return roadOpen(s, X, Y);
    return near(y) ? hasStreet(s, Math.floor(x), Y) : near(x) && hasAvenue(s, X, Math.floor(y));
  };
  it('finds the shortest way by road through towns of any shape', () => {
    let round = 0, bends = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const s = createState(seed), roll = (n: number) => Math.floor(rand(s) * n);
      s.districts = DISTRICTS.map((d) => d.id);
      // Straggly arms reaching out, as the worst sort of player would build.
      for (let k = 0; k < 40; k++) { const next = s.owned.flatMap((_, i) => (canBuyLand(s, cellPos(i).c, cellPos(i).r) ? [i] : [])); s.owned[next[seed % 2 ? roll(next.length) : next.length - 1 - roll(3)]] = true; }
      const blocks = s.owned.flatMap((o, i) => (o ? [cellPos(i)] : []));
      const door = () => { const q = blocks[roll(blocks.length)]; return { x: q.c + 0.5, y: q.r + 1 }; };
      const avenue = () => { const q = blocks[roll(blocks.length)]; return { x: q.c, y: q.r + 0.3 }; };
      for (let k = 0; k < 30; k++) {
        const a = k % 5 ? door() : avenue(), b = k % 7 ? door() : { x: 0, y: 3 }, t = makeTrip(s, a, b, 1);
        expect(t.pts[0]).toEqual(a); expect(t.pts[t.pts.length - 1]).toEqual(b);
        for (let d = 0; d <= t.len; d += 0.1) if (!onRoad(s, along(t, d))) throw new Error(`seed ${seed}: off the road between ${JSON.stringify(t.pts)}`);
        const back = makeTrip(s, b, a, 1), direct = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        expect(back.len, 'as far there as back').toBeCloseTo(t.len, 6);
        expect(t.len).toBeCloseTo(shortest(s, a, b), 6);
        if (t.len > direct + 1.01) round++;
        bends = Math.max(bends, t.pts.length);
      }
    }
    expect(round, 'some trips had to go round').toBeGreaterThan(20);
    expect(bends).toBeLessThan(16);
  });
  /** The same answer by brute force: relax every stretch of road until nothing gets shorter. */
  function shortest(s: Game['state'], a: { x: number; y: number }, b: { x: number; y: number }) {
    const far = new Map<string, number>(), key = (x: number, y: number) => `${x},${y}`, ends = (p: { x: number; y: number }) => (Number.isInteger(p.x) && Number.isInteger(p.y) ? [[p.x, p.y]] : Number.isInteger(p.y) ? [[Math.floor(p.x), p.y], [Math.ceil(p.x), p.y]] : [[p.x, Math.floor(p.y)], [p.x, Math.ceil(p.y)]]);
    const gap = (p: { x: number; y: number }, [x, y]: number[]) => Math.abs(p.x - x) + Math.abs(p.y - y);
    for (const e of ends(a)) far.set(key(e[0], e[1]), gap(a, e));
    for (let more = true; more;) {
      more = false;
      const join = (p: string, q: string) => { for (const [m, n] of [[p, q], [q, p]]) if ((far.get(m) ?? Infinity) + 1 < (far.get(n) ?? Infinity)) { far.set(n, far.get(m)! + 1); more = true; } };
      for (let y = -6; y <= 12; y++) for (let x = 0; x <= 20; x++) { if (hasStreet(s, x, y)) join(key(x, y), key(x + 1, y)); if (hasAvenue(s, x, y)) join(key(x, y), key(x, y + 1)); }
    }
    const round = Math.min(...ends(b).map((e) => (far.get(key(e[0], e[1])) ?? Infinity) + gap(b, e)));
    // Two points on one stretch needn't go to its end.
    const same = (a.y === b.y && Number.isInteger(a.y) && Math.floor(a.x) === Math.floor(b.x)) || (a.x === b.x && Number.isInteger(a.x) && Math.floor(a.y) === Math.floor(b.y));
    return same ? Math.min(round, Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) : round;
  }
  it('keeps everyone on roads that exist, in a town with arms', () => {
    const g = rich(3, 6), s = g.state;
    s.wild = [];
    develop(g, [[4, 0], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [2, 5]]);
    for (const id of ['north', 'south', 'east']) expect(g.dispatch({ type: 'buyDistrict', id }).ok).toBe(true);
    develop(g, [[4, -1], [4, -2], [4, -3], [3, -3], [2, 6], [2, 7], [10, 4], [11, 4], [12, 4], [12, 3], [12, 2]]);
    for (const [def, c, r] of [['apartment', 3, -3], ['apartment', 12, 2], ['arcade', 12, 4], ['stand', 2, 7], ['warehouse', 10, 4]] as const) expect(g.dispatch({ type: 'build', def, c, r }).ok).toBe(true);
    let far = 0;
    for (let i = 0; i < 6 * DAY; i++) {
      g.step();
      if (i % 5) continue;
      for (const m of [...Object.values(s.people), ...Object.values(s.vehicles)]) {
        if (!m.trip) continue;
        if (!onRoad(s, m.pos)) throw new Error(`off the road at ${m.pos.x},${m.pos.y}`);
        if (m.pos.x > 10.5) far++;
      }
    }
    expect(far).toBeGreaterThan(0);
  });
  it('leaves the blocks of older towns developed, and gets people home if their road has gone', () => {
    const g = rich(2, 8), s = g.state;
    s.districts.push('north'); s.owned = s.owned.map((o, i) => o || cellPos(i).r < 0);
    const p = Object.values(s.people).find((q) => q.kind === 'resident')!;
    // Mid-stroll through what is now forest.
    p.at = null; p.doing = 'idle'; p.target = null; p.trip = null; p.pos = { x: 8, y: 2.5 }; p.until = s.time + 1;
    const n = Game.load(g.save())!;
    expect(n.state.owned.filter(Boolean)).toHaveLength(s.owned.filter(Boolean).length);
    n.step(DAY);
    expect(onRoad(n.state, n.state.people[p.id].pos) || n.state.people[p.id].at !== null).toBe(true);
  });
  it('moves older saves onto the bigger map unchanged', () => {
    const g = play(1, 10), s = JSON.parse(g.save());
    const owned = s.owned.filter(Boolean).length;
    s.version = 3; delete s.districts;
    s.owned = Array.from({ length: 60 }, (_, i) => s.owned[cell(i % 10, Math.floor(i / 10))]);
    for (const k of ['wine', 'coffee']) { delete s.market[k]; delete s.keep[k]; }
    const n = Game.load(JSON.stringify(s))!;
    expect(n.state.owned.filter(Boolean)).toHaveLength(owned);
    for (const x of index(n.state).structures) expect(n.state.owned[cell(x.c, x.r)]).toBe(true);
    for (const k of ALL_GOODS) expect(n.state.market[k]).toBeGreaterThan(0);
    n.step(DAY);
  });
});

it('runs a full six-district city, with every structure in use, fast enough for top speed', () => {
  const g = new Game(createState(7)), s = g.state;
  s.cash = 1e8; s.level = 40; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.crops = ALL_GOODS.slice(); s.rev++;
  s.districts = DISTRICTS.map((d) => d.id); s.owned = s.owned.map(() => true); s.rev++;
  // A quarter of the blocks are big housing; the rest cycle through everything else.
  const rest = STRUCTURE_LIST.filter((d) => !d.beds && !d.climate), late: string[] = []; let next = 0;
  // All of the land is built on here, so there is a mountain to spare for a mine only if one block is kept back.
  const peak = cell(5, 3); s.wild = [{ kind: 'mountain', name: 'Bump', cells: [peak] }]; s.owned[peak] = false; s.rev++;
  // Whatever needs the sea or a mountain waits for the next block that has some.
  const turn = (c: number, r: number): string => { const k = late.findIndex((d) => !siteWait(s, d, c, r)); if (k >= 0) return late.splice(k, 1)[0]; const d = rest[next++ % rest.length]; if (!(d.coast || d.beside) || !siteWait(s, d.id, c, r)) return d.id; late.push(d.id); return turn(c, r); };
  s.owned.forEach((_, i) => {
    const { c, r } = cellPos(i);
    g.dispatch({ type: 'build', def: i % 4 === 0 ? (i % 8 ? 'highrise' : 'skyscraper') : turn(c, r), c, r });
  });
  const used = new Set(index(s).structures.map((x) => x.def)); expect(rest.filter((d) => d.id !== 'camp' && !used.has(d.id)).map((d) => d.id)).toEqual([]);
  for (const x of index(s).structures) { x.lumberDue = 0; x.buildLeft = 0; }
  g.step(4 * DAY);
  s.cash = 1e8;
  // Fill the beds at once instead of waiting weeks.
  for (let k = 0; k < 6; k++) { for (const p of index(s).people) if (p.kind === 'visitor') { p.happiness = 90; g.dispatch({ type: 'invite', person: p.id }); } g.step(300); }
  const t0 = performance.now(); g.step(DAY); const ms = (performance.now() - t0) / DAY;
  console.log(`full city: ${index(s).people.length} people, ${index(s).structures.length} structures, ${ms.toFixed(2)} ms a tick`);
  // A few blocks stay empty, because there can only be one airport and one cruise terminal.
  expect(index(s).structures.length).toBeGreaterThan(345);
  // Top speed at night is 240 ticks a second.
  expect(ms).toBeLessThan(2.5);
  for (const x of index(s).structures) statusOf(s, x);
}, 20000);

describe('the lake', () => {
  it('changes with the season', () => {
    const g = new Game(createState(1)), s = g.state, p = index(s).people[0];
    const at = (day: number, w: 'clear' | 'rain') => { s.time = day * DAY + 720; s.weather = w; return [0, 1, 2].map((d) => { s.time += d ? DAY : 0; return lakeActivity(s, p); }); };
    expect(at(13, 'clear')).toContain('swim');
    expect(at(13, 'rain')).not.toContain('swim');
    expect(at(37, 'clear')).toEqual(['skate', 'skate', 'skate']);
  });
  it('gives people fish that trucks take into town', () => {
    const g = play(1, 6), s = g.state;
    s.cash = 50000; s.unlocked.push('lake'); s.weather = 'cloudy'; s.weatherUntil = s.time + 20 * DAY; s.rev++;
    const i = s.owned.findIndex((o, k) => o && !index(s).grid.has(k));
    const { id } = g.dispatch({ type: 'build', def: 'lake', ...cellPos(i) }) as { id: number };
    let caught = 0, trucked = false;
    for (let m = 0; m < 6 * DAY; m++) { g.step(); caught = Math.max(caught, s.structures[id].stock.fish ?? 0); trucked ||= s.jobs.some((j) => j.good === 'fish' && j.loaded); }
    expect(caught).toBeGreaterThan(5);
    expect(trucked).toBe(true);
  });
});

describe('upgrades', () => {
  const built = (def: string, level: number) => {
    const g = new Game(createState(1)), s = g.state;
    s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.rev++;
    const { id } = g.dispatch({ type: 'build', def, c: 3, r: 3 }) as { id: number }, x = s.structures[id];
    x.lumberDue = x.buildLeft = 0; x.level = level; s.vehicles = {}; s.rev++;
    return { g, s, x };
  };
  it('cost less than building new, then the same', () => {
    const { s, x } = built('arcade', 1);
    expect(upgradeQuote(s, x).cost).toBe(660);
    x.level = 2;
    expect(upgradeQuote(s, x).cost).toBe(1100);
  });
  it('homes lift their neighbours', () => {
    const { s, x } = built('apartment', 1), before = appealAt(s, 4, 3);
    x.level = 3; s.rev++;
    expect(appealAt(s, 4, 3)).toBe(before + 4);
  });
  it('top farms grow in snow, others do not', () => {
    for (const level of [2, 3]) {
      const { g, s, x } = built('farm', level);
      x.farm!.phase = 'grow'; s.time = 9 * 60; s.weather = 'snow'; s.weatherUntil = 1e9;
      g.step(400);
      expect(x.farm!.progress > 0).toBe(level === 3);
    }
  });
  it('top attractions draw a bigger crowd to town', () => {
    const { s, x } = built('arcade', 2), before = expectedVisitors(s);
    x.level = 3; s.rev++;
    expect(expectedVisitors(s)).toBeGreaterThan(before);
  });
  /** Puts the first few residents on the payroll, at work or at home. */
  const employ = ({ s, x }: ReturnType<typeof built>, n: number, onShift: boolean) => {
    const crew = index(s).people.filter((p) => p.kind === 'resident').slice(0, n);
    expect(crew).toHaveLength(n);
    for (const p of crew) { p.job = x.id; p.at = onShift ? x.id : p.home; p.doing = onShift ? 'work' : 'sleep'; p.trip = null; }
    s.rev++;
  };
  it('top homes have happier residents', () => {
    const gain = (level: number) => {
      const { s, x } = built('apartment', level), p = index(s).people[0];
      p.home = x.id; s.rev++;
      return happinessTarget(s, p).find((r) => r.label === 'Roof garden')?.value ?? 0;
    };
    expect(gain(2)).toBe(0);
    expect(gain(3)).toBe(7);
  });
  it('top indoor farms grow 25% faster, whatever the weather', () => {
    const rate = (level: number, weather: 'clear' | 'snow') => {
      const { s, x } = built('mushroom', level);
      s.weather = weather;
      return growthFactor(s, x);
    };
    expect(rate(2, 'clear')).toBeGreaterThan(0);
    for (const w of ['clear', 'snow'] as const) expect(rate(3, w) / rate(2, w)).toBeCloseTo(1.25);
  });
  it('top factories keep working with nobody on shift, but only if they have staff', () => {
    const made = (level: number, staff: number) => {
      const b = built('mill', level), { s, x } = b, r = defOf(x).recipe!;
      if (staff) employ(b, staff, false);
      x.stock[r.in] = r.inQty * 3;
      for (let m = 0; m < 600; m++) updateStructures(s, () => {});
      return x.stock[r.out] ?? 0;
    };
    expect(made(2, 1)).toBe(0);
    expect(made(3, 0)).toBe(0);
    expect(made(3, 1)).toBeGreaterThan(0);
  });
  it('a top factory running at night says so', () => {
    const b = built('mill', 3), r = defOf(b.x).recipe!;
    employ(b, 1, false);
    b.x.stock[r.in] = r.inQty * 3;
    expect(statusOf(b.s, b.x).long).toMatch(/night machines/i);
    b.x.level = 2; b.s.rev++;
    expect(statusOf(b.s, b.x).long).not.toMatch(/night machines/i);
  });
  it('trucks from top depots drive 40% faster', () => {
    for (const def of ['warehouse', 'depot']) {
      const speed = (level: number) => {
        const g = play(1, 6), s = g.state, seen = new Set<number>();
        for (const x of index(s).structures) if (isDepot(x)) { x.def = def; x.level = level; }
        s.vehicles = {}; s.jobs = []; s.rev++;
        for (let m = 0; m < 2 * DAY; m++) { g.step(); for (const v of Object.values(s.vehicles)) if (v.kind === 'truck' && v.trip) seen.add(v.trip.speed); }
        expect(seen.size, `${def} level ${level}`).toBe(1);
        return [...seen][0];
      };
      expect(speed(3) / speed(2)).toBeCloseTo(1.4);
    }
  });
  it('top builders count double', () => {
    const bonus = (level: number) => {
      const b = built('builders', level), idle = buildSpeed(b.s);
      employ(b, 2, true);
      return buildSpeed(b.s) - idle;
    };
    expect(bonus(2)).toBeGreaterThan(0);
    expect(bonus(3)).toBeCloseTo(bonus(2) * 2);
  });
  it('top fire stations prevent fires within three blocks, and no further', () => {
    const fires = (level: number) => {
      const { s, x } = built('fire', level), count = { near: 0, far: 0 };
      for (let c = 0; c < 10; c++) for (let r = 0; r < 6; r++) if (!index(s).grid.has(cell(c, r))) {
        const id = s.nextId++;
        s.structures[id] = { ...structuredClone(x), id, def: 'park', level: 1, c, r };
        s.rev++;
      }
      s.weather = 'clear';
      for (let m = 0; m < 30 * DAY; m++) {
        updateStructures(s, () => {});
        for (const q of index(s).structures) if (q.fire > 0) { q.fire = 0; count[Math.max(Math.abs(q.c - x.c), Math.abs(q.r - x.r)) <= 3 ? 'near' : 'far']++; }
      }
      return count;
    };
    const two = fires(2), three = fires(3);
    expect(two.near).toBeGreaterThan(0);
    expect(three.near).toBe(0);
    expect(three.far).toBeGreaterThan(0);
  });
  it('top dumps stop bothering the neighbours', () => {
    const { s, x } = built('dump', 2), smelly = appealAt(s, 4, 3);
    x.level = 3; s.rev++;
    expect(appealAt(s, 4, 3)).toBe(smelly - STRUCTURES.dump.aura);
    expect(STRUCTURES.dump.aura).toBeLessThan(0);
  });
  it('critics visit top restaurants and can fill the town', () => {
    const g = play(1, 12), s = g.state, x = index(s).structures.find((q) => q.def === 'stand')!;
    x.level = 3; x.price = 1; s.rev++;
    let raves = 0;
    for (let m = 0; m < 40 * DAY; m++) { g.step(); x.stock.corn = 20; x.trash = 0; if (s.log[0]?.text.startsWith('Five stars') && s.log[0].t === s.time) raves++; }
    expect(raves).toBeGreaterThan(0);
    expect(index(s).people.filter((p) => p.critic).length).toBeLessThan(2);
  }, 20000); // 40 days of play, which is slow on a busy computer
});

describe('late-game money', () => {
  it('exporting a lot of one good lowers its price, and it recovers', () => {
    // Prices also drift by chance, so look at several towns.
    const lows = Array.from({ length: 10 }, (_, k) => {
      const g = new Game(createState(k + 1)), s = g.state;
      s.owned = s.owned.map(() => true); s.cash = 1e5; s.rev++;
      const { id } = g.dispatch({ type: 'build', def: 'warehouse', c: 5, r: 4 }) as { id: number }, x = s.structures[id];
      x.buildLeft = x.lumberDue = 0; s.rev++;
      let low = 1;
      for (let d = 0; d < 4; d++) { x.stock.corn = 300; g.step(DAY); low = Math.min(low, s.market.corn); }
      expect(s.stats.exports).toBeGreaterThan(0);
      s.structures[id].stock = {}; s.market.corn = 0.45; g.step(8 * DAY);
      expect(s.market.corn).toBeGreaterThan(0.65);
      return low;
    });
    expect(lows.reduce((a, b) => a + b) / lows.length).toBeLessThan(0.9);
  });
  it('later goals get further and further apart', () => {
    const pops = Array.from({ length: 90 }, (_, i) => milestoneAt(i)).filter((m) => m.metric === 'pop').slice(-6).map((m) => m.target);
    for (let i = 2; i < pops.length; i++) expect(pops[i] - pops[i - 1]).toBeGreaterThanOrEqual(pops[i - 1] - pops[i - 2]);
  });
});

describe('day length', () => {
  const length = (day: number) => { const q = sunOf(day * DAY); return q.set - q.rise; };
  it('is longest in summer, shortest in winter, and changes gently', () => {
    const days = Array.from({ length: 48 }, (_, d) => length(d));
    expect(seasonOf(days.indexOf(Math.max(...days)) * DAY)).toBe('summer');
    expect(seasonOf(days.indexOf(Math.min(...days)) * DAY)).toBe('winter');
    for (let d = 1; d < 48; d++) expect(Math.abs(days[d] - days[d - 1])).toBeLessThan(25);
    // The same amount of sun over a year as before, so farms are neither helped nor hurt.
    expect(days.reduce((a, b) => a + b) / 48).toBeCloseTo(840, 0);
  });
  it('decides when it is dark', () => {
    expect(isDaytime(14 * DAY + 21 * 60)).toBe(true);
    expect(isDaytime(38 * DAY + 19 * 60)).toBe(false);
  });
});

describe('street names', () => {
  it('gives every road its own name, kept through a save', () => {
    const s = createState(4), names = new Set<string>();
    for (let y = -6; y <= 12; y++) names.add(streetName(s, y));
    for (let x = 0; x <= 20; x++) names.add(avenueName(s, x));
    expect(names.size).toBe(40);
    expect([...names].join()).not.toContain('undefined');
    expect(streetName(s, 3)).toBe('Main Street');
    expect(streetName(Game.load(new Game(s).save())!.state, 1)).toBe(streetName(s, 1));
    expect(streetName(createState(5), 1) + streetName(createState(5), 2)).not.toBe(streetName(s, 1) + streetName(s, 2));
  });
  it('names the roads of a version 4 town and adds the new crops to its market', () => {
    const g = play(1, 3), s = JSON.parse(g.save());
    s.version = 4; delete s.streets; delete s.market.rice; delete s.keep.rice;
    const n = Game.load(JSON.stringify(s))!.state;
    expect(addressOf(n, { c: 19, r: 11 })).toMatch(/^40 \w+ Street$/);
    expect(n.market.rice).toBe(1);
    expect(n.cash).toBe(g.state.cash);
  });
});

describe('the camp', () => {
  const camp = (g: Game) => index(g.state).structures.find(isCamp);
  const homeless = () => {
    const g = new Game(createState(1)), s = g.state;
    s.cash = 1e5; s.rev++;
    const flats = index(s).structures.find((x) => x.def === 'apartment')!, at = { c: flats.c, r: flats.r };
    g.dispatch({ type: 'demolish', id: flats.id });
    return { g, s, at };
  };
  it('takes in people whose home is demolished, somewhere else', () => {
    const { g, s, at } = homeless(), x = camp(g)!;
    expect(index(s).homes.get(x.id)).toHaveLength(4);
    expect({ c: x.c, r: x.r }).not.toEqual(at);
    expect(happinessTarget(s, index(s).homes.get(x.id)![0]).find((r) => r.label === 'Living in a tent')?.value).toBe(-12);
  });
  it('packs up by itself once there are homes', () => {
    const { g, s, at } = homeless();
    const { id } = g.dispatch({ type: 'build', def: 'apartment', ...at }) as { id: number };
    g.step(2 * DAY);
    expect(camp(g)).toBeUndefined();
    expect(index(s).homes.get(id)!.length).toBeGreaterThanOrEqual(4);
  });
  it('can become apartments for less, with everyone staying', () => {
    const { g, s } = homeless(), x = camp(g)!, cash = s.cash;
    const { cost } = upgradeQuote(s, x);
    expect(cost).toBeLessThan(quote(s, 'apartment').cost);
    expect(g.dispatch({ type: 'upgrade', id: x.id }).ok).toBe(true);
    expect(cash - s.cash).toBe(cost);
    g.step(DAY);
    expect(s.structures[x.id]).toMatchObject({ def: 'apartment', level: 1, upgrading: false });
    expect(index(s).homes.get(x.id)!.length).toBeGreaterThanOrEqual(4);
  });
  it('moves people on when demolished, without pitching another', () => {
    const { g, s } = homeless();
    g.dispatch({ type: 'demolish', id: camp(g)!.id });
    expect(camp(g)).toBeUndefined();
    expect(index(s).people.filter((p) => p.kind === 'resident')).toHaveLength(0);
  });
  it('appears for job seekers only when there is land to spare, and never grows past six', () => {
    for (const spare of [true, false]) {
      const g = new Game(createState(2)), s = g.state, farm = index(s).structures.find((x) => x.def === 'farm')!;
      farm.slots = 20;
      const flats = index(s).structures.find((x) => x.def === 'apartment')!;
      flats.repairLeft = 1e9;
      if (!spare) s.owned = s.owned.map((o, i) => o && index(s).grid.has(i));
      s.rev++;
      for (let i = 0; i < 600; i++) { jobSeekers(s, () => {}); s.rev++; }
      expect(index(s).structures.filter(isCamp)).toHaveLength(spare ? 1 : 0);
      if (spare) { expect(index(s).homes.get(camp(g)!.id)).toHaveLength(6); rehouse(s); expect(camp(g)).toBeDefined(); }
    }
  });
  it('cannot be built by the player', () => {
    expect(STRUCTURE_LIST.some((d) => d.id === 'camp')).toBe(false);
    expect(new Game(createState(1)).dispatch({ type: 'build', def: 'camp', c: 3, r: 3 }).ok).toBe(false);
  });
});

describe('new field crops', () => {
  const rate = (crop: 'corn' | 'potato' | 'rice', weather: 'clear' | 'rain' | 'snow', level = 1) => {
    const s = createState(1), x = index(s).structures.find((q) => q.def === 'farm')!;
    s.time = 720; s.weather = weather; x.level = level; x.farm!.crop = crop;
    return growthFactor(s, x);
  };
  it('a new farm starts with one nobody grows yet, then with whatever is grown least', () => {
    const g = new Game(createState(1)), s = g.state; s.cash = 1e6; s.crops = ['strawberry', 'corn', 'rice'];
    const free = s.owned.flatMap((o, i) => (o && !index(s).grid.has(i) ? [cellPos(i)] : []));
    const crops = free.slice(0, 4).map(({ c, r }) => { expect(g.dispatch({ type: 'build', def: 'farm', c, r }).ok).toBe(true); return index(s).grid.get(cell(c, r))!.farm!.crop; });
    expect(crops).toEqual(['corn', 'rice', 'strawberry', 'corn']);
  });
  it('potatoes grow in snow and rice loves rain', () => {
    expect(rate('corn', 'snow')).toBe(0);
    expect(rate('potato', 'snow')).toBeGreaterThan(0.5);
    expect(rate('rice', 'rain')).toBeGreaterThan(rate('rice', 'clear'));
    expect(rate('rice', 'rain', 3)).toBe(rate('rice', 'rain'));
    expect(rate('corn', 'rain', 3)).toBe(rate('corn', 'clear'));
  });
  it('one blueprint can bring two crops', () => {
    const g = new Game(createState(1)), s = g.state;
    s.blueprints = 2; s.level = 4;
    g.dispatch({ type: 'choosePlan', plan: 'wheat' }); g.dispatch({ type: 'choosePlan', plan: 'roots' });
    expect(s.crops).toEqual(expect.arrayContaining(['potato', 'carrot']));
  });
});

describe('a fresh start', () => {
  const fresh = (seed = 1) => new Game(createState(seed, 'Newtown', 'fresh'));
  const state = (g: Game, id: string) => guideSteps(g.state).find((q) => q.id === id)?.state;
  const lots = (g: Game) => g.state.owned.flatMap((o, i) => (o && !index(g.state).grid.has(i) ? [cellPos(i)] : []));
  const run = (g: Game, days: number) => { for (let m = 1; m <= days * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); } };
  it('has four founders walking in, tents, and nothing else', () => {
    const g = fresh(), s = g.state;
    expect(index(s).structures.map((x) => x.def)).toEqual(['camp']);
    expect(index(s).people.filter((p) => p.kind === 'resident' && p.at === null)).toHaveLength(4);
    expect(s.cash).toBe(createState(1).cash + STRUCTURES.apartment.cost + STRUCTURES.farm.cost);
    g.step(30);
    expect(index(s).people.some((p) => p.trip)).toBe(true);
  });
  it('gets the first home open within three game hours, and the camp packs up', () => {
    const g = fresh();
    g.dispatch({ type: 'build', def: 'apartment', ...lots(g)[0] });
    g.step(180);
    expect(state(g, 'apartment')).toBe('done');
    g.step(60);
    expect(index(g.state).structures.map((x) => x.def)).toEqual(['apartment']);
  });
  it('accepts steps in any order', () => {
    const g = fresh();
    expect(guideNow(g.state)?.id).toBe('apartment');
    g.dispatch({ type: 'build', def: 'farm', ...lots(g)[0] });
    expect(state(g, 'farm')).toBe('wait');
    // It goes up in no time, and then it is back to whatever comes first.
    expect(guideNow(g.state)?.id).toBe('apartment');
    g.dispatch({ type: 'meet', person: index(g.state).people[0].id });
    expect(state(g, 'meet')).toBe('done');
  });
  const open = (g: Game, def: string) => { expect(g.dispatch({ type: 'build', def, ...lots(g)[0] }).ok, def).toBe(true); const x = index(g.state).structures.find((q) => q.def === def)!; x.buildLeft = 0; g.dispatch({ type: 'renameTown', name: 'Newtown' }); };
  const showing = (g: Game) => (['speed', 'people', 'extras', 'trade', 'cards', 'plans', 'bank', 'land'] as const).filter((q) => guideShows(g.state, q));
  const settleIn = (g: Game) => { for (const def of ['apartment', 'farm', 'warehouse', 'stand']) open(g, def); g.dispatch({ type: 'meet', person: index(g.state).people[0].id }); g.state.cash = 5000; };
  const heard = (g: Game, id: string) => g.dispatch({ type: 'heardGuide', id });
  it('asks for one thing at a time, and brings out the cards and buttons as it goes', () => {
    const g = fresh();
    expect(showing(g)).toEqual([]);
    expect(guideDefs(g.state)).toEqual(['apartment']);
    g.dispatch({ type: 'build', def: 'apartment', ...lots(g)[0] });
    expect(showing(g)).toEqual(['speed']);
    expect(guideNow(g.state)).toMatchObject({ id: 'apartment', state: 'wait' });
    index(g.state).structures.find((x) => x.def === 'apartment')!.buildLeft = 0; g.dispatch({ type: 'renameTown', name: 'Newtown' });
    expect(showing(g)).toEqual(['speed', 'people']);
    expect(guideNow(g.state)?.id).toBe('meet');
    expect(guideDefs(g.state)).toEqual(['apartment', 'farm']);
    g.dispatch({ type: 'meet', person: index(g.state).people[0].id });
    for (const [def, next] of [['farm', 'warehouse'], ['warehouse', 'stand']]) { expect(guideNow(g.state)?.id).toBe(def); open(g, def); expect(guideDefs(g.state)).toContain(next); }
    g.state.cash = 5000; open(g, 'stand');
    expect(showing(g)).toEqual(['speed', 'people', 'extras']);
    expect(guideDefs(g.state)).toBeNull();
  });
  it("doesn't make anyone watch a long job", () => {
    const g = fresh(); g.state.quick = 0;
    g.dispatch({ type: 'build', def: 'apartment', ...lots(g)[0] });
    expect(guideNow(g.state)?.id).toBe('meet');
    g.dispatch({ type: 'meet', person: index(g.state).people[0].id });
    expect(guideNow(g.state)?.id).toBe('farm');
    expect(guideDefs(g.state)).toEqual(['apartment', 'farm']);
  });
  it('gives each tip once, when it first matters, and then goes', () => {
    const g = fresh(), s = g.state;
    settleIn(g); g.dispatch({ type: 'renameTown', name: 'Newtown' });
    expect(guideNow(s)).toMatchObject({ kind: 'rest', id: 'grow' });
    s.stats.harvests = 1; g.step();
    expect(guideNow(s)?.id).toBe('harvest'); expect(guideShows(s, 'trade')).toBe(true);
    heard(g, 'harvest'); expect(guideNow(s)?.id).toBe('sell');
    s.stats.sales = 1; expect(guideNow(s)?.id).toBe('sale');
    heard(g, 'sale'); expect(guideNow(s)?.id).toBe('level');
    // The pack first, and the blueprints only once it has been dealt with.
    s.level = 2; s.blueprints = 1; s.offers.push({ id: 999, reason: 'Level 2', cards: [CARDS[0].id, CARDS[1].id] }); g.dispatch({ type: 'renameTown', name: 'Newtown' });
    expect(guideNow(s)?.id).toBe('pack'); expect(showing(g)).toContain('cards'); expect(showing(g)).not.toContain('plans');
    // Left for later, it is still what comes next.
    heard(g, 'pack'); expect(guideNow(s)).toMatchObject({ kind: 'rest', id: 'open' });
    g.dispatch({ type: 'pickCard', offer: 999, card: CARDS[0].id });
    expect(guideNow(s)?.id).toBe('plan'); expect(showing(g)).toContain('plans');
    heard(g, 'plan'); expect(guideNow(s)?.id).toBe('bye'); expect(showing(g)).not.toContain('land');
    heard(g, 'bye'); expect(guideNow(s)).toBeUndefined(); expect(showing(g)).toHaveLength(8);
    // The first order may take a while, so that tip can come after the goodbye.
    expect(s.guide).toBeDefined();
    s.orders.push({ id: 998, good: 'strawberry', qty: 5, filled: 0, accepted: false, until: s.time + DAY } as unknown as (typeof s.orders)[number]);
    expect(guideNow(s)?.id).toBe('order');
    heard(g, 'order'); expect(guideNow(s)).toBeUndefined();
    // And so may the first time the money runs out.
    s.cash = 40; expect(guideNow(s)?.id).toBe('loan');
    heard(g, 'loan'); expect(s.guide).toBeUndefined();
  });
  it('mentions the bank once when the money runs out, unless the player has been there', () => {
    const g = fresh(), s = g.state; settleIn(g);
    expect(guideNow(s)?.id).toBe('grow');
    s.cash = 40; expect(guideNow(s)?.id).toBe('loan'); expect(guideShows(s, 'bank')).toBe(true);
    heard(g, 'loan'); expect(guideNow(s)?.id).toBe('grow');
    const been = fresh(4); settleIn(been);
    expect(been.dispatch({ type: 'borrow', amount: 500 }).ok).toBe(true);
    been.state.cash = 40; expect(guideNow(been.state)?.id).toBe('grow');
  });
  it('shows everything by level 3, or when skipped, and never takes anything away again', () => {
    const g = fresh(); g.state.level = 3;
    expect(showing(g)).toHaveLength(8);
    const skipped = fresh(); skipped.dispatch({ type: 'endGuide' });
    expect(showing(skipped)).toHaveLength(8); expect(guideDefs(skipped.state)).toBeNull();
    const sold = fresh(3); settleIn(sold); sold.dispatch({ type: 'renameTown', name: 'Newtown' });
    sold.dispatch({ type: 'demolish', id: index(sold.state).structures.find((x) => x.def === 'stand')!.id });
    expect(guideShows(sold.state, 'extras')).toBe(true); expect(guideNow(sold.state)?.kind).toBe('rest');
  });
  it('leaves everything on the screen of a town that was being shown around before', () => {
    const g = fresh(); g.state.guide = { met: false, helped: [] };
    const old = Game.load(g.save())!;
    expect(showing(old)).toHaveLength(8);
    old.step(5); expect(showing(old)).toHaveLength(8); expect(guideNow(old.state)?.id).toBe('apartment');
  });
  it('steps aside for the harvest instead of waiting for it', () => {
    const g = fresh();
    for (const def of ['apartment', 'farm', 'warehouse', 'stand']) expect(g.dispatch({ type: 'build', def, ...lots(g)[0] }).ok, def).toBe(true);
    g.dispatch({ type: 'meet', person: index(g.state).people[0].id });
    expect(guideNow(g.state)?.state).toBe('wait');
    let m = 0;
    while (guideNow(g.state)?.kind !== 'rest' && m < 2 * DAY) { g.step(); m++; }
    expect(m).toBeLessThan(DAY);
    expect(g.state.stats.harvests).toBe(0);
    expect(guideNow(g.state)?.text).toMatch(/Crops take a day or two/);
    g.dispatch({ type: 'endGuide' });
    expect(guideNow(g.state)).toBeUndefined();
  });
  it('has its steps done within two days by following it, says goodbye within ten, and the first goals follow, on several seeds', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = fresh(seed);
      let day = 0;
      while (guideSteps(g.state).some((q) => q.state !== 'done') && day < 10) { run(g, 1); day++; }
      expect(day, `seed ${seed}`).toBeLessThanOrEqual(2);
      run(g, 6 - day); run(g, 4);
      expect(g.state.guide?.told?.includes('bye') ?? true, `seed ${seed}`).toBe(true);
      expect(g.state.goalsDone).toEqual(expect.arrayContaining([0, 1, 2, 3]));
    }
  }, 20000);
  it('can be skipped, and survives a save', () => {
    const g = Game.load(fresh().save())!;
    expect(guideNow(g.state)?.id).toBe('apartment');
    g.dispatch({ type: 'endGuide' });
    expect(guideSteps(g.state)).toEqual([]);
  });
  it('picks up a head start from where it is', () => {
    const s = createState(1);
    expect(guideSteps(s).filter((q) => q.state === 'done').map((q) => q.id)).toEqual(['apartment', 'farm']);
    expect(guideNow(s)?.id).toBe('meet'); expect(guideShows(s, 'people')).toBe(true); expect(guideShows(s, 'trade')).toBe(false);
    expect(index(s).structures.map((x) => x.def)).toEqual(['apartment', 'farm']);
  });
  const spend = (def: string) => (g: Game) => { for (const at of lots(g)) if (!g.dispatch({ type: 'build', def, ...at }).ok) break; };
  const mistakes: Record<string, (g: Game) => void> = {
    'only parks': spend('park'), 'only arcades': spend('arcade'), 'only warehouses': spend('warehouse'), 'only restaurants': spend('diner'),
    'only land': (g) => { for (let i = 0; i < 60; i++) for (let c = 0; c < 10; c++) for (let r = 0; r < 6; r++) g.dispatch({ type: 'buyLand', c, r }); },
    'sending the founders away': (g) => { g.dispatch({ type: 'demolish', id: index(g.state).structures[0].id }); },
    'doing nothing for a week': (g) => g.step(7 * DAY),
  };
  for (const [name, blunder] of Object.entries(mistakes)) it(`can recover from ${name}`, () => {
    const g = fresh(2);
    blunder(g);
    // Clear a few blocks if everything is full, as a player would.
    for (const x of index(g.state).structures.filter((q) => !isCamp(q)).slice(0, 5)) if (lots(g).length < 5) g.dispatch({ type: 'demolish', id: x.id });
    // How long it takes varies a lot with luck, so wait for it.
    for (let d = 0; d < 45 && ![0, 1, 2, 3].every((k) => g.state.goalsDone.includes(k)); d += 5) run(g, 5);
    expect(g.state.goalsDone).toEqual(expect.arrayContaining([0, 1, 2, 3]));
    expect(index(g.state).people.filter((p) => p.kind === 'resident').length).toBeGreaterThan(5);
  }, 20000);
});

describe('the lists that are kept', () => {
  it('never drift from what is really there', () => {
    const g = new Game(createState(4)), s = g.state; let came = 0, left = 0, last = new Set<number>();
    for (let h = 0; h < 24 * 14; h++) {
      botTurn(g); g.step(60);
      const ids = new Set(Object.keys(s.people).map(Number)); for (const id of ids) came += +!last.has(id); for (const id of last) left += +!ids.has(id); last = ids;
      expect(everyone(s)).toEqual(Object.values(s.people));
      const ix = index(s), all = Object.values(s.structures); expect(ix.structures).toEqual(all); expect([...ix.kinds.values()].flat()).toHaveLength(all.length);
      for (const [def, those] of ix.kinds) expect(those, def).toEqual(all.filter((x) => x.def === def));
      for (const x of all) expect(ix.grid.get(cell(x.c, x.r))).toBe(x);
    }
    expect(came).toBeGreaterThan(50); expect(left).toBeGreaterThan(20);
  });
});
