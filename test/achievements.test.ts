import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ALL_GOODS, CARDS, COMBOS, CROPS, DAY, DISTRICTS, FOREIGN_TOWNS, Game, PLANS, STRUCTURES, STRUCTURE_LIST, createState, feats, hasFeat, index, seasonOf, type GameState, type SimEvent, type Structure } from '../src/sim';
import { deed, place } from '../src/sim/util';
import { deliver } from '../src/sim/logistics';
import { makePerson } from '../src/sim/people';
import { BADGES, RIBBONS } from '../src/ui/rosettes';

/** A town with every block of Old Town cleared, and nothing built yet. */
function field(seed = 1) {
  const g = new Game(createState(seed, 'Testville', 'fresh')), s = g.state;
  s.wild = []; s.cash = 200000; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.crops = ALL_GOODS.slice();
  s.owned = s.owned.map(() => true); s.weather = 'cloudy'; s.weatherUntil = s.time + 400 * DAY; s.rev++;
  return g;
}
const put = (s: GameState, def: string, c: number, r: number, patch: Partial<Structure> = {}) => { const x = Object.assign(place(s, def, c, r), { buildLeft: 0 }, patch); s.rev++; return x; };
const folk = (s: GameState, n: number, patch: object = {}) => Array.from({ length: n }, () => Object.assign(makePerson(s, 'resident'), { happiness: 60 }, patch));
const find = (s: GameState, id: string) => feats(s).find((f) => f.a.id === id)!;
/** Lets ten minutes pass, so that the town takes stock. */
const look = (g: Game) => g.step(10 - (g.state.time % 10) || 10);
const winter = (s: GameState) => { while (seasonOf(s.time) !== 'winter') s.time += DAY; };
const line = (s: GameState, kind: 'bus' | 'subway', stops = [901, 902], last = {}) => { s.transit ??= { open: ['bus', 'subway'], rev: 0, stops: {}, lines: [], cars: [], fares: { bus: 3, subway: 3 }, dear: { bus: 0, subway: 0 }, dearLast: { bus: 0, subway: 0 } }; const day = { rides: 0, in: 0, out: 0, left: 0 }; s.transit.lines.push({ id: s.nextId++, kind, colour: 0, name: kind, stops, cars: 0, today: { ...day }, last: { ...day, ...last } }); };
const staffed = (s: GameState, def: string, c: number) => { const x = put(s, def, c, 0); folk(s, 1, { job: x.id }); };
const invent = (s: GameState, patch = {}) => { s.ideas = { made: [{ id: 1, name: 'Plum Pie', form: 'Pie', goods: ['apple'], by: 1, byName: 'Ada', why: '', born: 0, quality: 1, menus: {}, fans: {}, best: 0, orders: 0, ...patch }], tried: [], loved: {}, haunts: {}, rest: 0, nextPitch: 1e9, pitched: [] }; };
const mix = Object.keys(STRUCTURES).find((d) => STRUCTURES[d].parts)!;
const UGLY = STRUCTURE_LIST.filter((d) => d.aura < 0 && !d.beds);

