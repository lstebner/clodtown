import { isCamp } from './camp';
import { BURN_TIME, HOSE_TIME, CAMP_PRICE, UPGRADE_TIME, DRIVE_SPEED, LEVEL_SIZE, LOAD_TIME, LUMBER_PRICE, SHIFTS, TRUCK_CAP, SHIP, SMALL_LOAD, MARKET_DEPTH, MARKET_FLOOR, FAIR_PRICE, FILLING_UP, MAX_LEVEL } from './config';
import { ALL_GOODS, GOODS, STRUCTURES, specialtyOf } from './data';
import { ingredientsOf, specialsAt } from './ideas';
import { exitFor, newVisitor } from './travel';
import type { Emit, GameState, Good, Job, Person, Point, Structure, Trip, Vehicle, VehicleKind } from './types';
import {
  advance, along, clamp, deed, defOf, dist, roadDist, doorById, doorOf, earn, index, isBuilt, isDepot, isPort, isShut, isTop, isUsable, log, makeTrip, maxJobs, minuteOf, mod, stockTotal, storageOf, trucksOf, nameFor, huntOf } from './util';

export const truckCap = (s: GameState) => Math.floor(TRUCK_CAP * mod(s, 'truck'));
export const exportPrice = (s: GameState, g: Good) => GOODS[g].price * s.market[g] * mod(s, 'export');

const dent = (g: Good, n: number) => (n * GOODS[g].price) / MARKET_DEPTH / 2;
/** An export that no truck has set out for yet, so the goods are still on the shelf. */
const isQueued = (j: Job) => j.kind === 'export' && j.vehicle === null;
/** Whether a warehouse should sit on a good rather than sell it, orders aside. */
const isWaiting = (s: GameState, w: Structure, g: Good) => !!s.hold?.includes(g) || (s.market[g] < FAIR_PRICE && stockTotal(w) < storageOf(w) * FILLING_UP);
/** What selling some of what is in the warehouses would bring in right now, a truckload at a time, as each one lowers the price. */
export function saleQuote(s: GameState, g: Good, want: number) {
  const max = index(s).structures.reduce((n, w) => n + (isDepot(w) && isUsable(w) ? Math.max(0, available(s, w, g)) : 0), 0) + s.jobs.reduce((n, j) => n + (isQueued(j) && !j.now && j.good === g ? j.qty : 0), 0);
  const qty = clamp(Math.floor(want) || 0, 0, max), each = exportPrice(s, g) / s.market[g];
  let m = s.market[g], pay = 0;
  for (let left = qty; left > 0; left -= truckCap(s)) { const n = Math.min(left, truckCap(s)); pay += Math.round(n * each * m); m = Math.max(MARKET_FLOOR, m - dent(g, n)); }
  return { max, qty, pay };
}
/** How much of a sale the player asked for has still to be sold. */
export const saleLeft = (s: GameState, g: Good) => s.jobs.reduce((n, j) => n + (j.now && j.good === g ? j.qty : 0), 0);
export function sellGoods(s: GameState, g: Good, qty: number) {
  // Loads that were going by themselves are part of this. Any extras left over are asked for again later.
  s.jobs = s.jobs.filter((j) => j.now || j.good !== g || !isQueued(j));
  for (const w of index(s).structures) if (isDepot(w) && isUsable(w)) for (let left = Math.min(qty, available(s, w, g)); left > 0;) { const n = Math.min(left, truckCap(s)); addJob(s, 'export', w.id, exitFor(s, doorOf(w)), g, n); s.jobs.at(-1)!.now = true; left -= n; qty -= n; }
}
/** Loads that no truck has set out for stay in the warehouse. */
export const stopSale = (s: GameState, g: Good) => { s.jobs = s.jobs.filter((j) => !(j.now && j.good === g && isQueued(j))); };

