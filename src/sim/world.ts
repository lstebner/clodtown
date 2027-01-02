/**
 * Several towns in one world. Each has its own people, trucks, rating and visitors, and the rules run one town at a time without knowing about the rest.
 * What they have in common is lent to each in turn (`lend`), a few facts about the others are noted down for it (`meetKin`), and ships go between them.
 */
import { LEVEL_SIZE, SHIP } from './config';
import { ALL_GOODS, GOODS, ISLANDS, PLANS } from './data';
import { ownXp } from './level';
import { available } from './logistics';
import { transitOf } from './transit';
import type { Emit, GameState, Good, Stock, Structure, Voyage } from './types';
import { defOf, doorOf, index, isDepot, isPort, isTop, isUsable, log, stockTotal, storageOf } from './util';

/** What belongs to the world rather than to one town. Everything not listed here is a town's own. */
export const SHARED = ['cash', 'bank', 'brokeDays', 'level', 'headStart', 'blueprints', 'offers', 'dry', 'sponsors', 'unlocked', 'crops', 'perks', 'taken', 'waitingStars', 'goalsDone', 'achieved', 'deeds', 'combos', 'market'] as const satisfies (keyof GameState)[];
export const townsOf = (first: GameState): GameState[] => (first.world ? [first, ...first.world.isles] : [first]);
/** Brings one town's copy of everything shared up to date with another's. */
export function lend(from: GameState, to: GameState) {
  if (from === to) return;
  for (const k of SHARED) (to as unknown as Record<string, unknown>)[k] = from[k];
  if (from.transit?.open.length) transitOf(to).open = from.transit.open;
}
const residents = (s: GameState) => index(s).people.reduce((n, p) => n + +(p.kind === 'resident'), 0);
/** Tells every town what it needs to know about the others. */
export function meetKin(towns: GameState[]) {
  if (towns.length < 2) return;
  const names = towns.map((s) => s.town), facts = towns.map((s) => ({ xp: ownXp(s), pop: residents(s), stars: index(s).people.flatMap((p) => p.star ?? []) })), asks = asksOf(towns);
  towns.forEach((s, i) => {
    const sum = (f: (q: GameState, j: number) => number) => towns.reduce((n, q, j) => (j === i ? n : n + f(q, j)), 0);
    s.kin = {
      first: !i, me: i, names, asks: asks[i], xp: sum((_, j) => facts[j].xp), pop: sum((_, j) => facts[j].pop), stars: facts.flatMap((f, j) => (j === i ? [] : f.stars)),
      calls: towns.flatMap((q, j) => { const ship = portOf(q)?.ship; return ship && j !== i && ship.to === i && ship.leg !== 'port' ? [{ from: j, ship }] : []; }),
      stats: Object.fromEntries((['built', 'visitors', 'sales', 'exports', 'deliveries', 'harvests'] as const).map((k) => [k, sum((q) => q.stats[k])])) as Record<'built' | 'visitors' | 'sales' | 'exports' | 'deliveries' | 'harvests', number>,
    };
  });
}

// ---- buying one
/** Islands the world hasn't got yet, in the order they are listed. */
export const islandsForSale = (first: GameState) => Object.entries(ISLANDS).filter(([id, q]) => q.price && !townsOf(first).some((s) => (s.island ?? 'home') === id)).map(([id, q]) => ({ id, ...q }));
/** Everything that comes with an island the world didn't have before. */
export function learnClimate(s: GameState, island: string) {
  const { climate, brings } = ISLANDS[island];
  for (const p of PLANS) if (p.isle === 'any' || (p.isle && p.isle === climate) || brings?.includes(p.id)) {
    for (const u of p.unlock ?? []) if (!s.unlocked.includes(u)) s.unlocked.push(u);
    for (const g of p.crop ?? []) if (!s.crops.includes(g)) s.crops.push(g);
  }
}

// ---- cargo
export const portOf = (s: GameState) => index(s).structures.find(isPort);
const staffed = (s: GameState, x: Structure) => !!index(s).staff.get(x.id)?.length;
const total = (k: Stock | undefined) => ALL_GOODS.reduce((n, g) => n + (k?.[g] ?? 0), 0);
export const cratesAt = (x: Structure) => total(x.crates);
export const cargoOf = (v: Voyage) => total(v.cargo);
export const shipSize = (x: Structure) => Math.floor((defOf(x).port ?? 0) * LEVEL_SIZE[x.level - 1]);
/** What is in a town's warehouses, waiting at its port to be collected, or in a truck on its way to be stored. */
const held = (s: GameState, g: Good) => index(s).structures.reduce((n, x) => n + (isDepot(x) || isPort(x) ? x.stock[g] ?? 0 : 0), 0) + s.jobs.reduce((n, j) => n + (j.kind === 'pickup' && j.loaded && j.good === g ? j.qty : 0), 0);
/** What a town can do without. It looks after its own shops and its own share of what is shipped first. */
const spare = (s: GameState, g: Good) => index(s).structures.reduce((n, x) => n + (isDepot(x) && isUsable(x) ? Math.max(0, available(s, x, g)) : 0), 0) - Math.max(s.keep[g], s.shipIn?.[g] ?? 0);
/** How much of each good every town should send to its port for the others. */
function asksOf(towns: GameState[]): Stock[] {
  const out: Stock[] = towns.map(() => ({})), ports = towns.map((s) => { const x = portOf(s); return x && isUsable(x) ? x : undefined; });
  towns.forEach((s, i) => {
    // Nowhere for a ship to put it down.
    if (!ports[i] || !s.shipIn) return;
    for (const g of ALL_GOODS) {
      if (!s.shipIn[g]) continue;
      let need = s.shipIn[g]! - held(s, g);
      // Already on its way, or on the quay over there.
      towns.forEach((q, j) => { const v = portOf(q)?.ship; if (v && (v.leg === 'back' || v.leg === 'port' ? j === i : v.to === i)) need -= v.cargo[g] ?? 0; });
      towns.forEach((q, j) => {
        if (j === i || !ports[j]) return;
        const waiting = (ports[j]!.crates?.[g] ?? 0) + q.jobs.reduce((n, k) => n + (k.kind === 'ship' && k.good === g ? k.qty : 0), 0);
        need -= waiting;
        const n = Math.min(need, spare(q, g));
        if (n >= 1) { out[j][g] = (out[j][g] ?? 0) + Math.floor(n); need -= n; }
      });
    }
  });
  return out;
}

