import { BIKE_FROM, BIKE_SPEED, REFUND, RIDE, TRANSIT, WALK_SPEED } from './config';
import { paceFor } from './logistics';
import { walkSpeed } from './people';
import type { Car, Emit, GameState, Leg, Line, Person, Point, Result, Stop, Transit, TransitKind, Trip } from './types';
import { advance, avenueName, clamp, dist, doorById, earn, index, log, makeTrip, minuteOf, mod, rand, roadDist, roadOpen, roadTrip, stepOff, streetName, think } from './util';

const fresh = (): Line['today'] => ({ rides: 0, in: 0, out: 0, left: 0 });
/** The town's transit, started the first time it is needed. Towns from before it existed have none. */
export function transitOf(s: GameState): Transit {
  return (s.transit ??= { open: [], rev: 0, stops: {}, lines: [], cars: [], fares: { bus: TRANSIT.bus.fare, subway: TRANSIT.subway.fare }, dear: { bus: 0, subway: 0 }, dearLast: { bus: 0, subway: 0 } });
}
export const transitOpen = (s: GameState, kind: TransitKind) => !!s.transit?.open.includes(kind);
export const lineOf = (s: GameState, id: number) => s.transit?.lines.find((l) => l.id === id);
export const linesAt = (s: GameState, stop: number) => s.transit?.lines.filter((l) => l.stops.includes(stop)) ?? [];
export const cornerName = (s: GameState, p: Point) => `${avenueName(s, p.x).replace(' Avenue', '')} and ${streetName(s, p.y).replace(' Street', '')}`;
export const inService = (t: number) => minuteOf(t) >= RIDE.from;
const word = { bus: { car: 'bus', stop: 'bus stop', line: 'Route' }, subway: { car: 'train', stop: 'station', line: 'Line' } };
export const transitWord = word;

// ---- the shape of a line
/** How far it is from one stop to the next. Buses keep to the roads. Tunnels run straight. */
const gapOf = (s: GameState, kind: TransitKind, a: Point, b: Point) => (kind === 'bus' ? roadDist(s, a, b) : Math.hypot(a.x - b.x, a.y - b.y));
/** The way from one stop to the next. */
export function legTrip(s: GameState, kind: TransitKind, a: Point, b: Point): Trip {
  const speed = TRANSIT[kind].speed;
  if (kind === 'bus') return roadTrip(s, a, b, speed);
  // Trips are measured in blocks across plus blocks down, so a slanted tunnel has its speed adjusted to match.
  const len = dist(a, b);
  return { pts: [{ x: a.x, y: a.y }, { x: b.x, y: b.y }], len, d: 0, speed: speed * (len / Math.max(0.01, Math.hypot(a.x - b.x, a.y - b.y))) };
}
const pathOf = (s: GameState, l: Line, stops: number[]): Point[] => stops.flatMap((id, i) => { const q = s.transit!.stops[id]; return i ? legTrip(s, l.kind, s.transit!.stops[stops[i - 1]], q).pts.slice(1) : [{ x: q.x, y: q.y }]; });
/** The whole way along a line, for drawing it. */
export const linePath = (s: GameState, l: Line) => pathOf(s, l, l.loop ? [...l.stops, l.stops[0]] : l.stops);
/** The stretch that joins the last stop to the first, whether or not it has been built. */
export const loopPath = (s: GameState, l: Line) => pathOf(s, l, [l.stops[l.stops.length - 1], l.stops[0]]);
/** Two stops make no loop, so a line that shrinks to that runs there and back again. */
const LOOP_STOPS = 3;
const spots = (s: GameState, l: Line) => l.stops.map((id) => s.transit!.stops[id]);
const lengthOf = (s: GameState, l: Line, pts: Point[]) => pts.reduce((n, p, i) => n + (i ? gapOf(s, l.kind, pts[i - 1], p) : 0), l.loop && pts.length >= LOOP_STOPS ? gapOf(s, l.kind, pts[pts.length - 1], pts[0]) : 0);
/** Where in the line a stop fits with the least extra distance, so stops can be added in any order. */
function slotFor(s: GameState, l: Line, p: Point) {
  const pts = spots(s, l), was = lengthOf(s, l, pts);
  let at = pts.length, extra = Infinity;
  for (let i = pts.length; i >= 0; i--) { const n = lengthOf(s, l, [...pts.slice(0, i), p, ...pts.slice(i)]) - was; if (n < extra - 1e-9) { extra = n; at = i; } }
  return { at, extra: Math.max(0, extra) };
}
const tunnel = (kind: TransitKind, blocks: number) => Math.round(blocks * TRANSIT[kind].tunnel);