/** What a structure sends away. */
export function outputOf(x: Structure): Good | null {
  return x.farm ? x.farm.crop : defOf(x).recipe?.out ?? huntOf(x)?.good ?? defOf(x).haul ?? null;
}
/** What a structure wants delivered. Shops also want whatever goes into the inventions they sell. */
export function inputsOf(s: GameState, x: Structure): Good[] {
  const d = defOf(x);
  if (d.venue?.uses) return [...new Set([...d.venue.uses, ...(d.venue.treats ?? []), ...specialsAt(s, x).flatMap(ingredientsOf)])];
  if (d.recipe) return [d.recipe.in];
  return x.farm ? ['compost'] : [];
}
export const inputCap = (x: Structure) => (x.farm ? 8 : defOf(x).recipe ? Math.floor(storageOf(x) / 2) : storageOf(x));

const leaving = (s: GameState, id: number, g: Good) => s.jobs.reduce((n, j) => n + (j.from === id && j.good === g && !j.loaded ? j.qty : 0), 0);
const coming = (s: GameState, id: number, g?: Good) => s.jobs.reduce((n, j) => n + (j.to === id && (!g || j.good === g) ? j.qty : 0), 0);
export const available = (s: GameState, x: Structure, g: Good) => Math.floor((x.stock[g] ?? 0) - leaving(s, x.id, g));

/** Where a structure's goods would go if it were demolished: to the nearest depots with room, most valuable first. What doesn't fit is lost. */
export function salvage(s: GameState, x: Structure) {
  const held = new Map<Good, number>(), add = (g: Good, n: number) => held.set(g, (held.get(g) ?? 0) + n);
  for (const g of ALL_GOODS) { const n = (x.stock[g] ?? 0) + (x.crates?.[g] ?? 0) + (x.ship?.cargo[g] ?? 0); if (n) add(g, n); }
  for (const v of Object.values(s.vehicles)) if (v.home === x.id && v.good) add(v.good, v.cargo);
  const depots = index(s).structures.filter((w) => w !== x && isDepot(w) && isUsable(w)).map((w) => ({ w, far: roadDist(s, doorOf(w), doorOf(x)), room: Math.floor(storageOf(w) - stockTotal(w) - coming(s, w.id)) })).sort((a, b) => a.far - b.far);
  const moves: { to: Structure; good: Good; qty: number }[] = [];
  let moved = 0, lost = 0;
  for (const [good, n] of [...held].sort((a, b) => GOODS[b[0]].price - GOODS[a[0]].price)) {
    let left = Math.floor(n);
    for (const d of depots) { const qty = Math.min(left, d.room); if (qty > 0) { moves.push({ to: d.w, good, qty }); d.room -= qty; left -= qty; moved += qty; } }
    lost += left;
  }
  return { moves, moved, lost };
}

function addJob(s: GameState, kind: Job['kind'], from: number, to: number, good: Good, qty: number) {
  s.jobs.push({ id: s.nextId++, kind, from, to, good, qty: Math.floor(qty), vehicle: null, loaded: false });
}

