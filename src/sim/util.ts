import { COLS, DAY, DAYS_PER_MONTH, LEVEL_AURA, LEVEL_RENT, LEVEL_SIZE, MAX_LEVEL, ROWS, WORLD, MIDSUMMER, SUN } from './config';
import { CARD, growsIn, ISLANDS, MOD_NAMES, ROAD_NAMES, STRUCTURES, type District, type Island, type StructureDef } from './data';
import type { GameState, Good, ModKey, Mood, Person, Point, Season, Structure, Tag, Trip } from './types';
import { viewAt } from './wild';

// ---- randomness: seeded, and stored in the state so saves replay identically
export interface Dice { rng: number }
export function rand(s: Dice): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: Dice, lo: number, hi: number) => lo + Math.floor(rand(s) * (hi - lo + 1));
export const pick = <T>(s: Dice, a: readonly T[]): T => a[Math.floor(rand(s) * a.length)];
export function sample<T>(s: Dice, a: readonly T[], n: number): T[] {
  const pool = [...a], out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
  return out;
}
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---- calendar
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayOf = (t: number) => Math.floor(t / DAY);
export const minuteOf = (t: number) => t % DAY;
/** The game starts in March, so the first year opens with spring. */
const monthIndex = (t: number) => (Math.floor(dayOf(t) / DAYS_PER_MONTH) + 2) % 12;
export function seasonOf(t: number): Season {
  return (['winter', 'spring', 'summer', 'autumn'] as const)[Math.floor(((monthIndex(t) + 1) % 12) / 3)];
}
export function calendar(t: number) {
  const m = minuteOf(t);
  return {
    day: (dayOf(t) % DAYS_PER_MONTH) + 1, month: MONTHS[monthIndex(t)],
    year: Math.floor((Math.floor(dayOf(t) / DAYS_PER_MONTH) + 2) / 12) + 1,
    hour: Math.floor(m / 60), minute: m % 60, season: seasonOf(t),
  };
}
const YEAR = DAYS_PER_MONTH * 12;
/** Minutes at which the sun comes up and goes down that day. */
export function sunOf(t: number) {
  const tilt = Math.cos(((dayOf(t) - MIDSUMMER) / YEAR) * Math.PI * 2);
  return { rise: Math.round(SUN.rise - SUN.riseShift * tilt), set: Math.round(SUN.set + SUN.setShift * tilt) };
}
export const clockText = (m: number) => `${Math.floor(m / 60)}:${String(Math.floor(m) % 60).padStart(2, '0')}`;
/** The rainbow over town right now, if there is one. */
export const rainbowNow = (s: GameState) => (s.rainbow && s.weather === 'clear' && s.time >= s.rainbow.from && s.time < s.rainbow.until && isDaytime(s.time) ? s.rainbow : null);
export const isDaytime = (t: number) => { const sun = sunOf(t), m = minuteOf(t); return m >= sun.rise && m < sun.set; };