/** A way to earn each one. The first is not quite enough, and the second is. */
const WAYS: Record<string, [(s: GameState) => void, (s: GameState) => void]> = {
  'pop-100': [(s) => { s.peakPop = 99; }, (s) => { s.peakPop = 100; }],
  'pop-500': [(s) => { s.peakPop = 499; }, (s) => { s.peakPop = 500; }],
  'pop-1000': [(s) => { s.peakPop = 999; }, (s) => { s.peakPop = 1000; }],
  district: [() => {}, (s) => { s.districts.push('north'); }],
  districts: [(s) => { s.districts = DISTRICTS.slice(1).map((d) => d.id); }, (s) => { s.districts = DISTRICTS.map((d) => d.id); }],
  rating: [(s) => { s.rating = 84.9; }, (s) => { s.rating = 85; }],
  cash: [(s) => { s.cash = 249999; }, (s) => { s.cash = 250000; }],
  credit: [(s) => { s.bank.credit = 79; }, (s) => { s.bank.credit = 80; }],
  lumber: [(s) => { put(s, 'house', 1, 1); put(s, 'house', 2, 1, { homemade: true, buildLeft: 9 }); }, (s) => { put(s, 'house', 3, 1, { homemade: true }); }],
  top: [(s) => { put(s, 'stand', 1, 1, { level: 2 }); }, (s) => { put(s, 'house', 2, 1, { level: 3 }); }],
  sites: [(s) => { for (let c = 0; c < 9; c++) put(s, 'house', c, 1, { buildLeft: 999 }); }, (s) => { for (const c of [0, 2, 4]) { const x = put(s, 'builders', c, 3); folk(s, 1, { job: x.id }); } }],
  row: [(s) => { (['red', 'blue', 'red', 'pink', 'teal', undefined, 'green', 'navy'] as const).forEach((wall, c) => put(s, 'house', c, 1, wall && { paint: { wall } })); }, (s) => { index(s).structures.find((x) => x.r === 1 && x.c === 0)!.paint = { wall: 'white' }; index(s).structures.find((x) => x.r === 1 && x.c === 5)!.paint = { wall: 'plum' }; }],
  every: [(s) => { STRUCTURE_LIST.slice(1).forEach((d, i) => put(s, d.id, i % 20, -6 + Math.floor(i / 20))); put(s, mix, 0, 5); }, (s) => { put(s, STRUCTURE_LIST[0].id, 1, 5); }],
  plans: [(s) => { s.unlocked = s.unlocked.filter((d) => d !== 'airport'); line(s, 'bus'); }, (s) => { s.unlocked.push('airport'); }],
  dreamt: [(s) => { put(s, mix, 1, 1, { buildLeft: 5 }); }, (s) => { put(s, mix, 2, 1); }],
  combos: [(s) => { s.combos = COMBOS.slice(0, 4).map((c) => c.id); }, (s) => { s.combos = COMBOS.slice(0, 5).map((c) => c.id); }],
  'combos-all': [(s) => { s.combos = COMBOS.slice(1).map((c) => c.id); }, (s) => { s.combos = COMBOS.map((c) => c.id); }],
  triangle: [(s) => { put(s, 'diner', 3, 2); put(s, 'cinema', 2, 2); put(s, 'cinema', 2, 3); }, (s) => { put(s, 'casino', 4, 2); }],
  looks: [(s) => { put(s, 'house', 3, 2); put(s, 'park', 2, 2); put(s, 'park', 4, 2); }, (s) => { put(s, 'park', 3, 1); }],
  eyesores: [(s) => { UGLY.slice(0, 8).forEach((d, i) => put(s, d.id, i * 2, 1)); put(s, 'house', 0, 2); }, (s) => { put(s, UGLY[0].id, 10, 4); }],
  view: [(s) => { s.owned[0] = false; s.wild = [{ kind: 'lake', name: 'Lake Test', cells: [0] }]; put(s, 'park', 1, -6); put(s, 'house', 5, 1); }, (s) => { put(s, 'house', 0, -5); }],
  crops: [(s) => { for (const g of Object.keys(CROPS).slice(1)) deed(s, `crop:${g}`); }, (s) => { deed(s, `crop:${Object.keys(CROPS)[0]}`); }],
  compost: [(s) => { put(s, 'farm', 1, 1); }, (s) => { put(s, 'farm', 2, 1).farm!.compost = true; }],
  habit: [(s) => { put(s, 'farm', 1, 1).farm!.harvests = 9; }, (s) => { put(s, 'farm', 2, 1).farm!.harvests = 10; }],
  towns: [(s) => { for (const t of FOREIGN_TOWNS.slice(1)) deed(s, `order:${t}`); }, (s) => { deed(s, `order:${FOREIGN_TOWNS[0]}`); }],
  sell: [() => {}, (s) => { deed(s, 'sell'); }],
  notables: [(s) => { for (const c of CARDS.filter((q) => q.person).slice(0, 3)) folk(s, 1, { star: c.id }); }, (s) => { folk(s, 1, { star: CARDS.filter((q) => q.person)[5].id }); }],
  'notables-all': [(s) => { s.taken = CARDS.filter((q) => q.person).slice(1).map((c) => c.id); }, (s) => { s.taken = CARDS.filter((q) => q.person).map((c) => c.id); }],
  happy: [(s) => { folk(s, 249, { happiness: 95 }); }, (s) => { folk(s, 1, { happiness: 95 }); }],
  hands: [(s) => { const x = put(s, 'depot', 1, 1); for (const p of Object.values(s.people)) p.job = x.id; folk(s, 100, { job: x.id }); folk(s, 1); }, (s) => { for (const p of Object.values(s.people)) p.job ??= index(s).structures.find((x) => x.def === 'depot')!.id; }],
  dream: [(s) => { const x = put(s, 'warehouse', 1, 1); folk(s, 5, { job: x.id, jobLike: 'infrastructure' }); }, (s) => { folk(s, 1, { job: index(s).structures.find((x) => x.def === 'warehouse')!.id, jobLike: 'infrastructure' }); }],
  camp: [() => {}, (s) => { deed(s, 'camp'); }],
  idea: [(s) => { invent(s, { flop: true }); }, (s) => { invent(s); }],
  classic: [(s) => { invent(s); }, (s) => { invent(s, { classic: 5 }); }],
  visitors: [(s) => { s.stats.visitors = 999; }, (s) => { s.stats.visitors = 1000; }],
  'visitors-50k': [(s) => { s.stats.visitors = 49999; }, (s) => { s.stats.visitors = 50000; }],
  critic: [() => {}, (s) => { s.reviewUntil = 500; }],
  price: [(s) => { const x = put(s, 'sports', 1, 1, { price: 1 }); folk(s, 30, { doing: 'visit', at: x.id }); }, (s) => { index(s).structures.find((x) => x.def === 'sports')!.price = 1.2; }],
  winter: [(s) => { winter(s); put(s, 'pool', 1, 1, { level: 2 }); }, (s) => { put(s, 'pool', 3, 1, { level: 3 }); }],
  rooms: [(s) => { const x = put(s, 'motel', 1, 1); folk(s, 13, { kind: 'visitor', room: x.id }); }, (s) => { folk(s, 1, { kind: 'visitor', room: index(s).structures.find((x) => x.def === 'motel')!.id }); }],
  ads: [(s) => { for (const [c, campaign] of [[1, 'flyers'], [3, 'flyers'], [5, 'magazine']] as const) { const x = put(s, 'agency', c, 1, { campaign }); folk(s, 1, { job: x.id }); } }, (s) => { index(s).structures.find((x) => x.campaign === 'flyers')!.campaign = 'dayout'; }],
  fairs: [(s) => { for (const q of ['spring', 'summer', 'autumn']) deed(s, `fair:${q}`); }, (s) => { deed(s, 'fair:winter'); }],
  bus: [(s) => { line(s, 'bus', [901]); }, (s) => { line(s, 'bus'); }],
  change: [(s) => { line(s, 'bus'); line(s, 'bus', [903, 904]); }, (s) => { line(s, 'bus', [902, 905]); }],
  fares: [(s) => { line(s, 'bus', undefined, { in: 600, out: 140 }); }, (s) => { line(s, 'bus', undefined, { in: 640, out: 140 }); }],
  subway: [(s) => { line(s, 'bus'); }, (s) => { line(s, 'subway'); }],
  modes: [(s) => { line(s, 'bus'); line(s, 'subway'); staffed(s, 'station', 1); }, (s) => { staffed(s, 'airport', 4); }],
  fire: [() => {}, (s) => { deed(s, 'fire'); }],
  watch: [(s) => { s.touched = s.time - 2 * DAY + 1; }, (s) => { s.touched = s.time - 2 * DAY; }],
  cow: [(s) => { s.scenes = [{ id: 1, kind: 'cow', pos: { x: 1, y: 1 }, trip: null, until: 1e9 }]; }, (s) => { s.time = 12 * 60; s.weather = 'clear'; s.rainbow = { from: 0, until: 1e9 }; }],
};