export function requestJobs(s: GameState) {
  const all = index(s).structures.filter(isBuilt);
  const houses = all.filter((x) => isDepot(x) && isUsable(x));
  if (!houses.length) return;
  // Loads that were queued before the price fell, or before the player stopped selling. Any that an order needs are asked for again below.
  s.jobs = s.jobs.filter((j) => j.now || !isQueued(j) || !isWaiting(s, s.structures[j.from], j.good));
  const cap = truckCap(s);
  const holders = new Map<Good, Structure[]>(ALL_GOODS.map((g) => [g, []]));
  for (const x of all) { if (isDepot(x) || isPort(x)) for (const a of holders.values()) a.push(x); else { const g = outputOf(x); if (g) holders.get(g)!.push(x); } }
  // Tallied once and kept up to date, because a big town has a lot of jobs.
  const going = new Map<string, number>(), due = new Map<string, number>();
  const bump = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  const note = (j: Pick<Job, 'from' | 'to' | 'good' | 'qty'>, loaded = false) => {
    if (!loaded) bump(going, `${j.from}:${j.good}`, j.qty);
    bump(due, `${j.to}:${j.good}`, j.qty); bump(due, `${j.to}`, j.qty);
  };
  for (const j of s.jobs) note(j, j.loaded);
  const free = (x: Structure, g: Good) => Math.floor((x.stock[g] ?? 0) - (going.get(`${x.id}:${g}`) ?? 0));
  const add = (kind: Job['kind'], from: number, to: number, good: Good, qty: number) => { addJob(s, kind, from, to, good, qty); note({ from, to, good, qty: Math.floor(qty) }); };

  // Shops, factories and farms ask for what they need.
  for (const x of all) {
    const wants = inputsOf(s, x), uses = defOf(x).venue?.uses;
    if (!wants.length) continue;
    // An invention can't be made with something missing, so those go first and have a shelf of their own.
    const gone = [...new Set(specialsAt(s, x).flatMap(ingredientsOf))].find((g) => (x.stock[g] ?? 0) + (due.get(`${x.id}:${g}`) ?? 0) < 3 && holders.get(g)!.some((w) => w !== x && free(w, g) >= 3));
    if (gone) {
      const from = holders.get(gone)!.filter((w) => w !== x && free(w, gone) >= 3).sort((a, b) => roadDist(s, doorOf(a), doorOf(x)) - roadDist(s, doorOf(b), doorOf(x)))[0];
      add('deliver', from.id, x.id, gone, Math.min(SMALL_LOAD, free(from, gone)));
      continue;
    }
    const limit = inputCap(x);
    const have = wants.reduce((n, g) => n + (x.stock[g] ?? 0) + (due.get(`${x.id}:${g}`) ?? 0), 0);
    if (have > limit * 0.6) continue;
    let best: { g: Good; from: Structure; n: number } | null = null, top = -Infinity;
    for (const g of wants) {
      // A little of anything that isn't the place's usual fare, and only once it has run low.
      const extra = !!uses && !uses.includes(g);
      if (extra && (x.stock[g] ?? 0) + (due.get(`${x.id}:${g}`) ?? 0) >= 2) continue;
      for (const from of holders.get(g)!) {
        if (from === x) continue;
        const n = Math.min(cap, limit - have, free(from, g), extra ? SMALL_LOAD : Infinity);
        if (n < Math.min(6, limit / 2)) continue;
        // Prefer variety on the shelf, then nearby goods.
        const score = n * 0.3 - (x.stock[g] ?? 0) - roadDist(s, doorOf(from), doorOf(x)) * 2 + (extra ? 4 : 0);
        if (score > top) { top = score; best = { g, from, n }; }
      }
    }
    if (best) add('deliver', best.from.id, x.id, best.g, best.n);
  }
  // Producers ask for a pickup once there is a decent load.
  for (const x of all) {
    const g = outputOf(x);
    if (!g) continue;
    const n = free(x, g);
    if (n < 12) continue;
    const to = houses
      .filter((w) => stockTotal(w) + (due.get(`${w.id}`) ?? 0) + 12 < storageOf(w))
      .sort((a, b) => roadDist(s, doorOf(a), doorOf(x)) - roadDist(s, doorOf(b), doorOf(x)))[0];
    if (to) add('pickup', x.id, to.id, g, Math.min(cap, n, storageOf(to) - stockTotal(to) - (due.get(`${to.id}`) ?? 0)));
  }
  // Ports keep nothing for themselves. Whatever a ship brought goes to the warehouses, unless a shop was quicker.
  const quay = all.find((x) => isPort(x) && isUsable(x));
  if (quay) for (const g of ALL_GOODS) {
    for (let n = free(quay, g); n >= 1;) {
      const to = houses.find((w) => stockTotal(w) + (due.get(`${w.id}`) ?? 0) + Math.min(n, 12) < storageOf(w));
      if (!to) break;
      const load = Math.min(cap, n, Math.floor(storageOf(to) - stockTotal(to) - (due.get(`${to.id}`) ?? 0)));
      add('pickup', quay.id, to.id, g, load); n -= load;
    }
  }
  // What the other islands asked for goes to the port, before anything is sold. There is only so much room on the quay.
  if (quay && s.kin) for (const g of ALL_GOODS) {
    let left = s.kin.asks[g] ?? 0, room = Math.floor(defOf(quay).port! * LEVEL_SIZE[quay.level - 1] * SHIP.crates) - ALL_GOODS.reduce((n, q) => n + (quay.crates?.[q] ?? 0), 0) - s.jobs.reduce((n, j) => n + (j.kind === 'ship' ? j.qty : 0), 0);
    for (const w of houses) {
      const n = Math.min(cap, left, room, free(w, g));
      if (n < Math.min(6, left)) continue;
      if (n < 1) break;
      add('ship', w.id, quay.id, g, n); left -= n; room -= n;
    }
  }
  // Whatever is above the keep level goes abroad, once the price is fair or the shelves are filling up.
  for (const g of ALL_GOODS) {
    const held = houses.reduce((n, w) => n + free(w, g), 0);
    // An order may use what the player keeps back, but only as much as it still needs.
    const due = s.orders.reduce((n, o) => n + (o.accepted && o.good === g ? o.qty - o.got : 0), 0);
    const onWay = due && s.jobs.reduce((n, j) => n + (j.kind === 'export' && j.good === g ? j.qty : 0), 0);
    let ordered = Math.min(held, Math.max(0, due - onWay)), spare = Math.max(held - Math.max(s.keep[g], s.shipIn?.[g] ?? 0), ordered);
    for (const w of houses) {
      const wait = isWaiting(s, w, g), n = Math.min(cap, wait ? ordered : spare, free(w, g));
      if (n < (ordered ? 1 : 12)) continue;
      add('export', w.id, exitFor(s, doorOf(w)), g, n);
      spare -= n; ordered = Math.max(0, ordered - n);
    }
  }
}