// ---- what the player can do, and what it costs
/** Why a stop can't go on a corner, or null if it can. */
export function stopWait(s: GameState, kind: TransitKind, x: number, y: number): string | null {
  if (!transitOpen(s, kind)) return 'That blueprint is still locked.';
  if (!Number.isInteger(x) || !Number.isInteger(y) || !roadOpen(s, x, y)) return 'There is no road there yet.';
  const gap = TRANSIT[kind].gap, near = Object.values(s.transit!.stops).find((q) => q.kind === kind && dist(q, { x, y }) < gap);
  return near ? `Too close to ${cornerName(s, near)}. Leave at least ${gap} blocks between ${word[kind].stop}s.` : null;
}
/** A new stop, and the tunnel to reach it. */
export function stopPrice(s: GameState, kind: TransitKind, line: number | null, p: Point) {
  const l = line ? lineOf(s, line) : undefined;
  return TRANSIT[kind].stop + (l?.stops.length ? tunnel(kind, slotFor(s, l, p).extra) : 0);
}
export const joinPrice = (s: GameState, stop: Stop, l: Line) => (l.stops.length ? tunnel(l.kind, slotFor(s, l, stop).extra) : 0);
/** Tunnel that would no longer be needed if a line stopped calling somewhere. */
function slack(s: GameState, l: Line, stop: number) { const pts = spots(s, l); return Math.max(0, lengthOf(s, l, pts) - lengthOf(s, l, pts.filter((q) => q.id !== stop))); }
export const stopRefund = (s: GameState, q: Stop) => Math.round((TRANSIT[q.kind].stop + linesAt(s, q.id).reduce((n, l) => n + tunnel(l.kind, slack(s, l, q.id)), 0)) * REFUND);
export function lineRefund(s: GameState, l: Line) {
  const own = spots(s, l).filter((q) => linesAt(s, q.id).length === 1).length, { stop, car } = TRANSIT[l.kind];
  return Math.round((own * stop + tunnel(l.kind, lengthOf(s, l, spots(s, l))) + (l.cars - 1) * car) * REFUND);
}
/** The tunnel that would close a line into a loop. Buses have the road already. */
export const loopPrice = (s: GameState, l: Line) => { const pts = spots(s, l); return pts.length < LOOP_STOPS ? 0 : tunnel(l.kind, gapOf(s, l.kind, pts[pts.length - 1], pts[0])); };
export const loopRefund = (s: GameState, l: Line) => Math.round(loopPrice(s, l) * REFUND);
/** What a line costs to run for a day. */
export const lineCost = (l: Line) => (l.stops.length > 1 ? l.cars * TRANSIT[l.kind].run : 0);