// ---- geometry: blocks are 1x1, roads run along whole-number coordinates
export const cell = (c: number, r: number) => (r - WORLD.r0) * WORLD.cols + c - WORLD.c0;
export const cellPos = (i: number) => ({ c: (i % WORLD.cols) + WORLD.c0, r: Math.floor(i / WORLD.cols) + WORLD.r0 });
const inFrame = (c: number, r: number) => c >= WORLD.c0 && r >= WORLD.r0 && c < WORLD.c0 + WORLD.cols && r < WORLD.r0 + WORLD.rows;
/** The land a town is on. */
export const islandOf = (s: GameState): Island => ISLANDS[s.island ?? 'home'];
/** The season a town is having. It is always summer in the tropics, whatever the calendar says. */
export const seasonAt = (s: GameState, t = s.time): Season => {
  const { climate } = islandOf(s);
  if (climate === 'tropical' || climate === 'desert') return 'summer';
  // Up north winter takes half the year, from November to April, and the others share the rest.
  if (climate === 'northern') { const m = monthIndex(t); return m < 4 || m > 9 ? 'winter' : m === 4 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
  return seasonOf(t);
};
/** Crops a building could grow on this island, whether or not the town knows them yet. */
export const cropsFor = (s: GameState, d: StructureDef) => d.crops?.filter((g) => growsIn(g, islandOf(s).climate)) ?? [];
/** Whether an island has the climate for a building. Blueprints are shared, so a town can know one that it has no use for. */
export const worksHere = (s: GameState, d: StructureDef) => !d.climate || d.climate === islandOf(s).climate;
/** What there is to dig up in this town. */
export const digsFor = (s: GameState, d: StructureDef) => d.digs?.filter((q) => !q.climate || q.climate === islandOf(s).climate) ?? [];
/** What a place sends its boats or its miners out for. */
export const huntOf = (x: Structure) => { const d = defOf(x); return d.boats ?? d.digs?.find((q) => q.good === x.dig) ?? d.digs?.[0]; };
/** Whether a block of the frame is land on this island, rather than sea. */
export const isLand = (q: Island, c: number, r: number) => c >= q.c0 && r >= q.r0 && c < q.c0 + q.cols && r < q.r0 + q.rows && (!q.shape || q.shape[r - q.r0][c - q.c0] === '#');
/** How many blocks an island has. */
export const landSize = (q: Island) => (q.shape ? q.shape.reduce((n, l) => n + [...l].filter((k) => k === '#').length, 0) : q.cols * q.rows);
/** Whether a block is on the island, rather than out at sea. */
export const inMap = (s: GameState, c: number, r: number) => isLand(islandOf(s), c, r);
/** Every stretch of land as a rectangle, as few as it takes, in one district or on the whole island. The far ends are not included. */
export function landRects(s: GameState, d?: District): { c0: number; c1: number; r0: number; r1: number }[] {
  const q = d ? districtLand(s, d) : (({ c0, r0, cols, rows }) => ({ c0, c1: c0 + cols, r0, r1: r0 + rows }))(islandOf(s)), out: { c0: number; c1: number; r0: number; r1: number }[] = [], has = (c: number, r: number) => inMap(s, c, r) && (!d || districtAt(s, c, r) === d);
  for (let r = q.r0; r < q.r1; r++) for (let c = q.c0; c < q.c1; c++) {
    if (!has(c, r)) continue;
    const from = c; while (c < q.c1 && has(c, r)) c++;
    const over = out.find((k) => k.c0 === from && k.c1 === c && k.r1 === r);
    if (over) over.r1++; else out.push({ c0: from, c1: c, r0: r, r1: r + 1 });
  }
  return out;
}
/** Whether a block has sea on any side. */
export const byWater = (s: GameState, c: number, r: number) => inMap(s, c, r) && (!inMap(s, c + 1, r) || !inMap(s, c - 1, r) || !inMap(s, c, r + 1) || !inMap(s, c, r - 1));
const OUTWARD = [{ c: 0, r: 1 }, { c: -1, r: 0 }, { c: 1, r: 0 }, { c: 0, r: -1 }];
/**
 * Which way the open sea is from a block on the coast, as a step of one block, or null if there is none. A corner looks south first, then west.
 * A pier and its ship need room, so the land next door can't stick out on either side.
 */
export function seaward(s: GameState, c: number, r: number): { c: number; r: number } | null {
  if (!inMap(s, c, r)) return null;
  return OUTWARD.find((w) => [1, 2, 3].every((n) => [-1, 0, 1].every((k) => !inMap(s, c + w.c * n + w.r * k, r + w.r * n + w.c * k)))) ?? null;
}
export const onCoast = (s: GameState, c: number, r: number) => !!seaward(s, c, r);
const PLOT = { cols: COLS, rows: ROWS }, plotOf = (s: GameState) => islandOf(s).plot ?? PLOT;
/** Whether people come ashore on the south coast, rather than the west. */
export const landsSouth = (s: GameState) => { const q = islandOf(s); return q.gate.y === q.r0 + q.rows; };
export const districtAt = (s: GameState, c: number, r: number) => (inMap(s, c, r) ? islandOf(s).districts.find((d) => (d.area ? c >= d.area.c0 && c < d.area.c1 && r >= d.area.r0 && r < d.area.r1 : d.dc === Math.floor(c / plotOf(s).cols) && d.dr === Math.floor(r / plotOf(s).rows))) : undefined);
/** The rectangle a district's land fits in. The far ends are not included, and some of it can be sea: see `landRects`. */
export function districtLand(s: GameState, d: District) {
  const q = islandOf(s), { cols, rows } = plotOf(s), { c0, c1, r0, r1 } = d.area ?? { c0: Math.max(q.c0, d.dc * cols), r0: Math.max(q.r0, d.dr * rows), c1: Math.min(q.c0 + q.cols, (d.dc + 1) * cols), r1: Math.min(q.r0 + q.rows, (d.dr + 1) * rows) };
  return { c0, c1, r0, r1, cols: c1 - c0, rows: r1 - r0, x: (c0 + c1) / 2, y: (r0 + r1) / 2 };
}
/** The district a town starts in. */
export const oldTown = (s: GameState) => districtLand(s, islandOf(s).districts.find((d) => !d.needs.length)!);
/** Whether the town has the rights to a block, developed or not. */
export const isOpen = (s: GameState, c: number, r: number) => s.districts.includes(districtAt(s, c, r)?.id ?? '');
/** Whether a block has been cleared and has roads around it. */
export const isDeveloped = (s: GameState, c: number, r: number) => inFrame(c, r) && s.owned[cell(c, r)];
/** The rectangle that holds every developed block. */
export function townBounds(s: GameState) {
  const b = { c0: Infinity, c1: -Infinity, r0: Infinity, r1: -Infinity };
  s.owned.forEach((own, i) => {
    if (!own) return;
    const { c, r } = cellPos(i);
    b.c0 = Math.min(b.c0, c); b.c1 = Math.max(b.c1, c + 1); b.r0 = Math.min(b.r0, r); b.r1 = Math.max(b.r1, r + 1);
  });
  return b;
}

// ---- roads: a stretch of road is there once a block beside it is developed
/** The stretch of street y between avenues x and x + 1. */
export const hasStreet = (s: GameState, x: number, y: number) => isDeveloped(s, x, y) || isDeveloped(s, x, y - 1);
/** The stretch of avenue x between streets y and y + 1. */
export const hasAvenue = (s: GameState, x: number, y: number) => isDeveloped(s, x, y) || isDeveloped(s, x - 1, y);
/** Whether any road reaches an intersection. */
export const roadOpen = (s: GameState, x: number, y: number) => hasStreet(s, x, y) || hasStreet(s, x - 1, y);
/** Whether there is road the whole way along a straight line. */
function straight(s: GameState, a: Point, b: Point) {
  if (a.y === b.y && Number.isInteger(a.y)) {
    for (let x = Math.floor(Math.min(a.x, b.x)); x < Math.max(a.x, b.x); x++) if (!hasStreet(s, x, a.y)) return false;
    return true;
  }
  if (a.x === b.x && Number.isInteger(a.x)) {
    for (let y = Math.floor(Math.min(a.y, b.y)); y < Math.max(a.y, b.y); y++) if (!hasAvenue(s, a.x, y)) return false;
    return true;
  }
  return false;
}
/** The intersections at either end of the stretch of road a point is on. */
function cornersOf(s: GameState, p: Point): Point[] {
  const { x, y } = p, x0 = Math.floor(x), y0 = Math.floor(y);
  if (x === x0 && y === y0) return roadOpen(s, x, y) ? [{ x, y }] : [];
  if (y === y0) return hasStreet(s, x0, y) ? [{ x: x0, y }, { x: x0 + 1, y }] : [];
  if (x === x0) return hasAvenue(s, x, y0) ? [{ x, y: y0 }, { x, y: y0 + 1 }] : [];
  return [];
}
const WIDE = WORLD.cols + 1, WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const crossing = (p: Point) => (p.y - WORLD.r0) * WIDE + p.x - WORLD.c0;
const crossingAt = (i: number): Point => ({ x: (i % WIDE) + WORLD.c0, y: Math.floor(i / WIDE) + WORLD.r0 });
/** Whether road leaves an intersection in one of the four directions. */
const leads = (s: GameState, p: Point, way: number) => (way === 0 ? hasStreet(s, p.x, p.y) : way === 1 ? hasAvenue(s, p.x, p.y) : way === 2 ? hasStreet(s, p.x - 1, p.y) : hasAvenue(s, p.x, p.y - 1));
/** Steps from one intersection to every other, going outwards. Those no road reaches are -1. */
function stepsFrom(s: GameState, from: Point) {
  const steps = new Int16Array(WIDE * (WORLD.rows + 1)).fill(-1), order = [crossing(from)];
  steps[order[0]] = 0;
  for (let i = 0; i < order.length; i++) {
    const p = crossingAt(order[i]);
    for (let w = 0; w < 4; w++) {
      if (!leads(s, p, w)) continue;
      const n = crossing({ x: p.x + WAYS[w][0], y: p.y + WAYS[w][1] });
      if (steps[n] < 0) { steps[n] = steps[order[i]] + 1; order.push(n); }
    }
  }
  return { steps, order };
}
/** Kept until the town develops more land, because that is all that changes its roads. */
const walks = new WeakMap<GameState, { rev: number; land: number; from: Map<number, Int16Array> }>();
/** How many blocks apart two places are by road. In a straight line if no road joins them. */
export function roadDist(s: GameState, a: Point, b: Point): number {
  if (straight(s, a, b)) return dist(a, b);
  let known = walks.get(s);
  if (!known || known.rev !== s.rev) {
    const land = s.owned.reduce((n, o) => n + +o, 0);
    if (known?.land === land) known.rev = s.rev; else walks.set(s, (known = { rev: s.rev, land, from: new Map() }));
  }
  let best = Infinity;
  const ends = cornersOf(s, b);
  for (const p of cornersOf(s, a)) {
    let steps = known.from.get(crossing(p));
    if (!steps) known.from.set(crossing(p), (steps = stepsFrom(s, p).steps));
    for (const q of ends) { const n = steps[crossing(q)]; if (n >= 0) best = Math.min(best, dist(a, p) + n + dist(q, b)); }
  }
  return best < Infinity ? best : dist(a, b);
}
/** The shortest way round by road, with as few turns as possible. Null if no road joins the two. */
function findRoute(s: GameState, a: Point, b: Point): Point[] | null {
  const ends = cornersOf(s, b);
  let best: { len: number; end: Point; steps: Int16Array; order: number[]; from: Point } | null = null;
  for (const from of cornersOf(s, a)) {
    const { steps, order } = stepsFrom(s, from);
    for (const end of ends) {
      const n = steps[crossing(end)], len = dist(a, from) + n + dist(end, b);
      if (n >= 0 && (!best || len < best.len)) best = { len, end, steps, order, from };
    }
  }
  if (!best) return null;
  // Fewest turns to reach each intersection, for each direction of arrival, along shortest ways only.
  const { steps, order, from, end } = best, turns = new Float64Array(steps.length * 4).fill(Infinity), first = WAYS.findIndex(([x, y]) => x === Math.sign(from.x - a.x) && y === Math.sign(from.y - a.y));
  for (let w = 0; w < 4; w++) if (first < 0 || w === first) turns[order[0] * 4 + w] = 0;
  for (const i of order) {
    const p = crossingAt(i);
    for (let w = 0; w < 4; w++) {
      if (!leads(s, p, w)) continue;
      const n = crossing({ x: p.x + WAYS[w][0], y: p.y + WAYS[w][1] });
      if (steps[n] !== steps[i] + 1) continue;
      for (let v = 0; v < 4; v++) turns[n * 4 + w] = Math.min(turns[n * 4 + w], turns[i * 4 + v] + (v === w ? 0 : 1));
    }
  }
  const back: Point[] = [b, end], last = WAYS.findIndex(([x, y]) => x === Math.sign(b.x - end.x) && y === Math.sign(b.y - end.y));
  for (let p = end, way = last; steps[crossing(p)] > 0;) {
    const i = crossing(p), cost = (w: number) => turns[i * 4 + w] + (way < 0 || w === way ? 0 : 1);
    way = [0, 1, 2, 3].reduce((m, w) => (cost(w) < cost(m) ? w : m));
    p = { x: p.x - WAYS[way][0], y: p.y - WAYS[way][1] };
    back.push(p);
  }
  return [a, ...back.reverse()];
}
export const doorOf = (s: { c: number; r: number }): Point => ({ x: s.c + 0.5, y: s.r + 1 });
export const doorById = (s: GameState, id: number): Point => (id === 0 || !s.structures[id] ? { ...islandOf(s).gate } : doorOf(s.structures[id]));
export const dist = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---- street names: streets run west to east, avenues north to south
/** The road through the gate is always Main Street. */
export const nameRoads = (s: GameState) => sample(s, ROAD_NAMES, WORLD.rows + WORLD.cols + 2);
export const streetName = (s: GameState, y: number) => (y === islandOf(s).gate.y ? 'Main Street' : `${s.streets[y - WORLD.r0]} Street`);
export const avenueName = (s: GameState, x: number) => `${s.streets[WORLD.rows + 1 + x - WORLD.c0]} Avenue`;
/** Whichever road a point is on. */
export const roadAt = (s: GameState, p: Point) => (Math.abs(p.y - Math.round(p.y)) < 0.001 ? streetName(s, Math.round(p.y)) : avenueName(s, Math.round(p.x)));
export const addressOf = (s: GameState, x: { c: number; r: number }) => `${(x.c - islandOf(s).c0 + 1) * 2} ${streetName(s, x.r + 1)}`;

/** Keeps only the ends and the turns. */
const corners = (pts: Point[]) => pts.filter((p, i) => !i || dist(p, pts[i - 1]) > 0).filter((p, i, all) => !i || i === all.length - 1 || !((all[i - 1].x === p.x && p.x === all[i + 1].x) || (all[i - 1].y === p.y && p.y === all[i + 1].y)));
const measure = (pts: Point[], speed: number): Trip => ({ pts, len: pts.reduce((n, p, i) => n + (i ? dist(pts[i - 1], p) : 0), 0), d: 0, speed });
/** The same way every time, for a bus. */
export const roadTrip = (s: GameState, a: Point, b: Point, speed: number): Trip => measure(straight(s, a, b) ? [{ x: a.x, y: a.y }, { x: b.x, y: b.y }] : corners((findRoute(s, a, b) ?? [a, { x: b.x, y: a.y }, b]).map(({ x, y }) => ({ x, y }))), speed);
/** Walk along the road, turn at one intersection, walk along the next road. Where the town's shape rules that out, go round. */
export function makeTrip(s: GameState, a: Point, b: Point, speed: number): Trip {
  let pts = [a, b];
  if (!straight(s, a, b)) {
    const lo = Math.ceil(Math.min(a.x, b.x)), hi = Math.floor(Math.max(a.x, b.x)), open: Point[][] = [];
    for (let x = Math.min(lo, hi); x <= Math.max(lo, hi); x++) {
      const p = { x, y: a.y }, q = { x, y: b.y };
      if (straight(s, a, p) && straight(s, p, q) && straight(s, q, b)) open.push([a, p, q, b]);
    }
    // The last resort is for people an older save left where there is no longer a road.
    pts = open.length ? pick(s, open) : findRoute(s, a, b) ?? [a, { x: b.x, y: a.y }, b];
    pts = corners(pts);
  }
  return measure(pts, speed);
}
export function along(trip: Trip, d: number): Point {
  for (let i = 1; i < trip.pts.length; i++) {
    const a = trip.pts[i - 1], b = trip.pts[i], l = dist(a, b);
    if (d <= l && l > 0) return { x: a.x + ((b.x - a.x) * d) / l, y: a.y + ((b.y - a.y) * d) / l };
    d -= l;
  }
  return trip.pts[trip.pts.length - 1];
}
/** Moves something along its trip. Returns true on arrival. */
export function advance(m: { trip: Trip | null; pos: Point; pace?: number }): boolean {
  const t = m.trip;
  if (!t) return true;
  t.d += t.speed * (m.pace ?? 1);
  if (t.d >= t.len) { m.pos = { ...t.pts[t.pts.length - 1] }; m.trip = null; return true; }
  m.pos = along(t, t.d);
  return false;
}

// ---- lookups, rebuilt once per tick and after each command
/** The half that is about buildings. It is only rebuilt when `rev` changes, which has to happen whenever one is added, removed or turned into another. */
interface Places {
  rev: number; structures: Structure[]; grid: Map<number, Structure>; venues: Structure[]; depots: Structure[]; port: Structure | undefined;
  /** Every building of each kind. */
  kinds: Map<string, Structure[]>;
}
export interface Index extends Omit<Places, 'rev'> {
  time: number; rev: number; people: Person[];
  /** Everyone employed at a structure. */
  staff: Map<number, Person[]>;
  /** Those of them who are there working right now. */
  onDuty: Map<number, Person[]>;
  guests: Map<number, number>;
  /** Hotel rooms taken or on hold. */
  booked: Map<number, number>;
  homes: Map<number, Person[]>;
  /** Filled in as needed by appealAt. */
  appeal: Map<number, number>;
}
const cache = new WeakMap<GameState, Index>(), places = new WeakMap<GameState, Places>(), crowd = new WeakMap<GameState, { rev: number; all: Person[] }>(), NONE: Structure[] = [];
/** Everyone in town at this moment. The index only learns of someone the minute after. Listing them is slow, so the list is kept until `rev` changes. */
export function everyone(s: GameState): Person[] {
  const hit = crowd.get(s);
  if (hit && hit.rev === s.rev) return hit.all;
  const all = Object.values(s.people); crowd.set(s, { rev: s.rev, all });
  return all;
}
/** The only ways into and out of `people`. The list is copied, never changed, because somebody may be going through it. */
export function enrol(s: GameState, p: Person) { const a = everyone(s); s.people[p.id] = p; if (!a.length || p.id > a[a.length - 1].id) crowd.set(s, { rev: s.rev, all: [...a, p] }); else crowd.delete(s); }
export function strike(s: GameState, p: Person) { const a = everyone(s); delete s.people[p.id]; crowd.set(s, { rev: s.rev, all: a.filter((q) => q.id !== p.id) }); }
function placesOf(s: GameState): Places {
  const hit = places.get(s);
  if (hit && hit.rev === s.rev) return hit;
  const q: Places = { rev: s.rev, structures: Object.values(s.structures), grid: new Map(), venues: [], depots: [], port: undefined, kinds: new Map() };
  for (const x of q.structures) {
    q.grid.set(cell(x.c, x.r), x);
    if (defOf(x).venue) q.venues.push(x); if (isDepot(x)) q.depots.push(x); if (isPort(x)) q.port ??= x;
    const a = q.kinds.get(x.def); if (a) a.push(x); else q.kinds.set(x.def, [x]);
  }
  places.set(s, q);
  return q;
}
/** Every building of one kind, in no time at all. */
export const allOf = (s: GameState, def: string) => index(s).kinds.get(def) ?? NONE;
export function index(s: GameState): Index {
  const hit = cache.get(s);
  if (hit && hit.time === s.time && hit.rev === s.rev) return hit;
  const { structures, grid, venues, depots, port, kinds } = placesOf(s);
  const ix: Index = {
    time: s.time, rev: s.rev, structures, grid, venues, depots, port, kinds, people: everyone(s),
    staff: new Map(), onDuty: new Map(), guests: new Map(), booked: new Map(), homes: new Map(), appeal: new Map(),
  };
  const push = (m: Map<number, Person[]>, k: number, p: Person) => { const a = m.get(k); if (a) a.push(p); else m.set(k, [p]); };
  for (const p of ix.people) {
    if (p.job) push(ix.staff, p.job, p);
    if (p.home) push(ix.homes, p.home, p);
    if (p.room) ix.booked.set(p.room, (ix.booked.get(p.room) ?? 0) + 1);
    if (p.doing === 'work' && p.at) push(ix.onDuty, p.at, p);
    if (p.doing === 'visit' && p.at) ix.guests.set(p.at, (ix.guests.get(p.at) ?? 0) + 1);
  }
  cache.set(s, ix);
  return ix;
}

// ---- structures
export function nameFor(s: GameState, def: string) {
  const n = Object.values(s.structures).filter((x) => x.def === def).length;
  return n ? `${STRUCTURES[def].name} ${n + 1}` : STRUCTURES[def].name;
}
/** What a new farm starts with: a crop nobody grows yet, or failing that, one that the fewest farms do. */
function firstCrop(s: GameState, d: StructureDef) {
  const farms = Object.values(s.structures), grown = (g: Good) => farms.filter((x) => x.farm?.crop === g).length;
  return cropsFor(s, d).filter((g) => s.crops.includes(g)).sort((a, b) => grown(a) - grown(b))[0];
}
/** Puts a new structure on a block, still to be built. */
export function place(s: GameState, id: string, c: number, r: number): Structure {
  const d = STRUCTURES[id], crop = firstCrop(s, d);
  const x: Structure = {
    id: s.nextId++, def: id, c, r, name: nameFor(s, id), level: 1, buildLeft: d.build, buildTotal: d.build,
    slots: d.jobs, price: 1, stock: {}, progress: 0, trash: 0, fire: 0, repairLeft: 0, lumberDue: 0, upgrading: false,
    today: { in: 0, out: 0, goods: 0, visits: 0 }, last: { in: 0, out: 0, goods: 0, visits: 0 }, total: 0,
    ...(crop ? { farm: { crop, phase: 'till' as const, progress: 0, harvests: 0, compost: false } } : {}),
    ...(d.campaigns ? { campaign: 'flyers' } : {}),
    // Whatever can't be found anywhere else, if there is any.
    ...(d.digs ? { dig: (digsFor(s, d).find((q) => q.climate) ?? d.digs[0]).good } : {}),
  };
  s.structures[x.id] = x;
  s.rev++;
  return x;
}
/** Ends someone's ride. Anyone on board gets off at the nearest stop, because a train may be under a building. */
export function stepOff(s: GameState, p: Person) {
  const r = p.ride, t = s.transit;
  p.ride = undefined;
  if (r?.car === undefined || !t) return;
  const at = Object.values(t.stops).filter((q) => roadOpen(s, q.x, q.y)).reduce<Point | null>((a, b) => (!a || dist(b, p.pos) < dist(a, p.pos) ? b : a), null);
  p.pos = at ? { x: at.x, y: at.y } : { ...islandOf(s).gate };
}
/** Sends someone back to deciding what to do, from where they stand. */
export function interrupt(s: GameState, p: Person) {
  if (p.doing === 'drive') return;
  stepOff(s, p);
  p.trip = null; p.at = null; p.target = null; p.doing = 'idle'; p.until = s.time + 1;
}
export const defOf = (x: Structure): StructureDef => STRUCTURES[x.def];
export const isBuilt = (x: Structure) => x.buildLeft <= 0;
/** Businesses shut while a crew upgrades them. People stay in their homes. */
export const isShut = (x: Structure) => !!x.begun && !!x.workLeft && !defOf(x).beds;
export const isUsable = (x: Structure) => x.buildLeft <= 0 && x.repairLeft <= 0 && x.fire === 0 && !x.ruined && !isShut(x);
const scale = (x: Structure) => LEVEL_SIZE[x.level - 1];
/** Open-air places close for the winter, until they are given a roof. */
export const offSeason = (s: GameState, x: Structure, t = s.time) => { const d = defOf(x); return (!!d.outdoor || !!d.snowy) && !isTop(x) && (seasonAt(s, t) === 'winter') === !!d.outdoor; };
/** Days until a place that is out of season opens again. */
export function daysShut(s: GameState, x: Structure) { let n = 0; while (offSeason(s, x, s.time + n * DAY)) n++; return n; }
export const topLevel = (x: Structure) => defOf(x).levels ?? MAX_LEVEL;
/** Whether it has gained its specialty. Big housing can still grow after that. */
export const isTop = (x: Structure) => x.level >= MAX_LEVEL;
/** Levels past the specialty only add beds, not rent or looks. */
const rank = (x: Structure) => Math.min(x.level, MAX_LEVEL) - 1;
export const rentOf = (x: Structure) => Math.round((defOf(x).rent ?? 0) * x.price * (1 + LEVEL_RENT * rank(x)));
/** How a structure affects its neighbours' looks. */
export const auraOf = (x: Structure) => (x.ruined ? Math.min(0, defOf(x).aura) : x.def === 'dump' && isTop(x) ? 0 : defOf(x).aura + (defOf(x).beds ? rank(x) * LEVEL_AURA : rank(x) * (defOf(x).auraUp ?? 0)));
/** Depots have a driver for every truck on both shifts. */
export const maxJobs = (x: Structure) => (isDepot(x) ? trucksOf(x) * 2 : defOf(x).jobs ? defOf(x).jobs + x.level - 1 : 0);
export const bedsAt = (x: Structure, level: number) => Math.floor((defOf(x).beds ?? 0) * LEVEL_SIZE[level - 1]);
export const bedsOf = (x: Structure) => bedsAt(x, x.level);
export const storageOf = (x: Structure) => Math.floor((defOf(x).storage ?? 0) * scale(x));
export const yieldScale = scale;
/** Warehouses and anything else that stores goods and runs trucks. */
/** Where ships from other islands come in. */
export const isPort = (x: Structure) => !!defOf(x).port;
export const isDepot = (x: Structure) => !!defOf(x).trucks && !!defOf(x).storage;
export const trucksOf = (x: Structure) => { const n = defOf(x).trucks ?? 0; return isDepot(x) ? n + (x.level - 1) * Math.ceil(n / 3) : n; };
export function seatsOf(s: GameState, x: Structure) {
  const v = defOf(x).venue;
  if (!v) return 0;
  const full = v.seats * scale(x);
  if (v.free || !defOf(x).jobs) return Math.floor(full);
  const duty = index(s).onDuty.get(x.id)?.length ?? 0;
  return Math.ceil(full * Math.min(1, 0.5 + duty / Math.max(1, defOf(x).jobs)));
}
export const stockTotal = (x: Structure) => Object.values(x.stock).reduce((a, b) => a + b, 0);
export function neighbours(s: GameState, c: number, r: number): Structure[] {
  const out: Structure[] = [], g = index(s).grid;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((!dr && !dc) || !inFrame(c + dc, r + dr)) continue;
    const n = g.get(cell(c + dc, r + dr));
    if (n) out.push(n);
  }
  return out;
}
/** How pleasant a block is, from what surrounds it. */
export function appealAt(s: GameState, c: number, r: number): number {
  const known = index(s).appeal.get(cell(c, r));
  if (known !== undefined) return known;
  let a = viewAt(s, c, r);
  for (const n of neighbours(s, c, r)) if (isBuilt(n)) a += auraOf(n) - (n.trash > 60 ? 2 : 0);
  const own = index(s).grid.get(cell(c, r));
  if (own && own.trash > 60) a -= 3;
  a = clamp(a, -15, 15);
  index(s).appeal.set(cell(c, r), a);
  return a;
}