function send(s: GameState, v: Vehicle, to: number, state: Vehicle['state']) {
  const base = s.structures[v.home], express = base && isDepot(base) && isTop(base);
  v.trip = makeTrip(s, v.pos, doorById(s, to), DRIVE_SPEED * (express ? 1.4 : 1));
  v.state = state;
}

function dispatchTrucks(s: GameState) {
  const ix = index(s);
  // Building sites and sold-out shops jump the queue. Exports wait their turn, unless the shelves are nearly full and would jam everything.
  const waits = (j: Job) => {
    const from = s.structures[j.from], to = s.structures[j.to];
    if (j.kind === 'deliver' && to?.lumberDue && j.good === 'lumber') return -1;
    if (j.kind === 'deliver' && to && defOf(to).venue && stockTotal(to) < 1) return -1;
    return +(j.kind === 'export' && !j.now && !!from && stockTotal(from) < storageOf(from) * FILLING_UP);
  };
  const queue = s.jobs.filter((j) => j.vehicle === null).sort((a, b) => waits(a) - waits(b) || a.id - b.id);
  if (!queue.length) return;
  const free = Object.values(s.vehicles).filter((v) => v.kind === 'truck' && v.state === 'idle');
  const crews = new Map<number, Person[]>();
  for (const v of free) if (!crews.has(v.home)) crews.set(v.home, (ix.onDuty.get(v.home) ?? []).filter((p) => p.doing === 'work' && p.until - s.time > 30));
  for (const j of queue) {
    const at = doorById(s, j.from);
    const v = free.filter((t) => t.state === 'idle' && s.structures[t.home] && isUsable(s.structures[t.home]) && crews.get(t.home)!.length)
      .sort((a, b) => roadDist(s, a.pos, at) - roadDist(s, b.pos, at))[0];
    if (!v) return;
    const crew = crews.get(v.home)!;
    const idleTrucks = free.filter((t) => t.home === v.home && t.state === 'idle').length;
    const team = crew.splice(0, crew.length > idleTrucks ? 2 : 1);
    for (const p of team) { p.doing = 'drive'; p.at = null; p.trip = null; }
    v.crew = team.map((p) => p.id); v.job = j.id; j.vehicle = v.id;
    send(s, v, j.from, 'toSource');
  }
}