const no = (error: string): Result => ({ ok: false, error });
type TransitCommand = Extract<import('./types').Command, { type: 'openLine' | 'buildStop' | 'joinLine' | 'leaveLine' | 'demolishStop' | 'closeLine' | 'renameLine' | 'setCars' | 'setLoop' | 'setFare' }>;
/** Carries out a transit command. `short` says how much money is missing. */
export function applyTransit(s: GameState, cmd: TransitCommand, short: (cost: number) => Result): Result {
  const t = transitOf(s);
  switch (cmd.type) {
    case 'openLine': {
      if (!transitOpen(s, cmd.kind)) return no('That blueprint is still locked.');
      const made = openLine(s, cmd.kind);
      return made ? { ok: true, id: made.id } : no(`The town can have ${TRANSIT[cmd.kind].lines} of these at most.`);
    }
    case 'buildStop': {
      const wait = stopWait(s, cmd.kind, cmd.x, cmd.y), l = cmd.line ? lineOf(s, cmd.line) : undefined;
      if (wait) return no(wait);
      if (cmd.line && l?.kind !== cmd.kind) return no('That line is gone.');
      const cost = stopPrice(s, cmd.kind, l?.id ?? null, cmd);
      if (s.cash < cost) return short(cost);
      const line = l ?? openLine(s, cmd.kind);
      if (!line) return no('Pick a line to add it to.');
      const stop: Stop = { id: s.nextId++, kind: cmd.kind, x: cmd.x, y: cmd.y, today: 0, last: 0 };
      earn(s, -cost);
      t.stops[stop.id] = stop;
      line.stops.splice(slotFor(s, line, stop).at, 0, stop.id);
      changed(s, line);
      return { ok: true, id: stop.id };
    }
    case 'joinLine': {
      const q = t.stops[cmd.stop], l = lineOf(s, cmd.line);
      if (!q || !l || q.kind !== l.kind) return no('That stop is gone.');
      if (l.stops.includes(q.id)) return no(`${l.name} already stops there.`);
      const cost = joinPrice(s, q, l);
      if (s.cash < cost) return short(cost);
      if (cost) earn(s, -cost);
      l.stops.splice(slotFor(s, l, q).at, 0, q.id);
      changed(s, l);
      return { ok: true };
    }
    case 'leaveLine': {
      const q = t.stops[cmd.stop], l = lineOf(s, cmd.line);
      if (!q || !l?.stops.includes(q.id)) return no('That line does not stop there.');
      if (linesAt(s, q.id).length < 2) return no('No other line stops there. Demolish it instead.');
      earn(s, Math.round(tunnel(l.kind, slack(s, l, q.id)) * REFUND));
      l.stops = l.stops.filter((id) => id !== q.id);
      changed(s, l);
      return { ok: true };
    }
    case 'demolishStop': {
      const q = t.stops[cmd.id];
      if (!q) return no('That stop is gone.');
      const at = linesAt(s, q.id);
      earn(s, stopRefund(s, q));
      for (const l of at) l.stops = l.stops.filter((id) => id !== q.id);
      for (const l of at) changed(s, l);
      if (!at.length) t.rev++;
      delete t.stops[q.id];
      return { ok: true };
    }
    case 'closeLine': {
      const l = lineOf(s, cmd.id);
      if (!l) return no('That line is gone.');
      earn(s, lineRefund(s, l));
      const own = l.stops.filter((id) => linesAt(s, id).length === 1);
      l.stops = [];
      changed(s, l);
      for (const id of own) delete t.stops[id];
      t.lines = t.lines.filter((q) => q !== l);
      log(s, `${l.name} has closed.`, 'meh');
      return { ok: true };
    }
    case 'renameLine': { const l = lineOf(s, cmd.id); if (!l) return no('That line is gone.'); l.name = cmd.name.trim().slice(0, 24) || l.name; return { ok: true }; }
    case 'setCars': {
      const l = lineOf(s, cmd.id);
      if (!l) return no('That line is gone.');
      const n = clamp(Math.round(cmd.cars), 1, TRANSIT[l.kind].most), by = n - l.cars, cost = by * TRANSIT[l.kind].car;
      if (by > 0 && s.cash < cost) return short(cost);
      if (!by) return { ok: true };
      if (by > 0) earn(s, -cost); else earn(s, Math.round(-cost * REFUND));
      l.cars = n; changed(s, l);
      return { ok: true };
    }
    case 'setLoop': {
      const l = lineOf(s, cmd.id);
      if (!l) return no('That line is gone.');
      if (cmd.loop && l.stops.length < LOOP_STOPS) return no(`A loop needs at least three ${word[l.kind].stop}s.`);
      if (cmd.loop === (l.loop ?? 0)) return { ok: true };
      if (cmd.loop && !l.loop) { const cost = loopPrice(s, l); if (s.cash < cost) return short(cost); if (cost) earn(s, -cost); }
      if (!cmd.loop) { const back = loopRefund(s, l); if (back) earn(s, back); }
      if (cmd.loop) l.loop = cmd.loop; else delete l.loop;
      changed(s, l);
      return { ok: true };
    }
    case 'setFare': t.fares[cmd.kind] = clamp(Math.round(cmd.fare), 0, RIDE.most); return { ok: true };
  }
}
function openLine(s: GameState, kind: TransitKind): Line | null {
  const t = transitOf(s), same = t.lines.filter((l) => l.kind === kind), free = Array.from({ length: TRANSIT[kind].lines }, (_, i) => i).find((i) => !same.some((l) => l.colour === i));
  if (free === undefined) return null;
  const l: Line = { id: s.nextId++, kind, colour: free, name: `${kind === 'bus' ? 'Route' : 'Line'} ${kind === 'bus' ? free + 1 : 'ABCD'[free]}`, stops: [], cars: 1, today: fresh(), last: fresh() };
  t.lines.push(l);
  return l;
}

