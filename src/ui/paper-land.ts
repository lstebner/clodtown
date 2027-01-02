/** Folds the lakes and mountains that were here before the town. One can cover several blocks, and is a single shape across them. */
import * as T from 'three';
import { cell, cellPos, type Landform, type Season } from '../sim';
import { MARK, Model, PAPER as C, dice } from './paper-kit';
import { outlines, type Spot } from './outline';
import { PITCH } from './paper-size';

/** How far the shore stays from the edge of its blocks, where there may be a road. */
const SHORE = 1.65;
const seedOf = (c: number, r: number) => (c + 40) * 131 + (r + 40) * 37;

/** A soft shoreline inside an outline, in the town's units. `deep` is how much further in than the shore. */
function shoreline(loop: Spot[], deep: number, seed: number): Spot[] {
  const n = loop.length, bends: { at: Spot; a: Spot; b: Spot; out: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const p = loop[(i + n - 1) % n], q = loop[i], t = loop[(i + 1) % n], a: Spot = [q[0] - p[0], q[1] - p[1]], b: Spot = [t[0] - q[0], t[1] - q[1]], turn = a[0] * b[1] - a[1] * b[0];
    if (!turn) continue;
    // The blocks are on the right, which is a step's direction turned a quarter.
    const k = SHORE + deep;
    bends.push({ at: [q[0] * PITCH + (-a[1] - b[1]) * k, q[1] * PITCH + (a[0] + b[0]) * k], a, b, out: turn > 0 });
  }
  const pts: Spot[] = [], roll = dice(seed), wave = roll() * 6, slow = 2 + Math.floor(roll() * 2);
  for (const { at, a, b, out } of bends) {
    // Two bends at the end of one block must not run into each other.
    const round = out ? Math.min(3.3, (PITCH / 2 - SHORE - deep) * 0.97) : 1, from: Spot = [at[0] - a[0] * round, at[1] - a[1] * round], to: Spot = [at[0] + b[0] * round, at[1] + b[1] * round];
    for (let i = 0; i <= 5; i++) { const t = i / 5, u = 1 - t; pts.push([u * u * from[0] + 2 * u * t * at[0] + t * t * to[0], u * u * from[1] + 2 * u * t * at[1] + t * t * to[1]]); }
  }
  // Evenly spaced, and wavering a little. Only ever inwards, so it can't reach a road.
  const out: Spot[] = [];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.max(1, Math.round(len)); for (let k = 0; k < steps; k++) if (len > 0.01) out.push([p[0] + ((q[0] - p[0]) * k) / steps, p[1] + ((q[1] - p[1]) * k) / steps]); });
  return out.map((p, i) => {
    const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, by = 0.28 * (1 + Math.sin((i / out.length) * Math.PI * 2 * slow * Math.max(2, Math.round(out.length / 24)) + wave));
    return [p[0] - ((b[1] - a[1]) / len) * by, p[1] + ((b[0] - a[0]) / len) * by];
  });
}
/** `dry` makes it an oasis, with palms round it. */
export function foldLake(m: Model, w: Landform, season: Season, dry = false) {
  const blocks = w.cells.map(cellPos), lay = (pts: Spot[], y: number, c: string, glow = 0) => m.lay(() => m.shape(pts.map(([x, z]) => [x, -z]), 0, 0, 0, 0.1, c, { glow }), y);
  for (const loop of outlines(blocks)) {
    const seed = seedOf(...loop[0]);
    lay(shoreline(loop, 0, seed), -0.12, C.sand); lay(shoreline(loop, 0.45, seed), -0.07, '#ffffff', MARK.water); lay(shoreline(loop, 1.3, seed), -0.03, '#eafaff', MARK.water);
  }
  for (const { c, r } of blocks) {
    const roll = dice(seedOf(c, r)), x = (c + 0.5) * PITCH, z = (r + 0.5) * PITCH, wet = season !== 'winter', all = new Set(w.cells);
    // Stones along the bank, in the corners where two shores meet.
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const k = roll(), size = roll();
      if (all.has(cell(c + a, r)) || all.has(cell(c, r + b))) continue;
      if (dry && k > 0.3) m.palm(x + a * 2.9, z + b * 2.9, 2.6 + size * 1.3, -0.1);
      else if (k < 0.45) m.cyl(x + a * 2.85, -0.1, z + b * 2.85, 0.2 + size * 0.2, 0.42 + size * 0.3, 0.35 + size * 0.3, size < 0.5 ? '#b5afa6' : '#a19c98', { seg: 5 });
      else m.cut('bush', x + a * 3.05, -0.1, z + b * 3.05, 0.8);
    }
    const from = roll() * 6, far = 1.2 + roll() * 0.6;
    if (!wet) continue;
    for (let i = 0; i < 3; i++) { const u = from + i * 0.75, px = x + Math.cos(u) * far, pz = z + Math.sin(u) * far; m.cyl(px, 0.02, pz, 0.36 - i * 0.06, 0.36 - i * 0.06, 0.05, i % 2 ? '#6fae6a' : '#7fbf62', { seg: 7 }); if (!i && season !== 'autumn') m.ball(px, 0.14, pz, 0.15, C.pink); }
    if (roll() < 0.4) { const u = from + Math.PI; [0.85, 0.5, 0.5].forEach((h, i) => m.cut('duck', x + Math.cos(u) * 1.2 - i * 0.8, 0, z + Math.sin(u) * 1.2, h)); }
  }
}