describe('achievements', () => {
  it('are few enough, and each has a name, a ribbon and a picture of its own', () => {
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(50);
    for (const key of ['id', 'name', 'text'] as const) expect(new Set(ACHIEVEMENTS.map((a) => a[key])).size).toBe(ACHIEVEMENTS.length);
    expect(Object.keys(BADGES).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
    for (const a of ACHIEVEMENTS) { expect(RIBBONS[a.group]).toBeTruthy(); for (const p of a.plans ?? []) expect(PLANS.some((q) => q.id === p), p).toBe(true); }
  });

  it.each(ACHIEVEMENTS.map((a) => a.id))('%s is earned at the right moment', (id) => {
    const s = field().state, [almost, enough] = WAYS[id], got = () => { s.rev++; const a = ACHIEVEMENTS.find((q) => q.id === id)!; return a.now(s) >= (a.goal ?? 1); };
    expect(got()).toBe(false);
    almost(s); expect(got(), 'not yet').toBe(false);
    enough(s); expect(got(), 'now').toBe(true);
  });

  it('start afresh in each town, are announced once, and are kept for good', () => {
    const g = field(), s = g.state, seen: SimEvent[] = [];
    g.on((e) => { if (e.type === 'achievement') seen.push(e); });
    look(g); expect(s.achieved).toEqual({});
    s.cash = 300000; look(g);
    const when = s.achieved!.cash;
    expect(when).toBe(s.time); expect(seen).toEqual([{ type: 'achievement', ids: ['cash'] }]);
    s.cash = 5; look(g); look(g);
    expect(s.achieved).toEqual({ cash: when }); expect(seen.length).toBe(1);
    expect(find(s, 'cash')).toMatchObject({ at: when, now: 250000 });
    expect(hasFeat(Game.load(g.save())!.state, 'cash')).toBe(true);
    expect(feats(createState(2)).filter((f) => f.at !== undefined)).toEqual([]);
  });

  it('bring no money or XP, and leave luck alone', () => {
    const run = (off: boolean) => { const g = new Game(createState(5, 'Testville', 'settled')), s = g.state; if (off) s.achieved = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, 1])); s.peakPop = 100; g.step(3 * DAY); return [s.cash, s.rng, s.level]; };
    expect(run(false)).toEqual(run(true));
  });

  it('give an older town what it has already earned, all at once', () => {
    const g = field(), s = g.state, seen: SimEvent[] = [];
    s.districts.push('north'); s.stats.visitors = 2000; put(s, 'farm', 1, 1).farm!.harvests = 3; put(s, 'warehouse', 2, 1).stock.wool = 5;
    delete s.achieved; delete s.touched; delete s.deeds;
    const old = Game.load(g.save())!; old.on((e) => { if (e.type === 'achievement') seen.push(e); });
    look(old);
    expect(seen.length).toBe(1);
    expect(old.state.achieved).toMatchObject({ district: 0, visitors: 0 });
    expect(find(old.state, 'crops').now).toBe(2);
    // Nobody has been watching it all this time.
    expect(hasFeat(old.state, 'watch')).toBe(false);
    look(old); expect(seen.length).toBe(1);
  });

  it("never name anything the player can't have seen yet", () => {
    const s = createState(1, 'Testville', 'fresh'), open = feats(s).filter((f) => !f.secret).map((f) => `${f.a.name} ${f.a.text}`).join('\n');
    // The lake there is a landform, which has been there all along.
    const soon = new Set([...s.unlocked, ...PLANS.filter((p) => !p.after && !p.level).flatMap((p) => p.unlock ?? []), 'camp']);
    for (const d of STRUCTURE_LIST) if (!soon.has(d.id) && d.id !== 'lake') expect(open, d.name).not.toMatch(new RegExp(`\\b${d.name}\\b`, 'i'));
    expect(open).not.toMatch(/subway|\bbus\b|hotel|advert|fair in|airport|dreamed up/i);
    for (const id of ['bus', 'subway', 'modes', 'rooms', 'ads', 'fairs', 'dreamt']) expect(find(s, id), id).toMatchObject({ secret: true, now: 0 });
    s.level = 9; expect(find(s, 'bus').secret).toBe(false); expect(find(s, 'subway').secret).toBe(true);
  });
});