/** After a line changes: nobody is left waiting for something that won't come, and its vehicles find their way back onto it. */
function changed(s: GameState, l: Line) {
  const t = s.transit!;
  t.rev++; s.rev++;
  if (l.stops.length < LOOP_STOPS) delete l.loop;
  for (const p of Object.values(s.people)) if (p.ride?.legs.some((q) => q.line === l.id && !(l.stops.includes(q.from) && l.stops.includes(q.to)))) { stepOff(s, p); walkOn(s, p); }
  const want = l.stops.length > 1 ? l.cars : 0, lap = l.loop ? l.stops.length : 2 * (l.stops.length - 1);
  let mine = t.cars.filter((q) => q.line === l.id);
  for (const q of mine.slice(want)) { for (const p of Object.values(s.people)) if (p.ride?.car === q.id) { stepOff(s, p); walkOn(s, p); } t.cars.splice(t.cars.indexOf(q), 1); }
  mine = mine.slice(0, want);
  for (const q of mine) if (!l.stops.includes(q.to)) {
    const to = spots(s, l).reduce((a, b) => (dist(b, q.pos) < dist(a, q.pos) ? b : a));
    q.to = to.id; q.trip = legTrip(s, l.kind, q.pos, to);
  }
  if (l.loop) for (const q of mine) q.dir = l.loop;
  // New ones start as far from the others as they can, so that they don't all come at once.
  const phase = (q: Car) => { const i = l.stops.indexOf(q.to); return l.loop || q.dir > 0 ? i : (lap - i) % lap; };
  while (mine.length < want) {
    const taken = mine.map(phase), room = (k: number) => Math.min(lap, ...taken.map((q) => Math.min((k - q + lap) % lap, (q - k + lap) % lap)));
    let at = 0; for (let k = 1; k < lap; k++) if (room(k) > room(at)) at = k;
    const up = l.loop ? l.loop > 0 : at < l.stops.length - 1, i = up || l.loop ? at : lap - at, here = t.stops[l.stops[i]], car: Car = { id: s.nextId++, line: l.id, to: here.id, dir: up ? 1 : -1, pos: { x: here.x, y: here.y }, trip: null, until: s.time + 2 };
    mine.push(car); t.cars.push(car);
  }
}

