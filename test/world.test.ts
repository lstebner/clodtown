import { describe, expect, it } from 'vitest';
import { DAY, Game, ISLANDS, SHIP, STRUCTURES, cell, createState, index, islandsForSale, isKnown, PLANS, portOf, seasonAt, seasonOf, siteWait, buildWait, xpOf, type GameState, type SimEvent, type Structure } from '../src/sim';
import { SHARED } from '../src/sim/world';
import { place } from '../src/sim/util';
import { makePerson, settle } from '../src/sim/people';
import { botTurn } from '../scripts/bot';
import { cargoShips, offshore } from '../src/ui/theme';
import { Model, type Sheet } from '../src/ui/paper-kit';
import { foldFerry, foldFreighter, foldLanding, foldPier } from '../src/ui/paper-sea';

/** A rich town that has just bought the tropical island, looking at it. */
function pair(seed = 5) {
  const g = new Game(createState(seed)); g.first.cash = 1e6; g.first.guide = undefined; g.first.rev++;
  expect(g.dispatch({ type: 'buyIsland', island: 'tropical', name: 'Palm Bay' })).toEqual({ ok: true, id: 1 });
  return g;
}
/** Puts up a finished building, with somebody in every job. */
function put(s: GameState, def: string, c: number, r: number): Structure {
  s.owned[cell(c, r)] = true;
  const x = place(s, def, c, r); x.buildLeft = 0;
  const flats = Object.values(s.structures).find((q) => q.def === 'skyscraper') ?? (def === 'skyscraper' ? x : put(s, 'skyscraper', 1, 2));
  for (let i = 0; i < x.slots; i++) { const p = makePerson(s, 'resident'); settle(s, p, flats); p.job = x.id; p.pinned = true; p.shift = i % 2 ? 'late' : 'early'; p.at = null; p.pos = { x: c, y: r + 1 }; }
  s.rev++;
  return x;
}
/** Both ends of a shipping line: a warehouse and a port on each island. */
function linked() {
  const g = pair(), [home, isle] = g.towns;
  for (const s of g.towns) { for (const x of Object.values(s.structures)) { delete s.structures[x.id]; } for (const id of Object.keys(s.people)) delete s.people[+id]; s.wild = []; s.rev++; put(s, 'warehouse', 2, 2); put(s, 'port', 0, s === home ? 1 : 1); }
  const store = (s: GameState) => index(s).structures.find((x) => x.def === 'warehouse')!;
  return { g, home, isle, store };
}
const run = (g: Game, days: number, until: () => boolean = () => false) => { for (let i = 0; i < days * 24 && !until(); i++) g.step(60); };
const stock = (s: GameState, k: 'lumber' | 'coconut') => index(s).structures.reduce((n, x) => n + (x.stock[k] ?? 0), 0);

/** All the lumber in the world: stored, crated, at sea and on the road. */
const everywhere = (g: Game) => g.towns.reduce((n, s) => {
  const x = portOf(s), carried = Object.values(s.vehicles).reduce((k, v) => k + (v.good === 'lumber' ? v.cargo : 0), 0);
  return n + stock(s, 'lumber') + (x?.crates?.lumber ?? 0) + (x?.ship?.cargo.lumber ?? 0) + carried;
}, 0);

describe('an island of one', () => {
  it('has no world, and saves nothing about one', () => {
    const g = new Game(createState(1)); g.step(3 * DAY);
    expect(g.towns).toHaveLength(1);
    const s = JSON.parse(g.save()); expect('world' in s || 'kin' in s || 'shipIn' in s).toBe(false);
  });
  it('knows nothing of the tropics', () => {
    const s = createState(1);
    for (const p of PLANS.filter((q) => q.isle)) expect(isKnown(s, p)).toBe(false);
    expect(s.crops).not.toContain('coconut'); expect(s.unlocked).not.toContain('port');
  });
});