describe('what achievements are told about', () => {
  it('a place built without importing lumber', () => {
    const g = field(), s = g.state, depot = put(s, 'warehouse', 1, 1); folk(s, 2, { job: depot.id });
    depot.stock.lumber = 8; s.rev++;
    const build = (c: number) => { const r = g.dispatch({ type: 'build', def: 'house', c, r: 3 }); return s.structures[(r as { id: number }).id]; };
    expect(build(3).homemade).toBe(true); expect(build(4).homemade).toBeUndefined();
    // One that waits for the town's own counts as well, until the player gives in and buys the rest.
    g.dispatch({ type: 'setWaitLumber', wait: true });
    const x = build(5); expect(x.homemade).toBe(true);
    expect(g.dispatch({ type: 'importLumber', id: x.id }).ok).toBe(true); expect(x.homemade).toBeUndefined();
  });
  it('a big sale at a high price', () => {
    const g = field(), s = g.state, depot = put(s, 'warehouse', 1, 1, { stock: { corn: 150 } }), sell = (qty: number) => { g.dispatch({ type: 'sellGoods', good: 'corn', qty }); return !!s.deeds?.includes('sell'); };
    s.market.corn = 1; s.rev++; expect(sell(50)).toBe(false);
    s.market.corn = 1.2; expect(sell(49)).toBe(false); expect(sell(50)).toBe(true); expect(depot.stock.corn).toBe(150);
  });
  it('a harvest, a filled order, a fire put out and a camp turned into homes', () => {
    const g = new Game(createState(3, 'Testville', 'settled')), s = g.state, farm = index(s).structures.find((x) => x.farm)!;
    s.time = 10 * 60; s.weatherUntil = s.time + DAY; farm.farm!.phase = 'harvest'; farm.farm!.progress = 99; s.rev++;
    for (let i = 0; i < DAY && !s.deeds?.length; i++) g.step();
    expect(s.deeds).toEqual([`crop:${farm.farm!.crop}`]);
    s.orders = [{ id: 77, town: 'Oakvale', good: 'corn', qty: 5, got: 0, reward: 10, expires: 1e9, accepted: true }];
    const truck = { id: 900, kind: 'truck' as const, home: 0, state: 'unloading' as const, pos: { x: 0, y: 3 }, trip: null, job: null, target: null, good: 'corn' as const, cargo: 5, crew: [], timer: 0, load: 0 };
    deliver(s, truck, { id: 1, kind: 'export', from: 0, to: 0, good: 'corn', qty: 5, vehicle: 900, loaded: true }, () => {});
    expect(s.deeds).toContain('order:Oakvale');
    const station = put(s, 'fire', 4, 4), burning = put(s, 'house', 3, 4, { fire: 5 }); folk(s, 1, { job: station.id });
    for (let i = 0; i < 400 && burning.fire > 0; i++) g.step();
    expect(s.deeds).toContain('fire');
    const camp = put(s, 'camp', 0, 4, { upgrading: true, workLeft: 1, workTotal: 10, begun: true });
    for (let i = 0; i < 30 && camp.def === 'camp'; i++) g.step();
    expect(camp.def).toBe('apartment'); expect(s.deeds).toContain('camp');
  });
  it('a fair, and how long the player has left the town alone', () => {
    const g = field(), s = g.state; put(s, 'fairground', 1, 1); s.touched = s.time;
    g.step(4 * DAY + 20 - 7 * 60);
    expect(s.deeds).toContain('fair:spring'); expect(hasFeat(s, 'watch')).toBe(true);
    expect(g.dispatch({ type: 'renameTown', name: 'Newville' }).ok).toBe(true); expect(s.touched).toBe(s.time);
    s.time += 60; g.dispatch({ type: 'demolish', id: 99999 }); expect(s.touched).toBe(s.time - 60);
    expect(g.dispatch({ type: 'meet', person: Object.values(s.people)[0]?.id ?? makePerson(s, 'resident').id }).ok).toBe(true); expect(s.touched).toBe(s.time - 60);
  });
});
