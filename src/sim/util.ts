import { COLS, DAY, DAYS_PER_MONTH, GATE, LEVEL_AURA, LEVEL_RENT, LEVEL_SIZE, MAX_LEVEL, ROWS, WORLD, MIDSUMMER, SUN } from './config';
import { CARD, DISTRICTS, MOD_NAMES, ROAD_NAMES, STRUCTURES, type StructureDef } from './data';
import type { GameState, ModKey, Mood, Person, Point, Season, Structure, Trip } from './types';

// ---- randomness: seeded, and stored in the state so saves replay identically
export function rand(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: GameState, lo: number, hi: number) => lo + Math.floor(rand(s) * (hi - lo + 1));
export const pick = <T>(s: GameState, a: readonly T[]): T => a[Math.floor(rand(s) * a.length)];
export function sample<T>(s: GameState, a: readonly T[], n: number): T[] {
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
export const isDaytime = (t: number) => { const sun = sunOf(t), m = minuteOf(t); return m >= sun.rise && m < sun.set; };

// ---- geometry: blocks are 1x1, roads run along whole-number coordinates
export const cell = (c: number, r: number) => (r - WORLD.r0) * WORLD.cols + c - WORLD.c0;
export const cellPos = (i: number) => ({ c: (i % WORLD.cols) + WORLD.c0, r: Math.floor(i / WORLD.cols) + WORLD.r0 });
export const inMap = (c: number, r: number) => c >= WORLD.c0 && r >= WORLD.r0 && c < WORLD.c0 + WORLD.cols && r < WORLD.r0 + WORLD.rows;
export const districtAt = (c: number, r: number) => DISTRICTS.find((d) => d.dc === Math.floor(c / COLS) && d.dr === Math.floor(r / ROWS));
/** Whether a block is in a district the town has bought. */
export const isOpen = (s: GameState, c: number, r: number) => inMap(c, r) && s.districts.includes(districtAt(c, r)?.id ?? '');
/** The rectangle that holds every open district, in blocks. */
export function openBounds(s: GameState) {
  const ds = DISTRICTS.filter((d) => s.districts.includes(d.id));
  return {
    c0: Math.min(...ds.map((d) => d.dc)) * COLS, c1: (Math.max(...ds.map((d) => d.dc)) + 1) * COLS,
    r0: Math.min(...ds.map((d) => d.dr)) * ROWS, r1: (Math.max(...ds.map((d) => d.dr)) + 1) * ROWS,
  };
}
/** Whether an intersection borders the town. */
export const roadOpen = (s: GameState, x: number, y: number) => isOpen(s, x, y) || isOpen(s, x - 1, y) || isOpen(s, x, y - 1) || isOpen(s, x - 1, y - 1);
/** Whether going along road ay to vx, then to road by, stays inside the town. */
function routeOpen(s: GameState, a: Point, vx: number, b: Point) {
  for (let y = Math.min(a.y, b.y); y < Math.max(a.y, b.y); y++) if (!isOpen(s, vx, y) && !isOpen(s, vx - 1, y)) return false;
  for (const p of [a, b]) for (let x = Math.floor(Math.min(p.x, vx)); x < Math.max(p.x, vx); x++) if (!isOpen(s, x, p.y) && !isOpen(s, x, p.y - 1)) return false;
  return true;
}
export const doorOf = (s: { c: number; r: number }): Point => ({ x: s.c + 0.5, y: s.r + 1 });
export const doorById = (s: GameState, id: number): Point => (id === 0 || !s.structures[id] ? { ...GATE } : doorOf(s.structures[id]));
export const dist = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---- street names: streets run west to east, avenues north to south
/** The road through the gate is always Main Street. */
export const nameRoads = (s: GameState) => sample(s, ROAD_NAMES, WORLD.rows + WORLD.cols + 2);
export const streetName = (s: GameState, y: number) => (y === GATE.y ? 'Main Street' : `${s.streets[y - WORLD.r0]} Street`);
export const avenueName = (s: GameState, x: number) => `${s.streets[WORLD.rows + 1 + x - WORLD.c0]} Avenue`;
/** Whichever road a point is on. */
export const roadAt = (s: GameState, p: Point) => (Math.abs(p.y - Math.round(p.y)) < 0.001 ? streetName(s, Math.round(p.y)) : avenueName(s, Math.round(p.x)));
export const addressOf = (s: GameState, x: { c: number; r: number }) => `${(x.c - WORLD.c0 + 1) * 2} ${streetName(s, x.r + 1)}`;

/** Walk along the road, turn at one intersection, walk along the next road. */
export function makeTrip(s: GameState, a: Point, b: Point, speed: number): Trip {
  let pts = [a, b];
  if (a.y !== b.y && a.x === b.x && Number.isInteger(a.x)) pts = [a, b];
  else if (a.y !== b.y) {
    const lo = Math.ceil(Math.min(a.x, b.x)), hi = Math.floor(Math.max(a.x, b.x));
    let vx = lo <= hi ? randInt(s, lo, hi) : rand(s) < 0.5 ? lo : hi;
    // The road between the west and east halves always connects, so it is the fallback.
    if (s.districts.length > 1 && !routeOpen(s, a, vx, b)) vx = COLS;
    pts = [a, { x: vx, y: a.y }, { x: vx, y: b.y }, b];
  }
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
  return { pts, len, d: 0, speed };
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
export interface Index {
  time: number; rev: number;
  structures: Structure[]; people: Person[];
  grid: Map<number, Structure>;
  /** Everyone employed at a structure. */
  staff: Map<number, Person[]>;
  /** Those of them who are there working right now. */
  onDuty: Map<number, Person[]>;
  guests: Map<number, number>;
  homes: Map<number, Person[]>;
  venues: Structure[];
  /** Filled in as needed by appealAt. */
  appeal: Map<number, number>;
}
const cache = new WeakMap<GameState, Index>();
export function index(s: GameState): Index {
  const hit = cache.get(s);
  if (hit && hit.time === s.time && hit.rev === s.rev) return hit;
  const ix: Index = {
    time: s.time, rev: s.rev, structures: Object.values(s.structures), people: Object.values(s.people),
    grid: new Map(), staff: new Map(), onDuty: new Map(), guests: new Map(), homes: new Map(), venues: [], appeal: new Map(),
  };
  const push = (m: Map<number, Person[]>, k: number, p: Person) => { const a = m.get(k); if (a) a.push(p); else m.set(k, [p]); };
  for (const x of ix.structures) { ix.grid.set(cell(x.c, x.r), x); if (defOf(x).venue) ix.venues.push(x); }
  for (const p of ix.people) {
    if (p.job) push(ix.staff, p.job, p);
    if (p.home) push(ix.homes, p.home, p);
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
/** Puts a new structure on a block, still to be built. */
export function place(s: GameState, id: string, c: number, r: number): Structure {
  const d = STRUCTURES[id], crop = d.crops?.find((g) => s.crops.includes(g));
  const x: Structure = {
    id: s.nextId++, def: id, c, r, name: nameFor(s, id), level: 1, buildLeft: d.build, buildTotal: d.build,
    slots: d.jobs, price: 1, stock: {}, progress: 0, trash: 0, fire: 0, repairLeft: 0, lumberDue: 0, upgrading: false,
    today: { in: 0, out: 0, goods: 0, visits: 0 }, last: { in: 0, out: 0, goods: 0, visits: 0 }, total: 0,
    ...(crop ? { farm: { crop, phase: 'till' as const, progress: 0, harvests: 0, compost: false } } : {}),
  };
  s.structures[x.id] = x;
  s.rev++;
  return x;
}
/** Sends someone back to deciding what to do, from where they stand. */
export function interrupt(s: GameState, p: Person) {
  if (p.doing === 'drive') return;
  p.trip = null; p.at = null; p.target = null; p.doing = 'idle'; p.until = s.time + 1;
}
export const defOf = (x: Structure): StructureDef => STRUCTURES[x.def];
export const isBuilt = (x: Structure) => x.buildLeft <= 0;
/** Businesses shut while a crew upgrades them. People stay in their homes. */
export const isShut = (x: Structure) => !!x.begun && !!x.workLeft && !defOf(x).beds;
export const isUsable = (x: Structure) => x.buildLeft <= 0 && x.repairLeft <= 0 && x.fire === 0 && !isShut(x);
const scale = (x: Structure) => LEVEL_SIZE[x.level - 1];
export const topLevel = (x: Structure) => defOf(x).levels ?? MAX_LEVEL;
/** Whether it has gained its specialty. Big housing can still grow after that. */
export const isTop = (x: Structure) => x.level >= MAX_LEVEL;
/** Levels past the specialty only add beds, not rent or looks. */
const rank = (x: Structure) => Math.min(x.level, MAX_LEVEL) - 1;
export const rentOf = (x: Structure) => Math.round((defOf(x).rent ?? 0) * x.price * (1 + LEVEL_RENT * rank(x)));
/** How a structure affects its neighbours' looks. */
export const auraOf = (x: Structure) => (x.def === 'dump' && isTop(x) ? 0 : defOf(x).aura + (defOf(x).beds ? rank(x) * LEVEL_AURA : 0));
/** Depots have a driver for every truck on both shifts. */
export const maxJobs = (x: Structure) => (isDepot(x) ? trucksOf(x) * 2 : defOf(x).jobs ? defOf(x).jobs + x.level - 1 : 0);
export const bedsAt = (x: Structure, level: number) => Math.floor((defOf(x).beds ?? 0) * LEVEL_SIZE[level - 1]);
export const bedsOf = (x: Structure) => bedsAt(x, x.level);
export const storageOf = (x: Structure) => Math.floor((defOf(x).storage ?? 0) * scale(x));
export const yieldScale = scale;
/** Warehouses and anything else that stores goods and runs trucks. */
export const isDepot = (x: Structure) => !!defOf(x).trucks && !!defOf(x).storage;
export const trucksOf = (x: Structure) => { const n = defOf(x).trucks ?? 0; return isDepot(x) ? n + (x.level - 1) * Math.ceil(n / 3) : n; };
export function seatsOf(s: GameState, x: Structure) {
  const v = defOf(x).venue;
  if (!v) return 0;
  const full = v.seats * scale(x);
  if (v.free) return Math.floor(full);
  const duty = index(s).onDuty.get(x.id)?.length ?? 0;
  return Math.ceil(full * Math.min(1, 0.5 + duty / Math.max(1, defOf(x).jobs)));
}
export const stockTotal = (x: Structure) => Object.values(x.stock).reduce((a, b) => a + b, 0);
export function neighbours(s: GameState, c: number, r: number): Structure[] {
  const out: Structure[] = [], g = index(s).grid;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((!dr && !dc) || !inMap(c + dc, r + dr)) continue;
    const n = g.get(cell(c + dc, r + dr));
    if (n) out.push(n);
  }
  return out;
}
/** How pleasant a block is, from what surrounds it. */
export function appealAt(s: GameState, c: number, r: number): number {
  const known = index(s).appeal.get(cell(c, r));
  if (known !== undefined) return known;
  let a = 0;
  for (const n of neighbours(s, c, r)) if (isBuilt(n)) a += auraOf(n) - (n.trash > 60 ? 2 : 0);
  const own = index(s).grid.get(cell(c, r));
  if (own && own.trash > 60) a -= 3;
  a = clamp(a, -15, 15);
  index(s).appeal.set(cell(c, r), a);
  return a;
}

// ---- modifiers from cards
export function mod(s: GameState, key: ModKey): number {
  let v = key === 'happy' ? 0 : 1;
  for (const id of s.perks) {
    const m = CARD[id]?.mods?.[key];
    if (m) v = key === 'happy' ? v + m : v * m;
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
export const modWith = (s: GameState, key: ModKey, extra: number) => (key === 'happy' ? mod(s, key) + extra : mod(s, key) * extra);

// ---- telling the player things
export function log(s: GameState, text: string, mood: Mood = 'meh') {
  s.log.unshift({ t: s.time, text, mood });
  if (s.log.length > 60) s.log.length = 60;
}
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