// ---- modifiers from cards
export function mod(s: GameState, key: ModKey): number {
  // Asked for all day long, and the same until another card is played. Islands share one list of perks.
  if (sums.perks !== s.perks || sums.n !== s.perks.length) sums = { perks: s.perks, n: s.perks.length, by: new Map() };
  let v = sums.by.get(key);
  if (v === undefined) sums.by.set(key, (v = total(s.perks, key)));
  return v;
}
let sums: { perks: string[] | null; n: number; by: Map<ModKey, number> } = { perks: null, n: 0, by: new Map() };
/**
 * Different cards multiply. Copies of one card add up, but each is worth less than the last: a half, then a third, and so on.
 * That way a card is always worth having, and a town that has levelled up for years doesn't run away with itself.
 */
function total(perks: string[], key: ModKey) {
  let v = key === 'happy' ? 0 : 1;
  for (const id of new Set(perks)) {
    const m = CARD[id]?.mods[key];
    if (!m) continue;
    let n = 0, copies = 0;
    for (const q of perks) if (q === id) n += 1 / ++copies;
    v = key === 'happy' ? v + m * n : v * (m < 1 ? m ** n : 1 + (m - 1) * n);
  }
  return v;
}

/** A perk total or multiplier in words, such as +38%. */
export function modText(key: ModKey, v: number) {
  const n = key === 'happy' ? Math.round(v) : Math.round((v - 1) * 100);
  return `${n < 0 ? '-' : '+'}${Math.abs(n)}${key === 'happy' ? '' : '%'}`;
}
/** Everything the town's perks add up to. */
export const perkTotals = (s: GameState) => (Object.keys(MOD_NAMES) as ModKey[]).map((key) => ({ key, value: mod(s, key) })).filter((q) => q.value !== (q.key === 'happy' ? 0 : 1));
/** The same total once a card is played as well. */
export const modWith = (s: GameState, key: ModKey, card: string) => total([...s.perks, card], key);