describe('buying an island', () => {
  it('costs a fortune', () => {
    const g = new Game(createState(2));
    expect(g.dispatch({ type: 'buyIsland', island: 'tropical', name: 'x' }).ok).toBe(false);
    expect(g.towns).toHaveLength(1);
    g.first.cash = 200000;
    expect(g.dispatch({ type: 'buyIsland', island: 'tropical', name: 'x' }).ok).toBe(true);
    expect(g.first.cash).toBe(200000 - ISLANDS.tropical.price!);
    expect(islandsForSale(g.first).map((q) => q.id)).not.toContain('tropical');
    expect(g.dispatch({ type: 'buyIsland', island: 'tropical', name: 'again' }).ok).toBe(false);
  });
  it('goes there, with founders, and brings what only it can have', () => {
    const g = pair(), s = g.state;
    expect(s.town).toBe('Palm Bay'); expect(g.at).toBe(1); expect(s.time).toBe(g.first.time);
    expect(index(s).people).toHaveLength(4); expect(s.guide).toBeUndefined();
    for (const q of g.towns) { expect(q.crops).toContain('coconut'); expect(q.unlocked).toEqual(expect.arrayContaining(['port', 'resort'])); }
    expect(g.dispatch({ type: 'goTo', town: 0 }).ok).toBe(true); expect(g.state).toBe(g.first);
    expect(g.dispatch({ type: 'goTo', town: 7 }).ok).toBe(false);
  });
});

describe('what islands share', () => {
  it('is one purse, one level and one set of blueprints', () => {
    const g = pair(), [home, isle] = g.towns, before = home.cash;
    expect(g.dispatch({ type: 'build', def: 'park', c: 1, r: 1 }).ok).toBe(true);
    expect(home.cash).toBeLessThan(before); expect(isle.cash).toBe(home.cash);
    g.step(12 * DAY);
    for (const k of SHARED) expect(isle[k], k).toEqual(home[k]);
  });
  it('charges interest and pays sponsors once a night, however many there are', () => {
    const g = pair(), [home] = g.towns;
    g.dispatch({ type: 'borrow', amount: 1000 }); home.sponsors = [{ daily: 50, days: 3 }]; for (const q of g.towns) q.sponsors = home.sponsors;
    const alone = new Game(createState(5)); alone.first.cash = 1e6; alone.dispatch({ type: 'borrow', amount: 1000 }); alone.first.sponsors = [{ daily: 50, days: 3 }];
    g.step(DAY); alone.step(DAY);
    expect(g.first.bank.owed).toBe(alone.first.bank.owed); expect(g.first.sponsors![0].days).toBe(alone.first.sponsors![0].days);
  });
  it('counts everything both have done towards the level, and nothing twice', () => {
    const g = pair(), [home, isle] = g.towns; isle.stats.built = 10; g.step(10);
    expect(xpOf(home)).toBe(xpOf(isle));
  });
  it('keeps people, rating and roads apart', () => {
    const g = pair(), [home, isle] = g.towns; g.step(DAY);
    expect(home.streets).not.toEqual(isle.streets); expect(home.people).not.toBe(isle.people);
    isle.rating = 5; g.step(1); expect(home.rating).toBeGreaterThan(30);
  });
  it('only mentions trouble on the island the player is not looking at, and says where it is', () => {
    const g = pair(), heard: SimEvent[] = []; g.dispatch({ type: 'goTo', town: 0 }); g.on((e) => heard.push(e));
    const x = place(g.towns[1], 'arcade', 1, 1); x.buildLeft = 0; x.fire = 239; g.towns[1].rev++;
    g.step(5);
    expect(heard).toContainEqual(expect.objectContaining({ type: 'toast', mood: 'bad', from: 'Palm Bay' }));
  });
});