// ---- finding a way
interface Way { /** Waiting and riding, as minutes of walking that would be just as tiring. */ effort: number; legs: Leg[] }
interface Net { rev: number; land: number; stops: Stop[]; ways: (Way | null)[]; near: Map<string, { i: number; blocks: number }[]> }
const nets = new WeakMap<GameState, Net>();
/** Minutes from the first stop to each of the others, and for a whole lap: there and back, or once round. */
function timing(s: GameState, l: Line, loop: boolean) {
  const pts = spots(s, l), at = [0], { speed, dwell } = TRANSIT[l.kind];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + gapOf(s, l.kind, pts[i - 1], pts[i]) / speed + dwell);
  const end = at.length - 1;
  return { at, lap: loop ? at[end] + gapOf(s, l.kind, pts[end], pts[0]) / speed + dwell : 2 * at[end] };
}
/** How many minutes apart its vehicles come, going one way. Can also say how it would be as a loop, or not as one. */
export const headway = (s: GameState, l: Line, loop = !!l.loop) => (l.stops.length > 1 ? Math.round(timing(s, l, loop).lap / l.cars) : 0);
/** The best way between every two stops, worked out again only when a line or the roads change. */
function netOf(s: GameState): Net | null {
  const t = s.transit;
  if (!t?.cars.length) return null;
  const hit = nets.get(s);
  if (hit && hit.rev === t.rev && hit.land === s.owned.length) return hit;
  const stops = Object.values(t.stops), n = stops.length, one: (Way | null)[] = Array(n * n).fill(null), slot = new Map(stops.map((q, i) => [q.id, i]));
  for (const l of t.lines) {
    if (l.stops.length < 2) continue;
    const { at, lap } = timing(s, l, !!l.loop), wait = (lap / l.cars / 2) * RIDE.waiting + RIDE.boarding;
    l.stops.forEach((a, i) => l.stops.forEach((b, j) => {
      if (i === j) return;
      const k = slot.get(a)! * n + slot.get(b)!, ride = l.loop ? ((at[j] - at[i]) * l.loop + lap) % lap : Math.abs(at[j] - at[i]), effort = wait + ride * RIDE.riding;
      if (!one[k] || effort < one[k]!.effort) one[k] = { effort, legs: [{ line: l.id, from: a, to: b }] };
    }));
  }
  // One change is as far as anyone will go.
  const ways = [...one];
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
    const first = one[a * n + c];
    if (first) for (let b = 0; b < n; b++) {
      const then = one[c * n + b], k = a * n + b;
      if (!then || a === b || then.legs[0].line === first.legs[0].line) continue;
      if (!ways[k] || first.effort + then.effort < ways[k]!.effort) ways[k] = { effort: first.effort + then.effort, legs: [...first.legs, ...then.legs] };
    }
  }
  const net = { rev: t.rev, land: s.owned.length, stops, ways, near: new Map() };
  nets.set(s, net);
  return net;
}
function stopsNear(s: GameState, net: Net, p: Point) {
  const key = `${p.x},${p.y}`;
  let hit = net.near.get(key);
  if (hit) return hit;
  hit = net.stops.flatMap((q, i) => { if (dist(q, p) > TRANSIT[q.kind].reach) return []; const blocks = roadDist(s, q, p); return blocks <= TRANSIT[q.kind].reach ? [{ i, blocks }] : []; }).sort((a, b) => a.blocks - b.blocks).slice(0, 6);
  if (net.near.size > 5000) net.near.clear();
  net.near.set(key, hit);
  return hit;
}
const wet = (s: GameState) => (s.weather === 'rain' || s.weather === 'snow' || s.weather === 'storm' ? RIDE.wet : 1);
/** Walking a block, in minutes, for someone of ordinary speed. */
const perBlock = 1 / WALK_SPEED;
export interface Choice { legs: Leg[]; /** What the whole ride costs. */ fare: number; /** The most this person would pay for it. */ worth: number; effort: number }
/** The best ride between two places, and what it is worth to someone. Null if going on foot or by bike is no harder. */
export function rideFor(s: GameState, p: Person, from: Point, to: Point, blocks = roadDist(s, from, to)): Choice | null {
  const m = minuteOf(s.time);
  if (blocks < RIDE.least || m < RIDE.from || m > RIDE.last) return null;
  const net = netOf(s);
  if (!net) return null;
  const a = stopsNear(s, net, from), b = a.length ? stopsNear(s, net, to) : [], n = net.stops.length, step = (perBlock * wet(s)) / mod(s, 'walk');
  let best: Way | null = null, effort = blocks > BIKE_FROM ? (blocks * step * RIDE.cycling) / BIKE_SPEED : blocks * step;
  const alone = effort;
  for (const q of a) for (const r of b) {
    const way = net.ways[q.i * n + r.i];
    if (!way) continue;
    const e = way.effort + (q.blocks + r.blocks) * step;
    if (e < effort) { effort = e; best = way; }
  }
  if (!best) return null;
  const fare = best.legs.reduce((k, q) => k + s.transit!.fares[lineOf(s, q.line)!.kind], 0);
  return { legs: best.legs, fare, effort, worth: worthTo(p, alone - effort) };
}
/** What someone would pay to be saved that much effort. It varies from person to person, and nobody spends much of their wallet on it. */
const worthTo = (p: Person, saved: number) => Math.min(p.wallet * RIDE.share, saved * RIDE.value * (0.7 + ((p.id * 37) % 61) / 100) * (p.kind === 'visitor' ? RIDE.holiday : 1));
/** How far away somewhere feels, in blocks. A good bus makes it feel closer. */
export function farness(s: GameState, p: Person, to: Point): number {
  const blocks = roadDist(s, p.pos, to);
  if (!s.transit?.cars.length) return blocks;
  const q = rideFor(s, p, p.pos, to, blocks);
  return q && q.fare <= q.worth ? Math.min(blocks, q.effort / perBlock + 0.5) : blocks;
}

