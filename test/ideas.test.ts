import { beforeAll, describe, expect, it } from 'vitest';
import { DAY, FORMS, FLAVOURS, GOODS, Game, HALVES, STRUCTURES, STRUCTURE_LIST, cellPos, createState, index, ingredientsOf, inventions, isCreative, partsOf, quality, specialsAt, type Good, type Invention, type Person, type Structure } from '../src/sim';
import { IDEAS, PITCH } from '../src/sim/config';
import { answerPitch, menuNight, orderFrom, pitchIdeas, tinkered, triedIt } from '../src/sim/ideas';
import { canMix, mixId } from '../src/sim/mixes';
import { requestJobs } from '../src/sim/logistics';
import { isBuilt, isDepot } from '../src/sim/util';
import { botTurn } from '../scripts/bot';
import { VESSEL } from '../src/ui/vessels';
import { answer, cardsIn, deckOf, openDecks, saying } from '../src/ui/decks';
import { Model, dice, type Sheet } from '../src/ui/paper-kit';
import { foldDish, foldStructure, hasRecipe } from '../src/ui/paper-models';
import { artFor, paintable } from '../src/ui/theme';

const quiet = () => {};
let town = '';
beforeAll(() => { const g = new Game(createState(3)); for (let m = 1; m <= 9 * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); } town = g.save(); });
/** A small town with a grocer's stall, somebody to think things up, and every score in their favour. */
function setup() {
  const g = Game.load(town)!, s = g.state, x = index(s).structures.find((q) => q.def === 'stand' && !q.buildLeft)!, people = index(s).people.filter((p) => p.kind === 'resident'), p = people[0];
  expect(x).toBeTruthy(); expect(people.length).toBeGreaterThan(5);
  return { g, s, x, p, people };
}
/** The best and the worst mixture this town could come up with. */
function mixtures(seed: number, form = 'Juice') {
  const all = (Object.keys(FLAVOURS) as Good[]).filter((q) => FLAVOURS[q]!.taste).flatMap((a, i, list) => list.slice(i + 1).map((b) => [a, b] as Good[])).sort((a, b) => quality(seed, form, b) - quality(seed, form, a));
  return { good: all[0], bad: all.at(-1)! };
}
function invent(s: Game['state'], p: Person, x: Structure, goods: Good[], form = 'Juice'): Invention {
  s.ideas ??= { made: [], tried: [], loved: {}, haunts: {}, rest: 0, nextPitch: 1e9, pitched: [] };
  s.ideas.project = { by: p.id, form, goods, why: 'loved it all', at: x.id, goes: 1, since: s.time };
  tinkered(s, p, x, quiet);
  return s.ideas.made.at(-1)!;
}