/** One folded peak: a grassy foot, bare rock, and a ragged cap of snow. */
function peak(m: Model, x: number, z: number, wide: number, high: number, roll: () => number, rock: string) {
  const n = 8, turn = roll() * 6, rings = [[1, 0], [0.8, 0.2], [0.36, 0.66]].map(([k, y], ring) => Array.from({ length: n }, (_, i) => {
    const a = turn + ((i + (roll() - 0.5) * 0.35) / n) * Math.PI * 2, q = wide * k * (0.86 + roll() * 0.14), up = ring === 2 ? (i % 2 ? 0.07 : -0.07) : ring ? (roll() - 0.5) * 0.09 : 0;
    return new T.Vector3(x + Math.cos(a) * q, -0.12 + high * (y + up), z + Math.sin(a) * q);
  })), top = new T.Vector3(x + (roll() - 0.5) * wide * 0.15, high, z + (roll() - 0.5) * wide * 0.15);
  const face = (pts: T.Vector3[], fold: [number, number, number, number][], c: string, glow = 0) => {
    const g = new T.BufferGeometry().setFromPoints(pts); g.computeVertexNormals();
    m.put(g, c, glow, (i) => fold[i]);
  };
  const band = (low: T.Vector3[], up: T.Vector3[], c: string, glow = 0) => low.forEach((a, i) => {
    const b = low[(i + 1) % n], d = up[i], e = up[(i + 1) % n], w = a.distanceTo(b), h = a.distanceTo(d), q: [number, number, number, number][] = [[0, 0, w, h], [w, 0, w, h], [0, h, w, h], [w, h, w, h]];
    face([a, d, b], [q[0], q[2], q[1]], c, glow); face([b, d, e], [q[1], q[2], q[3]], c, glow);
  });
  band(rings[0], rings[1], '#e9eee0', MARK.grass); band(rings[1], rings[2], rock);
  rings[2].forEach((a, i) => face([a, top, rings[2][(i + 1) % n]], Array.from({ length: 3 }, () => [50, 50, 100, 100]), '#ffffff'));
}
/** The middle of a volcano, and how high its rim is. */
export function craterOf(w: Landform): { x: number; y: number; z: number } {
  const at = w.cells.map(cellPos), mid = (k: 'c' | 'r') => (at.reduce((n, q) => n + q[k], 0) / at.length + 0.5) * PITCH;
  return { x: mid('c'), y: VENT, z: mid('r') };
}
const VENT = 7.6;
/** One big cone over all of its blocks, with a bite out of the top and a glow inside. */
export function foldVolcano(m: Model, w: Landform) {
  const { x, z } = craterOf(w), n = 18, roll = dice(seedOf(w.cells[0], 7)), up = (k: number) => 0.5 + 0.5 * Math.sin(k * 2.4);
  const rings = ([[8.3, -0.12, 0.05], [6.7, 1.15, 0.5], [4.9, 3.5, 0.7], [3.3, 6, 0.6], [2.35, VENT, 0.9], [1.75, VENT - 0.7, 0.5], [1.5, VENT - 1.3, 0]] as const).map(([wide, y, jag], k) => Array.from({ length: n }, (_, i) => {
    const a = ((i + (k % 2) / 2) / n) * Math.PI * 2, ridge = k && k < 5 ? 1 + (i % 2 ? 0.055 : -0.055) : 1, q = wide * ridge * (k < 5 ? 0.97 + roll() * 0.05 : 1);
    return new T.Vector3(x + Math.cos(a) * q, y + (k === 4 ? (up(i) - 0.5) * jag : (roll() - 0.5) * jag), z + Math.sin(a) * q);
  }));
  const face = (pts: T.Vector3[], c: string, glow = 0) => { const g = new T.BufferGeometry().setFromPoints(pts); g.computeVertexNormals(); m.put(g, c, glow); };
  const shades = [['#857f6c', '#7b7664'], ['#756e78', '#6b6570'], ['#67606c', '#5d5763'], ['#585260', '#4f4957'], ['#b5532e', '#a04526'], ['#ff8a3c', '#ff7a2b']];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = rings[k], b = rings[k + 1], c = shades[k][i % 2], glow = k < 4 ? 0 : k === 4 ? 0.5 : 1.4;
    // Alternate rings are turned half a step, so the folds zigzag up the slope.
    if (k % 2) { face([a[i], b[j], a[j]], c, glow); face([a[i], b[i], b[j]], c, glow); } else { face([a[i], b[i], a[j]], c, glow); face([a[j], b[i], b[j]], c, glow); }
  }
  m.cyl(x, VENT - 1.45, z, 1.55, 1.55, 0.2, '#ffa53a', { seg: n, glow: 1.6 });
  // Old lava, which never got as far as the road. It only shows its colour after dark.
  for (const [a, low] of [[1.15, 2.6], [1.95, 1.7], [0.35, 3.4]] as const) {
    const at = (t: number) => { const y = VENT - 0.2 - t * (VENT - low), q = y > 6 ? 2.35 + ((VENT - y) / 1.6) * 0.95 : y > 3.5 ? 3.3 + ((6 - y) / 2.5) * 1.6 : 4.9 + ((3.5 - y) / 2.35) * 1.8, u = a + Math.sin(t * 5 + a * 3) * 0.07; return { u, q: q + 0.3, y: y + 0.12 }; };
    for (let i = 0; i < 7; i++) {
      const p = at(i / 7), q = at((i + 1) / 7), w0 = 0.34 - i * 0.02, w1 = i === 6 ? 0.05 : 0.34 - (i + 1) * 0.02, pt = (o: typeof p, side: number) => new T.Vector3(x + Math.cos(o.u) * o.q - Math.sin(o.u) * side, o.y, z + Math.sin(o.u) * o.q + Math.cos(o.u) * side);
      face([pt(p, w0), pt(q, w1), pt(p, -w0)], '#f0703a', 0.9); face([pt(p, -w0), pt(q, w1), pt(q, -w1)], '#e0602c', 0.9);
    }
  }
  // Pines and boulders in the corners, where the cone leaves room.
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = x + a * 7, pz = z + b * 7; m.tree(px, pz, 2.5 + roll() * 0.8, 'pine', -0.1);
    for (let i = 0; i < 3; i++) { const q = 0.35 + roll() * 0.35; m.cyl(px - a * (roll() * 2.2) + a * 0.6, -0.12, pz + b * (0.4 - i * 0.8), q * 0.5, q, q, i % 2 ? '#6b6570' : '#857f8a', { seg: 5 }); }
  }
}
const ROCK = ['#9a98a6', '#a8a2a4', '#8f95a8'];
/** The part of a mountain that stands on one block. It leans on the parts beside it, so that together they make a range. */
export function foldMountain(m: Model, w: Landform, c: number, r: number) {
  const roll = dice(seedOf(c, r)), all = new Set(w.cells), x = (c + 0.5) * PITCH, z = (r + 0.5) * PITCH, rock = ROCK[Math.floor(roll() * 3)], east = all.has(cell(c + 1, r)), south = all.has(cell(c, r + 1));
  peak(m, x + (roll() - 0.5) * 0.7, z - 0.2, 3.85, 5 + roll() * 1.5, roll, rock);
  // Foothills, on the side the camera sees.
  const side = roll() < 0.5 ? -1 : 1;
  peak(m, x + side * 1.95, z + 1.7, 2, 1.9 + roll() * 0.7, roll, rock);
  if (east) peak(m, x + PITCH / 2, z + (roll() - 0.5), 3.85, 3.5 + roll() * 1.1, roll, rock);
  if (south) peak(m, x + (roll() - 0.5), z + PITCH / 2, 3.85, 3.4 + roll() * 0.9, roll, rock);
  if (east && south && all.has(cell(c + 1, r + 1))) peak(m, x + PITCH / 2, z + PITCH / 2, 4.2, 4.6 + roll(), roll, rock);
}