function release(s: GameState, v: Vehicle) {
  const home = s.structures[v.home];
  for (const id of v.crew) {
    const p = s.people[id];
    if (!p) continue;
    p.pos = { ...v.pos }; p.trip = null;
    if (home && p.job === home.id && !isShut(home)) {
      // Back on shift, or clocking off if it ended while they were out.
      const m = minuteOf(s.time), { start, end } = SHIFTS[p.shift];
      p.at = p.target = home.id; p.doing = 'work';
      p.until = m >= start && m < end ? s.time - m + end : s.time + 1;
    }
    else { p.doing = 'idle'; p.at = null; p.target = null; p.until = s.time + 1; }
  }
  v.crew = [];
}
export { release as releaseCrew };

export function deliver(s: GameState, v: Vehicle, j: Job, emit: Emit) {
  const g = v.good!, n = v.cargo;
  if (j.kind === 'export') {
    const pay = Math.round(n * exportPrice(s, g));
    s.market[g] = Math.max(MARKET_FLOOR, s.market[g] - dent(g, n));
    earn(s, pay, s.structures[v.home]);
    s.stats.exports += pay; s.stats.goods += n;
    emit({ type: 'cash', at: { x: v.pos.x + 0.3, y: v.pos.y }, amount: pay });
    const o = s.orders.find((q) => q.accepted && q.good === g && q.got < q.qty);
    if (o) {
      o.got = Math.min(o.qty, o.got + n);
      if (o.got >= o.qty) {
        earn(s, o.reward); deed(s, `order:${o.town}`);
        log(s, `${o.town} received all ${o.qty} ${GOODS[g].name} and paid a $${o.reward} bonus.`, 'good');
        emit({ type: 'toast', text: `Order for ${o.town} complete: +$${o.reward}`, mood: 'good' });
        s.orders = s.orders.filter((q) => q !== o);
      }
    }
  } else {
    const x = s.structures[j.to];
    if (j.kind === 'ship') { (x.crates ??= {})[g] = (x.crates[g] ?? 0) + n; x.today.goods -= n * GOODS[g].price; }
    else if (g === 'lumber' && x.lumberDue > 0) receiveLumber(s, x, n);
    else { x.stock[g] = (x.stock[g] ?? 0) + n; x.today.goods -= n * GOODS[g].price; }
  }
  v.cargo = 0; v.good = null;
  s.stats.deliveries++;
}

/** The cow has right of way: slow down as she gets close, then pull away gently once she has passed. */
export function paceFor(s: GameState, v: { pos: Point; trip: Trip | null; pace?: number; kind?: VehicleKind }): number {
  let limit = 1;
  if (v.trip && v.kind !== 'fire' && s.scenes.some((q) => q.kind === 'cow')) {
    const ahead = along(v.trip, Math.min(v.trip.len, v.trip.d + 0.05));
    for (const q of s.scenes) {
      if (q.kind !== 'cow') continue;
      const gap = dist(q.pos, v.pos);
      if (dist(q.pos, ahead) < gap) limit = Math.min(limit, clamp((gap - 0.36) / 0.6, 0, 1));
    }
  }
  return Math.min(limit, (v.pace ?? 1) + 0.06);
}