describe('inventions', () => {
  it('go on sale when the tasters like them, and are laughed off when they do not', () => {
    const { s, x, p } = setup(), { good, bad } = mixtures(s.seed), hit = invent(s, p, x, good);
    expect(hit.flop).toBeUndefined(); expect(hit.byName).toBe(p.name); expect(specialsAt(s, x)).toEqual([hit]); expect(s.ideas!.project).toBeUndefined();
    const miss = invent(s, p, x, bad);
    expect(miss.flop).toBe(true); expect(specialsAt(s, x)).toEqual([hit]); expect(inventions(s).flops).toEqual([miss]);
    expect(s.log.some((l) => l.text.includes(hit.name))).toBe(true);
  });
  it('have names that are all different and not too long', () => {
    const { s, x, p } = setup(), goods = (Object.keys(FLAVOURS) as Good[]).filter((q) => FLAVOURS[q]!.taste);
    for (let i = 0; i < 40; i++) invent(s, p, x, [goods[i % goods.length], goods[(i * 3 + 1) % goods.length], goods[(i * 7 + 2) % goods.length]].filter((q, k, l) => l.indexOf(q) === k));
    const names = s.ideas!.made.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) { expect(n.length, n).toBeLessThanOrEqual(60); expect(n, n).not.toMatch(/undefined|\s\s/); }
  });
  it('can be renamed', () => {
    const { g, s, x, p } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
    expect(g.dispatch({ type: 'renameInvention', id: d.id, name: '  Morning Fizz ' }).ok).toBe(true);
    expect(s.ideas!.made[0].name).toBe('Morning Fizz');
    g.dispatch({ type: 'renameInvention', id: d.id, name: '  ' }); expect(s.ideas!.made[0].name).toBe('Morning Fizz');
    expect(g.dispatch({ type: 'renameInvention', id: 999999, name: 'Nope' }).ok).toBe(false);
  });
  it('sell only while everything in them is on the shelf, and win people over', () => {
    const { s, x, p, people } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
    x.stock = {}; for (let i = 0; i < 50; i++) expect(orderFrom(s, people[i % people.length], x)).toBeNull();
    for (const q of ingredientsOf(d)) x.stock[q] = 50;
    const had = Array.from({ length: 200 }, (_, i) => people[i % people.length]).filter((o) => orderFrom(s, o, x) === d);
    expect(had.length).toBeGreaterThan(10);
    for (const o of had) triedIt(s, o, x, d, quiet);
    expect(Object.keys(d.fans).length).toBeGreaterThan(0); expect(d.orders).toBe(had.length);
  });
  it('have their missing ingredients sent for', () => {
    const { s, x, p } = setup(), d = invent(s, p, x, mixtures(s.seed).good), depot = index(s).structures.find((q) => isDepot(q) && isBuilt(q))!, need = ingredientsOf(d)[0];
    expect(depot).toBeTruthy();
    s.jobs = []; delete x.stock[need]; depot.stock[need] = 60;
    requestJobs(s);
    expect(s.jobs.some((j) => j.to === x.id && j.good === need)).toBe(true);
  });
  it('come off the menu when nobody orders them, and are not taken up there again', () => {
    const { s, x, p } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
    for (let i = 0; i < 40 && !d.gone; i++) { s.time += DAY; x.today.visits = 20; menuNight(s, quiet); }
    expect(d.gone).toBeTruthy(); expect(specialsAt(s, x)).toEqual([]); expect(d.been).toEqual([x.id]); expect(inventions(s).past).toEqual([d]);
  });
  it('become a classic when enough of the town loves them', () => {
    const { s, x, p, people } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
    for (const o of people) d.fans[o.id] = 3;
    for (let i = 0; i <= IDEAS.classicDays; i++) { s.time += DAY; x.today.visits = 20; d.menus[x.id].sold = 8; menuNight(s, quiet); }
    expect(d.classic).toBeTruthy();
  });
  it('leave with the shop that sold them', () => {
    const { s, x, p } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
    delete s.structures[x.id]; s.rev++; menuNight(s, quiet);
    expect(d.gone).toBeTruthy();
  });
  it('differ from town to town, but never change within one', () => {
    const pairs: Good[][] = [['strawberry', 'cocoa'], ['mushroom', 'fish'], ['apple', 'carrot']];
    for (const q of pairs) expect(quality(7, 'Juice', q)).toBe(quality(7, 'Juice', q));
    expect(new Set(Array.from({ length: 12 }, (_, i) => mixtures(i + 1).good.join())).size).toBeGreaterThan(3);
  });
  it('play out the same way again, even through a save', () => {
    const { g, s, x, p } = setup(); invent(s, p, x, mixtures(s.seed).good);
    const a = Game.load(g.save())!, b = Game.load(g.save())!;
    a.step(DAY); const c = Game.load(a.save())!; a.step(DAY); c.step(DAY); b.step(2 * DAY);
    expect(b.save()).toBe(a.save()); expect(c.save()).toBe(a.save());
  });
  it('are no trouble for a town saved before there were any', () => {
    const old = JSON.parse(town); delete old.ideas;
    const g = Game.load(JSON.stringify(old))!; expect(g).toBeTruthy(); g.step(DAY);
    expect(inventions(createState(1))).toEqual({ selling: [], past: [], flops: [] });
  });
  it('can be made in every shop they belong to, and all have a picture', () => {
    const square = { u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 }, sheet = { cells: new Proxy({}, { get: () => square }), people: { first: square, across: 1, stars: 2 } } as unknown as Sheet;
    for (const f of FORMS) {
      expect(STRUCTURES[f.shop]?.venue, f.id).toBeTruthy(); expect(VESSEL[f.id], f.id).toBeTruthy();
      for (const q of [...f.main, ...f.plus]) expect(GOODS[q], `${f.id} ${q}`).toBeTruthy();
      const m = new Model(sheet, dice(1)); foldDish(m, f.id, [f.main[0]]); const box = m.done().card!; box.computeBoundingBox(); const b = box.boundingBox!;
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${f.id} is too wide for its post`).toBeLessThan(1.35); expect(b.min.y, f.id).toBeGreaterThan(-0.3);
    }
  });
});

describe('two places in one', () => {
  const mixes = Object.values(STRUCTURES).filter((d) => d.parts);
  it('work like any other building', () => {
    expect(mixes.length).toBeGreaterThan(200); expect(STRUCTURE_LIST.some((d) => d.parts)).toBe(false);
    expect(new Set(mixes.map((d) => d.name)).size).toBe(mixes.length);
    for (const d of mixes) {
      const [twist, main] = d.parts!;
      expect(canMix(twist, main), d.id).toBe(true); expect(d.id).toBe(mixId(twist, main)); expect(d.venue, d.id).toBeTruthy(); expect(d.cost, d.id).toBeGreaterThan(Math.max(STRUCTURES[main].cost, STRUCTURES[twist].cost)); expect(partsOf(d.id)).toEqual(d.parts);
      expect(hasRecipe(d.id), d.id).toBe(true); expect(artFor(d.id), d.id).toBeTruthy(); expect(HALVES[twist], twist).toBeTruthy();
    }
  });
  it('fold up inside their block, with the same parts to paint as their main half', () => {
    const square = { u: 0, v: 0, w: 0.1, h: 0.1, ratio: 4 }, sheet = { cells: new Proxy({}, { get: () => square }), people: { first: square, across: 1, stars: 2 } } as unknown as Sheet;
    for (const d of mixes) for (const level of [1, 3]) {
      const m = new Model(sheet, dice(4)); foldStructure(m, d.id, level, 0);
      expect([...m.parts].sort(), d.id).toEqual(paintable({ def: d.id, level }).sort());
      const card = m.done().card!; card.computeBoundingBox(); const b = card.boundingBox!;
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${d.id} sticks out over the road`).toBeLessThan(3.85);
    }
  });
  function pitched() {
    const t = setup(); t.s.ideas = { made: [], tried: [], loved: {}, haunts: {}, rest: 0, nextPitch: 0, pitched: [], pitch: { by: t.p.id, byName: t.p.name, def: 'sweets+cinema', why: 'why not?', until: t.s.time + PITCH.wait * DAY } };
    return t;
  }
  it('are pitched by somebody creative who spends their time at both', () => {
    const { s } = setup(), p = index(s).people.find((q) => isCreative(s, q)) ?? index(s).people.find((q) => q.kind === 'resident')!;
    for (let seed = s.seed; !isCreative(s, p); seed++) s.seed = seed;
    p.doing = 'idle'; s.time = Math.floor(s.time / DAY) * DAY + 660;
    s.ideas = { made: [], tried: [], loved: {}, haunts: { 0: { cinema: 1, sweets: 1 }, [p.id]: { cinema: 20, sweets: 18 } }, rest: 0, nextPitch: 0, pitched: [] };
    pitchIdeas(s, quiet);
    expect(s.ideas.pitch?.by).toBe(p.id); expect([...partsOf(s.ideas.pitch!.def)].sort()).toEqual(['cinema', 'sweets']);
  });
  it('can be built once the player says yes', () => {
    const { g, s } = pitched(), def = 'sweets+cinema', free = s.owned.findIndex((own, k) => own && !index(s).grid.has(k)), build = () => g.dispatch({ type: 'build', def, ...cellPos(free) }).ok;
    s.cash = 1e5; expect(free).toBeGreaterThanOrEqual(0); expect(build()).toBe(false); expect(cardsIn(s, deckOf(def)).cards.some((d) => d.id === def)).toBe(false);
    expect(g.dispatch({ type: 'answerPitch', yes: true }).ok).toBe(true);
    expect(s.ideas!.pitch).toBeUndefined(); expect(s.unlocked).toContain(def); expect(build()).toBe(true); expect(index(s).structures.some((q) => q.def === def)).toBe(true);
    expect(deckOf(def)).toBe('ideas'); expect(openDecks(s)).toContain(deckOf(def)); expect(cardsIn(s, deckOf(def)).cards.some((d) => d.id === def)).toBe(true);
    expect(g.dispatch({ type: 'answerPitch', yes: true }).ok).toBe(false);
  });
  it('are forgotten when the player says no, or takes too long', () => {
    const { s } = pitched(); answerPitch(s, false);
    expect(s.unlocked).not.toContain('sweets+cinema'); expect(s.ideas!.pitched[0].yes).toBe(false);
    const late = pitched().s; late.time = late.ideas!.pitch!.until; pitchIdeas(late, quiet);
    expect(late.ideas!.pitch).toBeUndefined(); expect(late.ideas!.pitched).toEqual([]);
  });
});

it('people who rave about an invention lead to a shop that sells it', () => {
  const { s, x, p } = setup(), d = invent(s, p, x, mixtures(s.seed).good);
  expect(answer(s, `made-${d.id}`)).toEqual({ place: x.id, act: 'look' }); expect(saying(s, `made-${d.id}`)).toContain('Have you tried');
  d.gone = s.time; d.menus = {}; s.rev++;
  expect(answer(s, `made-${d.id}`)).toBeNull();
});