describe('the tropics', () => {
  it('have no winter', () => {
    const g = pair(), s = g.state, kinds = new Set<string>(); s.time = g.first.time;
    for (let d = 0; d < 48; d++) { g.step(DAY); kinds.add(s.weather); expect(seasonAt(s)).toBe('summer'); }
    expect(seasonOf(s.time)).toBeTruthy(); expect(kinds).not.toContain('snow'); expect(kinds).not.toContain('fog');
  }, 20000);
  it('grow coconuts but no timber, and the other way round at home', () => {
    const g = pair(), [home, isle] = g.towns;
    for (const s of g.towns) s.unlocked = [...s.unlocked, 'treefarm', 'pasture', 'mushroom'];
    const far = put(isle, 'treefarm', 2, 1), near = put(home, 'treefarm', 4, 1);
    expect(far.farm!.crop).toBe('coconut'); expect(near.farm!.crop).not.toBe('coconut');
    expect(g.dispatch({ type: 'setCrop', id: far.id, crop: 'timber' }).ok).toBe(false);
    g.dispatch({ type: 'goTo', town: 0 });
    expect(g.dispatch({ type: 'setCrop', id: near.id, crop: 'coconut' })).toEqual({ ok: false, error: 'Coconuts only grow in the tropics.' });
    expect(buildWait(isle, 'pasture')).toMatch(/too warm/); expect(buildWait(isle, 'mushroom')).toBeNull();
    expect(buildWait(home, 'resort')).toMatch(/tropics/); expect(buildWait(isle, 'resort')).toBeNull(); expect(siteWait(isle, 'resort', 3, 2)).toMatch(/by the sea/);
  });
});

describe('cargo ships', () => {
  it('bring what an island asks for, and lose nothing on the way', () => {
    const { g, home, isle, store } = linked(); store(home).stock.lumber = 300; home.keep.lumber = 60; home.hold = ['lumber'];
    expect(g.dispatch({ type: 'setShipIn', good: 'lumber', qty: 80 }).ok).toBe(true);
    for (let i = 0; i < 5 * 24; i++) { g.step(60); expect(everywhere(g)).toBe(300); }
    expect(stock(isle, 'lumber')).toBeGreaterThanOrEqual(75); expect(stock(isle, 'lumber')).toBeLessThanOrEqual(90);
    expect(stock(home, 'lumber')).toBeGreaterThanOrEqual(60);
  });
  it('never sells what was asked for, even above the keep number', () => {
    const { g, home, isle, store } = linked(); store(home).stock.coconut = 200; isle.keep.coconut = 0;
    g.dispatch({ type: 'setShipIn', good: 'coconut', qty: 100 }); run(g, 4, () => stock(isle, 'coconut') >= 90); const n = stock(isle, 'coconut');
    expect(n).toBeGreaterThan(60); g.step(DAY); expect(stock(isle, 'coconut')).toBeGreaterThanOrEqual(n);
  });
  it('takes a while to cross', () => {
    const { g, home, store } = linked(); store(home).stock.lumber = 300; home.hold = ['lumber']; g.dispatch({ type: 'setShipIn', good: 'lumber', qty: 90 });
    run(g, 3, () => portOf(home)!.ship?.leg === 'out'); const v = portOf(home)!.ship!;
    expect(v.leg).toBe('out'); expect(v.due - v.since).toBe(SHIP.crossing); expect(v.to).toBe(1);
  });
  it('puts crates nobody wants any more back into store', () => {
    const { g, home, isle } = linked(), x = portOf(home)!; x.crates = { lumber: 20 }; isle.shipIn = undefined; g.step(10);
    expect(x.crates.lumber).toBeUndefined(); expect(x.stock.lumber).toBe(20);
  });
  it('waits for a port that is gone, then brings everything home', () => {
    const { g, home, isle, store } = linked(); store(home).stock.lumber = 200; home.hold = ['lumber']; g.dispatch({ type: 'setShipIn', good: 'lumber', qty: 90 });
    run(g, 3, () => portOf(home)!.ship?.leg === 'out'); const far = portOf(isle)!; g.dispatch({ type: 'demolish', id: far.id });
    run(g, 4, () => portOf(home)!.ship?.leg === 'port'); g.step(DAY); expect(stock(home, 'lumber')).toBeGreaterThan(150); expect(everywhere(g)).toBe(200);
  });
});