// ---- telling the player things
export function log(s: GameState, text: string, mood: Mood = 'meh', quiet?: boolean) {
  s.log.unshift({ t: s.time, text, mood, ...(quiet && { quiet }) });
  if (s.log.length > 60) s.log.length = 60;
}
/** Remembers something the town has done, for its achievements. */
export function deed(s: GameState, what: string) { if (!s.deeds?.includes(what)) (s.deeds ??= []).push(what); }
/** Records a thought, and tallies it town-wide when it has a key. */
export function think(s: GameState, p: Person, text: string, mood: Mood, key?: string, shared = text) {
  if (p.thoughts[0]?.text !== text) p.thoughts.unshift({ t: s.time, text, mood });
  if (p.thoughts.length > 10) p.thoughts.length = 10;
  if (!key) return;
  const b = (s.buzz[key] ??= { text: shared, n: 0, mood });
  b.n++; b.text = shared; b.mood = mood;
}
export function earn(s: GameState, amount: number, x?: Structure) {
  s.cash += amount;
  if (amount >= 0) { s.flow.in += amount; s.stats.earned += amount; } else { s.flow.out -= amount; s.stats.spent -= amount; }
  if (!x) return;
  if (amount >= 0) x.today.in += amount; else x.today.out -= amount;
  x.total += amount;
}
export const goodsText = (n: number, name: string) => `${Math.round(n)} ${name}`;
/** What a venue has to sell. Lumber left over from building doesn't count. */
export const servings = (x: Structure) => [...(defOf(x).venue?.uses ?? []), ...(defOf(x).venue?.treats ?? [])].filter((g) => (x.stock[g] ?? 0) >= 1);
/** Whether a place is the kind of outing someone is after. A two-in-one place is good for both. */
export const suits = (v: { tag: Tag; also?: Tag }, tag: Tag) => v.tag === tag || v.also === tag;
export const tagsOf = (v: { tag: Tag; also?: Tag }): Tag[] => (v.also ? [v.tag, v.also] : [v.tag]);