const worth = (k: Stock) => ALL_GOODS.reduce((n, g) => n + (k[g] ?? 0) * GOODS[g].price, 0);
/** Moves what is wanted at the other end off the quay and into the hold. */
function load(x: Structure, v: Voyage, to: GameState, size: number) {
  let room = size - cargoOf(v);
  const taken: Stock = {};
  for (const g of ALL_GOODS) {
    const n = Math.min(room, to.shipIn?.[g] ? x.crates?.[g] ?? 0 : 0);
    if (n <= 0) continue;
    x.crates![g]! -= n; v.cargo[g] = (v.cargo[g] ?? 0) + n; taken[g] = n; room -= n;
  }
  x.today.goods += worth(taken);
}
/** Puts down as much as there is room for. Returns whether the hold is empty. */
function unload(x: Structure, v: Voyage, emit: Emit) {
  let room = Math.floor(storageOf(x) - stockTotal(x)), n = 0;
  const put: Stock = {};
  for (const g of ALL_GOODS) {
    const k = Math.min(room, v.cargo[g] ?? 0);
    if (k <= 0) continue;
    x.stock[g] = (x.stock[g] ?? 0) + k; put[g] = k; room -= k; n += k;
    if ((v.cargo[g]! -= k) <= 0) delete v.cargo[g];
  }
  x.today.goods -= worth(put);
  if (n) emit({ type: 'pop', at: doorOf(x), text: `+${n}` });
  return !cargoOf(v);
}
/** Why a port's ship isn't going anywhere, leaving aside having nothing to carry. Null if nothing is stopping it. */
export function shipWait(s: GameState, x: Structure): string | null {
  if (!isUsable(x)) return 'Closed for now.';
  if (!staffed(s, x)) return 'It needs staff before the ship can sail.';
  return s.weather === 'storm' && !isTop(x) ? 'Too rough to sail. The ship is waiting for the storm to pass.' : null;
}
/** Moves every port's ship along. Each one works for its own port: it takes crates out, and brings back whatever is waiting for it over there. */
export function sail(towns: GameState[], emits: Emit[]) {
  if (towns.length < 2) return;
  towns.forEach((s, i) => {
    const x = portOf(s);
    if (!x) return;
    const v = (x.ship ??= { leg: 'port', since: s.time, due: s.time, to: 0, cargo: {} }), to = (leg: Voyage['leg'], far = 0) => { v.leg = leg; v.since = s.time; v.due = s.time + far; };
    if (v.leg === 'port') {
      if (!isUsable(x)) return;
      // Something nobody wants any more, or has a port for, goes back to being the town's own.
      for (const g of ALL_GOODS) if (x.crates?.[g] && !towns.some((q) => q !== s && q.shipIn?.[g] && portOf(q))) { x.stock[g] = (x.stock[g] ?? 0) + x.crates[g]!; delete x.crates[g]; }
      if (!unload(x, v, emits[i]) || shipWait(s, x)) return;
      const ready = (q: GameState) => { const p = portOf(q); return !p || q === s || !isUsable(p) || (q.weather === 'storm' && !isTop(x)) ? 0 : ALL_GOODS.reduce((n, g) => n + (q.shipIn?.[g] ? x.crates?.[g] ?? 0 : 0), 0); };
      const best = towns.map((q, j) => ({ j, n: ready(q) })).sort((a, b) => b.n - a.n)[0];
      if (!best.n) { v.since = s.time; return; }
      if (best.n < shipSize(x) * SHIP.half && s.time - v.since < SHIP.wait) return;
      v.to = best.j; load(x, v, towns[v.to], shipSize(x)); to('out', SHIP.crossing);
      return;
    }
    if (s.time < v.due) return;
    if (v.leg === 'back') return to('port');
    const q = towns[v.to], p = q && portOf(q);
    if (v.leg === 'out') to('there');
    const empty = p && isUsable(p) ? unload(p, v, emits[v.to]) : false;
    if (!empty && s.time - v.since < SHIP.patience) return;
    if (empty && p) { v.cargo = {}; load(p, v, s, shipSize(x)); }
    to('back', SHIP.crossing);
  });
}

/** Only the first town keeps what is shared, and nobody keeps what can be worked out again. */
export function packWorld(first: GameState): GameState {
  if (!first.world) return first;
  const { kin: _, ...rest } = first, drop = new Set<string>([...SHARED, 'kin']);
  return { ...rest, world: { ...first.world, isles: first.world.isles.map((s) => Object.fromEntries(Object.entries(s).filter(([k]) => !drop.has(k))) as unknown as GameState) } };
}
export function unpackWorld(first: GameState) { if (first.world) { for (const s of first.world.isles) lend(first, s); meetKin(townsOf(first)); } }
/** A founding town's first line in its noticeboard. */
export const welcome = (s: GameState) => log(s, 'Four founders have rowed ashore. Time to build a town!', 'good');