describe('saving a world', () => {
  it('keeps every island, and carries on exactly as it would have', () => {
    const { g, home, store } = linked(); store(home).stock.lumber = 300; g.dispatch({ type: 'setShipIn', good: 'lumber', qty: 80 }); g.step(2 * DAY);
    const b = Game.load(g.save())!;
    expect(b.towns).toHaveLength(2); expect(b.at).toBe(1); expect(b.state.town).toBe('Palm Bay'); expect(b.save()).toBe(g.save());
    // What is shared is only written down once.
    const raw = JSON.parse(g.save()); for (const k of SHARED) expect(k in raw.world.isles[0], k).toBe(false);
    g.step(3 * DAY); b.step(3 * DAY); expect(b.save()).toBe(g.save());
  });
});

it('runs for weeks with a bot on each island', () => {
  const g = pair(3); g.first.cash += 30000; for (const q of g.towns) q.cash = g.first.cash;
  for (let d = 0; d < 14 * 24; d++) { for (const i of [0, 1]) { g.dispatch({ type: 'goTo', town: i }); botTurn(g); } g.step(60); }
  const isle = g.towns[1];
  expect(index(isle).people.filter((p) => p.kind === 'resident').length).toBeGreaterThan(8);
  for (const s of g.towns) { expect(Number.isFinite(s.cash)).toBe(true); for (const x of index(s).structures) for (const n of Object.values(x.stock)) expect(n).toBeGreaterThanOrEqual(0); }
  for (const x of index(isle).structures) expect(STRUCTURES[x.def]).toBeTruthy();
  console.log(`isle: ${index(isle).people.length} people, ${index(isle).structures.length} structures; level ${g.first.level}, $${Math.round(g.first.cash)}`);
}, 30000);

describe('what there is to see at a port', () => {
  const sheet = { cells: new Proxy({}, { get: () => ({ u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 }) }) } as unknown as Sheet;
  it('shows its own ship when it is in, and the other one only while it calls', () => {
    const g = pair(), [home, isle] = g.towns, a = put(home, 'port', 19, 2), b = put(isle, 'port', 6, 2), seen = (s: GameState, x: Structure, t = s.time) => cargoShips(s, x, t).map((q) => q.from);
    g.step(10);
    expect(seen(home, a)).toEqual([-1]); expect(seen(isle, b)).toEqual([-1]);
    a.ship = { leg: 'out', since: home.time, due: home.time + SHIP.crossing, to: 1, cargo: { apple: 9 } };
    g.step(10);
    // It sails off the edge, is nowhere for a while, and then turns up at the other island.
    expect(seen(home, a)).toEqual([-1]); expect(seen(home, a, home.time + 120)).toEqual([]);
    expect(seen(isle, b)).toEqual([-1]); expect(seen(isle, b, a.ship.due - 20)).toEqual([-1, 0]);
  });
  it('comes alongside the pier on both sides, without touching it', () => {
    const g = pair(), [home, isle] = g.towns, a = put(home, 'port', 19, 2), b = put(isle, 'port', 6, 2); g.step(5);
    a.ship = { leg: 'there', since: isle.time, due: isle.time, to: 1, cargo: {} }; g.step(5);
    const ships = cargoShips(isle, b, isle.time), quay = offshore(isle, b, 17, 2.4);
    expect(ships).toHaveLength(2);
    // The quay is 1.9 wide and a ship 2.7.
    for (const q of ships) expect(Math.hypot(q.x - quay.x, q.z - quay.z)).toBeGreaterThan(0.95 + 1.35 + 0.2);
    expect(Math.hypot(ships[0].x - ships[1].x, ships[0].z - ships[1].z)).toBeGreaterThan(5);
  });
  it('folds without a broken number', () => {
    const { first, towns: [, isle] } = pair();
    for (const make of [(m: Model) => foldLanding(m, isle), foldFerry, (m: Model) => foldFreighter(m, '#123456', 0), (m: Model) => foldFreighter(m, '#123456', 16), ...[1, 2, 3].flatMap((l) => [(m: Model) => foldPier(m, 'port', l), (m: Model) => foldPier(m, 'resort', l)])]) {
      const m = new Model(sheet); make(m);
      for (const a of Object.values(m.done().card!.attributes)) expect([...a.array].every(Number.isFinite)).toBe(true);
    }
    expect(first.world!.isles).toHaveLength(1);
  });
});