function updateTruck(s: GameState, v: Vehicle, emit: Emit) {
  const j = v.job ? s.jobs.find((q) => q.id === v.job) : undefined;
  if (v.state === 'toHome' || (v.state !== 'idle' && !j)) {
    if (v.state !== 'toHome') { v.job = null; send(s, v, v.home, 'toHome'); return; }
    if (!advance(v)) return;
    const home = s.structures[v.home];
    if (home && v.cargo && v.good) { home.stock[v.good] = (home.stock[v.good] ?? 0) + v.cargo; home.today.goods -= v.cargo * GOODS[v.good].price; }
    v.cargo = 0; v.good = null; v.state = 'idle';
    release(s, v);
    return;
  }
  if (!j) return;
  const done = () => { s.jobs = s.jobs.filter((q) => q !== j); v.job = null; send(s, v, v.home, 'toHome'); };
  if (v.state === 'toSource' && advance(v)) { v.state = 'loading'; v.load = v.timer = Math.ceil(LOAD_TIME / Math.max(1, v.crew.length)); }
  else if (v.state === 'loading' && --v.timer <= 0) {
    const from = s.structures[j.from];
    const n = Math.min(j.qty, Math.floor(from?.stock[j.good] ?? 0));
    if (n < 1) return done();
    from.stock[j.good]! -= n;
    from.today.goods += n * GOODS[j.good].price;
    j.qty = n; j.loaded = true; v.good = j.good; v.cargo = n;
    send(s, v, j.to, 'toDest');
  } else if (v.state === 'toDest' && advance(v)) { v.state = 'unloading'; v.load = v.timer = Math.ceil(LOAD_TIME / Math.max(1, v.crew.length)); }
  else if (v.state === 'unloading' && --v.timer <= 0) { deliver(s, v, j, emit); done(); }
}

function updateFireTruck(s: GameState, v: Vehicle, emit: Emit) {
  const staffed = (index(s).staff.get(v.home)?.length ?? 0) > 0;
  const x = v.target ? s.structures[v.target] : undefined;
  if (v.state === 'idle') {
    // A station on fire can still save itself.
    const home = s.structures[v.home];
    if (!staffed || (!isUsable(home) && !home?.fire)) return;
    if (!index(s).structures.some((q) => q.fire > 0)) return;
    const taken = new Set(Object.values(s.vehicles).filter((q) => q.kind === 'fire').map((q) => q.target));
    const fire = index(s).structures.find((q) => q.fire > 0 && !taken.has(q.id));
    if (fire) { v.target = fire.id; v.trip = makeTrip(s, v.pos, doorOf(fire), DRIVE_SPEED * 1.7); v.state = 'toDest'; }
    return;
  }
  if (v.state === 'toHome') { if (advance(v)) v.state = 'idle'; return; }
  if (!x || x.fire === 0) { v.target = null; send(s, v, v.home, 'toHome'); return; }
  if (v.state === 'toDest') { if (advance(v)) { v.state = 'unloading'; v.timer = Math.round(HOSE_TIME[0] + (HOSE_TIME[1] - HOSE_TIME[0]) * Math.min(1, x.fire / BURN_TIME)); } return; }
  x.fire *= (v.timer - 1) / v.timer;
  if (--v.timer <= 0) {
    x.fire = 0; deed(s, 'fire');
    log(s, `Firefighters saved ${x.name}.`, 'good');
    emit({ type: 'toast', text: `Fire out at ${x.name}`, mood: 'good' });
  }
}

function updateGarbage(s: GameState, v: Vehicle) {
  const onDuty = (index(s).onDuty.get(v.home)?.length ?? 0) > 0;
  const next = () => {
    if (!onDuty) return false;
    let x: Structure | undefined;
    for (const q of index(s).structures) if (q.trash > (x?.trash ?? 20) && isBuilt(q)) x = q;
    if (x) { v.target = x.id; send(s, v, x.id, 'toDest'); return true; }
    return false;
  };
  if (v.state === 'idle') next();
  else if (v.state === 'toHome') { if (advance(v)) v.state = 'idle'; }
  else if (v.state === 'toDest') { if (advance(v)) { v.state = 'loading'; v.timer = 12; } }
  else if (--v.timer <= 0) {
    if (v.target && s.structures[v.target]) s.structures[v.target].trash = 0;
    v.target = null;
    if (!next()) send(s, v, v.home, 'toHome');
  }
}