// ---- riding
/** Goes the rest of the way on foot. */
function walkOn(s: GameState, p: Person) {
  p.trip = makeTrip(s, p.pos, doorById(s, p.target ?? 0), walkSpeed(s) * (0.85 + (p.id % 7) * 0.05));
  if (p.trip.len > BIKE_FROM) p.trip.speed *= BIKE_SPEED;
}
/** Called as someone sets off. Sends them to a stop instead, if a ride is worth the fare to them. */
export function catchRide(s: GameState, p: Person, to: Point) {
  const t = s.transit;
  p.ride = undefined;
  if (!t?.open.length || !p.trip) return;
  const q = rideFor(s, p, p.pos, to);
  if (!q) {
    // A hint about where a stop is missing, but not before the town could do something about it.
    if (p.trip.len > BIKE_FROM + 3 && rand(s) < 0.03 && !(nets.get(s) && stopsNear(s, nets.get(s)!, p.pos).length)) think(s, p, 'It is a long way across town.', 'meh', 'transit', `People would like ${t.open.includes('subway') ? 'better buses and trains' : 'a bus'} for long trips.`);
    return;
  }
  const kind = lineOf(s, q.legs[0].line)!.kind;
  if (q.fare > q.worth) {
    // Only grumble if an ordinary fare would have been fine.
    const usual = q.legs.reduce((n, l) => n + TRANSIT[lineOf(s, l.line)!.kind].fare, 0);
    if (q.fare <= usual || usual > q.worth) return;
    t.dear[kind]++;
    p.happiness = clamp(p.happiness - 2, 0, 100);
    if (rand(s) < 0.4) think(s, p, `$${t.fares[kind]} for the ${kind === 'bus' ? 'bus' : 'subway'}? I'd rather walk.`, 'bad', `fare-${kind}`, `The ${kind === 'bus' ? 'bus' : 'subway'} costs too much.`);
    return;
  }
  const from = t.stops[q.legs[0].from];
  p.ride = { legs: q.legs, since: s.time };
  p.trip = makeTrip(s, p.pos, { x: from.x, y: from.y }, p.trip.len > BIKE_FROM ? p.trip.speed / BIKE_SPEED : p.trip.speed);
}
/** Moves someone who is on their way to a stop. Once there, or on board, the line is in charge. */
export function updateRider(s: GameState, p: Person) {
  if (p.trip) { if (advance(p)) p.ride!.since = s.time; return; }
  // Too late: the last one has gone, and that is nobody's fault.
  if (p.ride!.car === undefined && !inService(s.time)) { p.ride = undefined; walkOn(s, p); return; }
  if (p.ride!.car !== undefined || s.time - p.ride!.since <= RIDE.patience) return;
  const l = lineOf(s, p.ride!.legs[0].line);
  if (l && !p.ride!.missed) l.today.left++;
  p.happiness = clamp(p.happiness - 4, 0, 100);
  think(s, p, `Gave up waiting for the ${l?.kind === 'subway' ? 'train' : 'bus'}.`, 'bad', `wait-${l?.id}`, `${l?.name ?? 'The bus'} keeps people waiting.`);
  p.ride = undefined; walkOn(s, p);
}
/** Runs every bus and train for a minute. */
export function updateTransit(s: GameState, emit: Emit) {
  const t = s.transit;
  if (!t?.cars.length) return;
  const waiting = new Map<number, Person[]>(), aboard = new Map<number, Person[]>(), put = (m: Map<number, Person[]>, k: number, p: Person) => { const a = m.get(k); if (a) a.push(p); else m.set(k, [p]); };
  for (const p of index(s).people) if (p.ride && !p.trip && s.people[p.id]) { if (p.ride.car !== undefined) put(aboard, p.ride.car, p); else put(waiting, p.ride.legs[0].from, p); }
  const on = inService(s.time);
  for (const q of t.cars) {
    const l = lineOf(s, q.line)!, cfg = TRANSIT[l.kind], riders = aboard.get(q.id) ?? [];
    if (q.trip) {
      if (l.kind === 'bus') q.pace = paceFor(s, q);
      const there = advance(q);
      for (const p of riders) p.pos = { ...q.pos };
      if (!there) continue;
      q.until = s.time + cfg.dwell;
      for (const p of riders) {
        // Last stop of the night: everybody off.
        if (p.ride!.legs[0].to !== q.to && on) continue;
        p.pos = { x: t.stops[q.to].x, y: t.stops[q.to].y };
        const changing = on && p.ride!.legs.length > 1;
        p.ride = changing ? { legs: p.ride!.legs.slice(1), since: s.time } : undefined;
        if (!changing) walkOn(s, p);
      }
      continue;
    }
    if (!on || s.time < q.until) continue;
    const i = l.stops.indexOf(q.to);
    if (l.loop) q.dir = l.loop; else if (!l.stops[i + q.dir]) q.dir = -q.dir as 1 | -1;
    const next = l.stops[(i + q.dir + l.stops.length) % l.stops.length], gap = headway(s, l) * 0.6;
    // Hang back from the one in front, or they would end up going round in a bunch.
    if (t.cars.some((o) => o !== q && o.line === l.id && o.trip && o.to === next && o.dir === q.dir && o.trip.d / o.trip.speed < gap)) continue;
    const here = t.stops[q.to], fare = t.fares[l.kind];
    let room = cfg.seats - riders.length, took = 0;
    for (const p of (waiting.get(here.id) ?? []).sort((a, b) => a.ride!.since - b.ride!.since)) {
      const leg = p.ride?.legs[0];
      if (!leg || p.ride!.car !== undefined || leg.line !== l.id || (!l.loop && Math.sign(l.stops.indexOf(leg.to) - i) !== q.dir) || fare > p.wallet) continue;
      if (room < 1) { if (!p.ride!.missed) { p.ride!.missed = true; l.today.left++; } continue; }
      room--; took++;
      p.ride!.car = q.id; p.wallet -= fare;
      if (fare < cfg.fare) p.happiness = clamp(p.happiness + 0.5, 0, 100);
    }
    if (took) {
      l.today.rides += took; here.today += took;
      if (fare) { earn(s, fare * took); l.today.in += fare * took; s.stats.sales += fare * took; emit({ type: 'cash', at: here, amount: fare * took }); }
    }
    q.to = next; q.pace = undefined;
    q.trip = legTrip(s, l.kind, here, t.stops[q.to]);
  }
}
/** Midnight: pays for the day's running, and starts new ledgers. */
export function closeTransitDay(s: GameState) {
  const t = s.transit;
  if (!t) return;
  for (const l of t.lines) { const cost = lineCost(l); if (cost) earn(s, -cost); l.last = { ...l.today, out: cost }; l.today = fresh(); }
  for (const q of Object.values(t.stops)) { q.last = q.today; q.today = 0; }
  t.dearLast = t.dear; t.dear = { bus: 0, subway: 0 };
}