const SAND = { back: '#f0cf8d', crest: '#f8e0ac', slip: '#d5a45f' };
export const soft = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** A sheet of sand over an oblong, folded into low triangles. The steep side of a ridge is in its own shadow. */
export function sandSheet(m: Model, x0: number, z0: number, w: number, d: number, n: number, k: number, high: (x: number, z: number) => number) {
  const at = (i: number, j: number) => { const x = x0 + (i / n) * w, z = z0 + (j / k) * d; return new T.Vector3(x, high(x, z), z); }, tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
    if (Math.max(a.y, b.y, c.y) < -0.1) return;
    const g = new T.BufferGeometry().setFromPoints([a, b, c]); g.computeVertexNormals(); const q = g.attributes.normal.getX(0), up = g.attributes.normal.getY(0); m.put(g, q > 0.42 ? SAND.slip : up > 0.96 ? SAND.crest : SAND.back);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1); if ((i + j) % 2) { tri(a, c, b); tri(b, c, e); } else { tri(a, c, e); tri(a, e, b); } }
}
/** The part of a dune that is on one block. Its ridges run on from one block to the next, so together they are one big dune. They all lean the same way, as the wind does. */
export function foldDune(m: Model, w: Landform, c: number, r: number) {
  const all = new Set(w.cells), x0 = c * PITCH, z0 = r * PITCH, out: [number, number, number, number][] = [];
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && !all.has(cell(c + a, r + b))) out.push([(c + a) * PITCH, (r + b) * PITCH, (c + a + 1) * PITCH, (r + b + 1) * PITCH]);
  // How far a point is from the nearest block the dune isn't on, where there may be a road.
  const room = (x: number, z: number) => Math.min(9, ...out.map(([a, b, e, f]) => Math.hypot(Math.max(a - x, 0, x - e), Math.max(b - z, 0, z - f))));
  sandSheet(m, x0, z0, PITCH, PITCH, 14, 12, (x, z) => {
    const p = (x + Math.sin(z * 0.28 + 1) * 1.5 + z * 0.22) / 6.2, t = p - Math.floor(p), ridge = t < 0.72 ? soft(t / 0.72) : 1 - soft((t - 0.72) / 0.28), swell = 0.8 + 0.2 * Math.sin(x * 0.21 + z * 0.33);
    return -0.14 + soft((room(x, z) - 1.35) / 3.3) * (0.75 + 2.9 * ridge) * swell;
  });
}
/** A small drift on an empty block, shaped like a new moon. Nobody minds if it is built on. */
export function foldDrift(m: Model, c: number, r: number, roll: () => number, road: { w: boolean; e: boolean; n: boolean; s: boolean }) {
  const w = 2.5 + roll() * 1, d = 2 + roll() * 0.9, h = 0.7 + roll() * 0.55, x = c * PITCH + PITCH / 2 + (+road.w - +road.e) * 0.9 + (roll() - 0.5) * 1.2, z = r * PITCH + PITCH / 2 + (+road.n - +road.s) * 1 + (roll() - 0.5) * 1.6;
  sandSheet(m, x - w, z - d, w * 2, d * 2, 9, 7, (px, pz) => { const v = (pz - z) / d, u = (px - x) / w - v * v * 0.35 + 0.1, side = 1 - v * v; return -0.14 + h * Math.max(0, side) * (u < 0.3 ? soft((u + 1) / 1.3) : 1 - soft((u - 0.3) / 0.35)); });
}