// ---- lumber for building sites
export const lumberPrice = (s: GameState) => Math.round(LUMBER_PRICE * s.market.lumber);
function lumberSources(s: GameState, not?: Structure): Structure[] {
  const ix = index(s);
  const canHaul = ix.structures.some((w) => isDepot(w) && isUsable(w) && ix.staff.get(w.id)?.length);
  return canHaul ? ix.structures.filter((x) => x !== not && isUsable(x) && (isDepot(x) || isPort(x) || outputOf(x) === 'lumber')) : [];
}
/** Lumber the town owns and has trucks to move. */
export const townLumber = (s: GameState, not?: Structure) => lumberSources(s, not).reduce((n, x) => n + Math.max(0, available(s, x, 'lumber')), 0);

export function sendSupplier(s: GameState, to: Structure, qty: number) {
  const id = s.nextId++, value = qty * lumberPrice(s), pos = doorById(s, 0);
  s.vehicles[id] = {
    id, kind: 'supplier', home: 0, state: 'toDest', pos, trip: makeTrip(s, pos, doorOf(to), DRIVE_SPEED), job: null, target: to.id,
    good: 'lumber', cargo: qty, crew: [], timer: 0, load: 0, value,
  };
  earn(s, -value);
  if (!isBuilt(to)) to.homemade = undefined;
}
/** Gets lumber moving to a site: the town's own first, then bought from outside. */
export function supplySite(s: GameState, x: Structure, qty: number) {
  for (const from of lumberSources(s, x).sort((a, b) => roadDist(s, doorOf(a), doorOf(x)) - roadDist(s, doorOf(b), doorOf(x)))) {
    for (;;) {
      const n = Math.min(truckCap(s), qty, available(s, from, 'lumber'));
      // A waiting site doesn't send trucks for a plank at a time.
      if (n < Math.max(1, x.waits ? Math.min(6, qty) : 1)) break;
      addJob(s, 'deliver', from.id, x.id, 'lumber', n);
      qty -= n;
    }
  }
  if (qty > 0 && !x.waits) sendSupplier(s, x, qty);
}
function receiveLumber(s: GameState, x: Structure, n: number) {
  x.lumberDue = Math.max(0, x.lumberDue - n);
  if (x.lumberDue) return;
  x.waits = undefined;
  if (x.upgrading) x.workLeft = x.workTotal = upgradeTime(x);
}
/** Minutes of work to reach the next level, or to turn a camp into homes. */
export const upgradeTime = (x: Structure, to = x.becomes ?? 'apartment') => Math.round(isCamp(x) ? STRUCTURES[to].build * CAMP_PRICE : defOf(x).build * UPGRADE_TIME[x.level - 1]);
export function finishUpgrade(s: GameState, x: Structure, emit: Emit) {
  x.workLeft = x.workTotal = undefined; x.begun = false;
  emit({ type: 'pop', at: doorOf(x), text: '* upgraded *' });
  if (isCamp(x)) {
    const to = x.becomes ?? 'apartment', name = nameFor(s, to);
    if (x.name === defOf(x).name) x.name = name;
    x.def = to; x.becomes = undefined; x.upgrading = false; s.stats.built++; s.rev++; deed(s, 'camp');
    log(s, `The campers helped turn their tents into ${x.name}.`, 'good');
    return;
  }
  const before = maxJobs(x);
  x.upgrading = false; x.level++; s.stats.upgrades++;
  x.slots += maxJobs(x) - before;
  log(s, `${x.name} was upgraded to level ${x.level}.${x.level === MAX_LEVEL ? ` New: ${specialtyOf(defOf(x)).name}.` : ''}`, 'good');
  // Homes change how their neighbours look.
  s.rev++;
}
/** Lumber a waiting site still has no source for, and what buying it would cost. */
export function lumberGap(s: GameState, x: Structure) {
  const qty = x.waits ? Math.max(0, x.lumberDue - coming(s, x.id, 'lumber')) : 0;
  return { qty, cost: qty * lumberPrice(s) };
}
/** Sends sites the lumber they are waiting for as it turns up, and replaces lumber that went missing on the way, such as when its warehouse was demolished. */
function checkSites(s: GameState) {
  for (const x of index(s).structures.filter((q) => q.lumberDue).sort((a, b) => (a.turn ?? 0) - (b.turn ?? 0))) {
    const bought = Object.values(s.vehicles).reduce((n, v) => n + (v.kind === 'supplier' && v.target === x.id ? v.cargo : 0), 0);
    const short = x.lumberDue - bought - coming(s, x.id, 'lumber');
    if (short > 0) supplySite(s, x, short);
  }
}
function updateSupplier(s: GameState, v: Vehicle) {
  if (v.trip) { advance(v); return; }
  if (v.state === 'toDest') { v.state = 'unloading'; v.timer = LOAD_TIME; return; }
  if (v.state !== 'unloading') { delete s.vehicles[v.id]; return; }
  if (--v.timer > 0) return;
  const x = v.target ? s.structures[v.target] : undefined;
  if (x?.lumberDue) receiveLumber(s, x, v.cargo);
  else if (x) x.stock.lumber = (x.stock.lumber ?? 0) + v.cargo;
  v.cargo = 0; v.good = null; v.target = null;
  send(s, v, 0, 'toHome');
}
/** Room for bought lumber. Ignores planned pickups, which would otherwise block buying in a busy town. */
export function lumberRoom(s: GameState): { to: Structure; room: number } | null {
  const rows = index(s).structures.filter((x) => isDepot(x) && isUsable(x) && !x.lumberDue).map((to) => {
    const bought = Object.values(s.vehicles).reduce((n, v) => n + (v.kind === 'supplier' && v.target === to.id ? v.cargo : 0), 0);
    return { to, room: Math.floor(storageOf(to) - stockTotal(to) - bought) };
  });
  return rows.sort((a, b) => b.room - a.room)[0] ?? null;
}