// ---- for the interface
/** How many trips a day start or end within a couple of blocks of each corner: what a stop there would have to draw on. */
export function footfall(s: GameState): Map<string, number> {
  const ix = index(s), out = new Map<string, number>();
  for (const x of ix.structures) {
    const n = Math.max(x.last.visits, x.today.visits) * 2 + 2 * ((ix.homes.get(x.id)?.length ?? 0) + (ix.staff.get(x.id)?.length ?? 0));
    if (n) for (let c = x.c - 1; c <= x.c + 2; c++) for (let r = x.r; r <= x.r + 2; r++) { const k = `${c},${r}`; if (dist({ x: c, y: r }, { x: x.c + 0.5, y: x.r + 1 }) <= 2) out.set(k, (out.get(k) ?? 0) + n); }
  }
  return out;
}
/** Who is waiting at each stop, and how many are on each bus or train. */
export function crowds(s: GameState) {
  const waiting = new Map<number, number>(), aboard = new Map<number, number>();
  for (const p of index(s).people) if (p.ride && !p.trip) { const [m, k] = p.ride.car !== undefined ? [aboard, p.ride.car] : [waiting, p.ride.legs[0].from]; m.set(k, (m.get(k) ?? 0) + 1); }
  return { waiting, aboard };
}
/** How a line is getting on, and what would help. */
export function lineStatus(s: GameState, l: Line): { tone: 'good' | 'idle' | 'warn'; text: string } {
  const w = word[l.kind], every = headway(s, l), left = Math.max(l.today.left, l.last.left), rides = Math.max(l.today.rides, l.last.rides);
  if (l.stops.length < 2) return { tone: 'idle', text: `Needs ${l.stops.length ? 'a second stop' : 'two stops'} before it can run.` };
  if (left > 3 && left > rides * 0.1) return { tone: 'warn', text: `${left} people gave up or couldn't get on. Another ${w.car} would help.` };
  if (!inService(s.time)) return { tone: 'idle', text: `Parked for the night. The first ${w.car} leaves at 5:00.` };
  return { tone: 'good', text: `A ${w.car} about every ${every} minutes.${every > RIDE.patience ? ' That is longer than most people will wait.' : ''}` };
}