function updateBus(s: GameState, v: Vehicle) {
  if (v.trip) { advance(v); return; }
  if (v.state === 'toDest') {
    v.state = 'unloading'; v.timer = 20;
    for (; v.load > 0; v.load--) { const p = newVisitor(s); p.pos = { ...v.pos }; p.until = s.time + v.load; }
  } else if (v.state === 'unloading') { if (--v.timer <= 0) send(s, v, 0, 'toHome'); }
  else delete s.vehicles[v.id];
}

export function updateLogistics(s: GameState, emit: Emit) {
  const ix = index(s);
  if (s.time % 15 === 0) {
    checkSites(s);
    requestJobs(s);
    // Each depot has as many vehicles as its level allows.
    const have = new Map<number, number>();
    for (const v of Object.values(s.vehicles)) have.set(v.home, (have.get(v.home) ?? 0) + 1);
    for (const x of ix.structures) {
      const kind = isDepot(x) ? 'truck' : x.def === 'fire' ? 'fire' : x.def === 'dump' ? 'garbage' : null;
      if (!kind || !isBuilt(x)) continue;
      for (let i = have.get(x.id) ?? 0; i < trucksOf(x); i++) {
        const id = s.nextId++;
        s.vehicles[id] = { id, kind, home: x.id, state: 'idle', pos: doorOf(x), trip: null, job: null, target: null, good: null, cargo: 0, crew: [], timer: 0, load: 0 };
      }
    }
  }
  if (s.time % 3 === 0) dispatchTrucks(s);
  for (const v of Object.values(s.vehicles)) {
    v.pace = paceFor(s, v);
    if (v.kind === 'truck') updateTruck(s, v, emit);
    else if (v.kind === 'fire') updateFireTruck(s, v, emit);
    else if (v.kind === 'garbage') updateGarbage(s, v);
    else if (v.kind === 'supplier') updateSupplier(s, v);
    else updateBus(s, v);
  }
}
