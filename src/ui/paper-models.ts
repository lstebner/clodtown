/** How to fold each thing in town. Restyle freely: no game rules live here.
    A block's middle is 0,0 and its street is at +z. Keep models within 3.1 of the middle, so the pavement stays clear. */
import * as T from 'three';
import { STRUCTURES, partsOf, type Farm, type Good, type TransitKind, type VehicleKind } from '../sim';
import { GOOD_COLOR } from './theme';
import { sandSheet, soft } from './paper-land';
import { MARK, Model, PAPER as C, tint, twistColour, type SignName } from './paper-kit';
import { VESSEL, mixOf, type Vessel } from './vessels';

const Y = 0.12, HALF = Math.PI / 2;
/** Where each wind turbine stands, and how tall it is. A level 1 farm has the first two. */
export const TURBINES = [[-1.7, -2, 5.4], [1.7, -1.5, 4.8], [-1.9, 1, 4], [1.6, 1.9, 3.6]] as const;
export const foldRotor = (m: Model) => { for (let i = 0; i < 3; i++) { const a = HALF + (i * Math.PI * 2) / 3; m.box(Math.cos(a) * 0.75, Math.sin(a) * 0.75 - 0.12, 0, 1.4, 0.24, 0.05, C.white, { rz: a, plain: true }).box(Math.cos(a) * 1.32, Math.sin(a) * 1.32 - 0.12, 0.01, 0.2, 0.24, 0.05, C.red, { rz: a, plain: true }); } m.ball(0, 0, 0.04, 0.17, C.yellow); };
/** The middle of the go-kart track: how far it reaches each way from its centre, which is at z. */
export const KART = { x: 2.05, d: 1.35, z: 0.75 };
/** The slope at the ski lodge: where its middle is, where it starts and ends, and how high it starts. */
export const SLOPE = { x: 1.7, from: -2.5, to: 2.3, high: 2.7 };
/** Where the buggies go round at a dune rally, and the dune in their way. Heights are above the ground. */
export const RALLY = { x: 0.45, z: 0.75, a: 2.05, b: 1.55 };
export const rallyHill = (x: number, z: number) => 1.75 * soft(1.25 * (1 - Math.hypot((x - 0.75) / 2.35, (z + 0.95) / 1.95)));
/** The pools at the hot springs: where each one is, and how wide. */
export const SPRINGS = [[-1.55, 1.05, 1.15], [1.6, 0.35, 0.95], [1.45, 2.3, 0.72]] as const;
type Recipe = (m: Model, level: number, variant: number) => void;
/** Places where people stay in sight. */
export const OPEN_AIR = ['park', 'lake', 'camp', 'fairground', 'pool', 'skatepark', 'putt', 'karts', 'golf', 'zoo', 'springs', 'skilodge', 'rally'];
const pick = <T,>(v: number, ...a: T[]) => a[v % a.length];

// ---- parts that several buildings share
/** Storeys of windows with a flat roof. Returns the height of the roof. */
function tower(m: Model, x: number, z: number, w: number, d: number, floors: number, fh: number, wall: string, trim: string, cols: number, y = Y, sides?: number) {
  m.walls(x, y, z, w, floors * fh, d, wall);
  for (let i = 0; i < floors; i++) if (i || y > 1) m.facade(x, z, w, d, y + (i + 0.55) * fh, cols, Math.min(0.95, (w / cols) * 0.62), fh * 0.6, { sides });
  return m.parapet(x, y + floors * fh, z, w, d, trim), y + floors * fh + 0.38;
}
const ac = (m: Model, x: number, y: number, z: number) => m.box(x, y, z, 0.9, 0.5, 0.7, C.metal);
const tank = (m: Model, x: number, y: number, z: number) => { for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) m.box(x + a, y, z + b, 0.1, 0.5, 0.1, C.dark); m.cyl(x, y + 0.5, z, 0.55, 0.55, 0.95, C.wood).cyl(x, y + 1.45, z, 0.03, 0.7, 0.5, C.red); };
const roofGarden = (m: Model, x: number, y: number, z: number, w: number, d: number) => { m.box(x, y, z, w - 0.5, 0.12, d - 0.5, '#93c06a', { plain: true }); for (const q of [-1, 0, 1]) m.cut('bush', x + (q * w) / 3.4, y + 0.1, z + 0.3, 0.9); m.tree(x + w / 4, z - d / 5, 1.7, 'tree', y + 0.1); };
const chimney = (m: Model, x: number, y: number, z: number, h = 1, c: string = C.brick) => m.box(x, y, z, 0.5, h, 0.5, c).box(x, y + h, z, 0.64, 0.14, 0.64, C.cream);
const parasol = (m: Model, x: number, z: number, c: string, y = Y) => m.cyl(x, y, z, 0.05, 0.05, 1.5, C.white, { seg: 6 }).cyl(x, y + 1.4, z, 0.04, 0.85, 0.42, c, { seg: 8 }).cyl(x, y + 0.6, z, 0.4, 0.4, 0.07, C.white, { seg: 10 });
const fence = (m: Model, x0: number, x1: number, z: number, c: string = C.white) => { for (let x = x0; x <= x1 + 0.01; x += 0.6) m.box(x, Y, z, 0.12, 0.7, 0.1, c); m.box((x0 + x1) / 2, Y + 0.38, z, x1 - x0, 0.1, 0.06, c); };
const hedge = (m: Model, xs: number[], z = 2.75, h = 0.75) => { for (const x of xs) m.cut('bush', x, Y, z, h, { sway: 0.02 }); };
const crates = (m: Model, x: number, z: number, n: number) => { for (const [a, b, c] of [[0, 0, 0], [0.75, 0.05, 0], [0.35, 0, 0.62], [1.5, 0, 0], [1.1, 0.05, 0.62]].slice(0, n)) m.box(x + a, Y + c, z + b, 0.68, 0.62, 0.66, C.kraft); };
const smokestack = (m: Model, x: number, z: number, h: number, c: string = C.brick) => m.cyl(x, Y, z, 0.32, 0.46, h, c).cyl(x, Y + h - 0.5, z, 0.37, 0.38, 0.28, C.white).cut('smoke', x + 0.35, Y + h + 0.1, z, 1.3, { sway: 0.16 });
const bunting = (m: Model, y: number, z: number, w: number) => { const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w, dip = Math.sin(((i + 0.5) / n) * Math.PI) * 0.35; m.shape([[-0.18, 0], [0.18, 0], [0, -0.4]], x, y - dip, z, 0.04, pick(i, C.red, C.yellow, C.teal, C.plum)); } };
/** A curved card roof on posts, over the back of an open-air place. The front stays open, so the fun can still be seen. */
/** A striped roof over the back half, which would hide a sign under it, so the sign goes on the front of it. */
function canopy(m: Model, name: SignName, a: string, b: string, h = 2.9) {
  const n = 7, w = 6, d = 3.3, z = -1.2, at = (i: number) => { const t = Math.PI * (0.12 + (0.76 * i) / n); return [-Math.cos(t) * (w / 2) / Math.cos(0.12 * Math.PI), Math.sin(t) * 1.5 - 0.55] as const; };
  for (const x of [-2.85, 2.85]) for (const q of [z - d / 2 + 0.2, z + d / 2 - 0.2]) m.box(x, Y, q, 0.18, h, 0.18, C.white);
  for (let i = 0; i < n; i++) { const [x0, y0] = at(i), [x1, y1] = at(i + 1); m.box((x0 + x1) / 2, Y + h + (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0) + 0.06, 0.1, d, i % 2 ? b : m.trim(a), { rz: Math.atan2(y1 - y0, x1 - x0) }); }
  m.sign(name, 0, Y + h - 0.1, z + d / 2 + 0.1, 1, { most: 4 });
}
/** A name board above a shop front, with the front it belongs to. */
function shop(m: Model, name: SignName, wall: string, trim: string, o: { w?: number; d?: number; h?: number; awning?: string; z?: number } = {}) {
  const w = o.w ?? 4.8, d = o.d ?? 3.7, h = o.h ?? 2.3, z = o.z ?? -0.7, front = z + d / 2;
  m.walls(0, Y, z, w, h, d, wall).box(0, Y, z, w + 0.1, 0.5, d + 0.1, m.trim(trim)).parapet(0, Y + h, z, w, d, trim);
  for (const q of [-1, 1]) m.win(q * w * 0.31, Y + 1.25, front, w * 0.29, 1.05, 0, { lit: true });
  m.win(w / 2, Y + 1.3, z, d * 0.45, 0.95, HALF, { lit: true }).win(-w / 2, Y + 1.3, z, d * 0.45, 0.95, -HALF, { lit: true });
  m.door(0, Y, front, trim);
  if (o.awning) m.awning(0, Y + 1.95, front, w, o.awning);
  m.sign(name, 0, Y + h + 0.02, front + 0.28, 0.95, { most: w });
  return { front, roof: Y + h + 0.38, w, d, z };
}
/** A shed with a saw-tooth or pointed roof, a loading door and a name. */
function works(m: Model, name: SignName, wall: string, roof: string, level: number, o: { stacks?: number; door?: string } = {}) {
  const teeth = Math.min(4, level + 1), w = 5.4;
  m.walls(0, Y, -0.9, w, 2.4, 3.8, wall);
  for (let i = 0; i < teeth; i++) { const x = ((i + 0.5) / teeth - 0.5) * w, a = w / teeth; m.shape([[-a / 2, 0], [a / 2, 0], [a / 2, 1.05]], x, Y + 2.4, -0.9, 3.9, m.trim(roof)).win(x + a / 2 - 0.02, Y + 2.88, -0.9, 3, 0.6, HALF, { lit: true, bars: false }); }
  m.box(-1.3, Y, 1.02, 1.7, 1.8, 0.14, o.door ?? C.yellow).box(-1.3, Y, 1.08, 1.4, 1.6, 0.12, C.white);
  for (const x of [0.7, 1.9]) m.win(x, Y + 1.2, 1, 0.85, 0.85);
  m.facade(0, -0.9, w, 3.8, Y + 1.2, 0, 0.8, 0.8, { sides: 2 });
  m.sign(name, 0, Y + 1.95, 1.14, 0.8, { most: 3.4 });
  for (let i = 0; i < (o.stacks ?? 1) + (level > 2 ? 1 : 0); i++) smokestack(m, 2.2 - i * 1.1, -2.4, 4.6 + i * 0.5);
}

const RECIPES: Record<string, Recipe> = {
  // ---- homes
  camp(m, _, v) {
    [[-2, -1.6], [0.3, -2], [2.2, -1.1], [-2.2, 1], [2, 1.5]].forEach(([x, z], i) => { m.shape([[-0.95, 0], [0, 1.5], [0.95, 0]], x, Y, z, 1.7, pick(i + v, C.orange, C.teal, C.yellow, C.plum, C.blue), { glow: MARK.lantern }).shape([[-0.3, 0], [0, 0.85], [0.3, 0]], x, Y, z + 0.87, 0.04, C.dark); });
    for (let i = 0; i < 6; i++) m.ball(Math.cos(i) * 0.5, Y, 0.4 + Math.sin(i) * 0.5, 0.17, C.slate);
    m.cut('flame', 0, Y, 0.4, 0.9, { glow: 1, sway: 0.05 });
  },
  house(m, lv, v) {
    const wall = pick(v, C.cream, C.peach, C.sage), roof = pick(v, C.red, C.blue, C.teal), w = lv > 1 ? 3.6 : 3.2;
    m.walls(-0.5, Y, -0.9, w, lv > 1 ? 3.2 : 1.9, 2.9, wall).gable(-0.5, Y + (lv > 1 ? 3.2 : 1.9), -0.9, w + 0.7, 1.5, 3.4, wall, roof);
    if (lv > 1) { m.win(-1.3, Y + 2.4, 0.55, 0.8, 0.8).win(0.3, Y + 2.4, 0.55, 0.8, 0.8).walls(1.9, Y, -0.7, 1.7, 1.7, 2.3, tint(wall, -0.05)).gable(1.9, Y + 1.7, -0.7, 2.1, 0.8, 2.7, wall, roof); m.win(1.9, Y + 0.95, 0.45, 0.8, 0.8); }
    m.door(-0.5, Y, 0.55, roof).win(-1.5, Y + 1.05, 0.55, 0.75, 0.85).win(0.5, Y + 1.05, 0.55, 0.75, 0.85).win(-0.5, Y + (lv > 1 ? 3.75 : 2.45), 0.5, 0.5, 0.5, 0, { lit: true });
    chimney(m, 0.4, Y + (lv > 1 ? 3.7 : 2.4), -1.6, 1.3); fence(m, -2.9, -1.1, 2.75); fence(m, 0.1, 2.9, 2.75);
    m.cut('flowers', -2, Y, 2.1, 0.6).cut('flowers', 1.2, Y, 2.1, 0.6).tree(2.3, 1.7, 2.6, pick(v, 'tree', 'tree2'));
    if (lv > 2) { m.box(1.9, Y, 1.3, 1.8, 0.14, 1.6, C.wood); m.cut('bush', -2.6, Y, 0.6, 0.9).cut('star', -0.5, Y + 4.75, -0.2, 0.8); }
  },
  apartment(m, lv, v) {
    const wall = pick(v, C.brick, C.peach, C.sage), w = lv > 3 ? 5.6 : 4.8, floors = lv + 2;
    const top = tower(m, 0, -0.9, w, 3.9, floors, 1.65, wall, C.cream, lv > 3 ? 4 : 3);
    m.box(0, Y, -0.9, w + 0.14, 0.45, 4.04, C.cream).door(0, Y, 1.05, C.teal, 1, 1.45);
    for (const x of [-1.6, 1.6]) m.win(x, Y + 1.05, 1.05, 1, 0.95);
    m.box(0, Y + 1.5, 1.45, 1.7, 0.14, 0.9, C.yellow); if (lv < 3) { tank(m, 1.3, top, -1.6); ac(m, -1.3, top, -0.8); } else { roofGarden(m, 0, top, -0.9, w, 3.9); if (lv > 3) tank(m, -1.9, top, -2.1); }
    if (lv > 1) for (let i = 1; i < floors; i++) m.box(0, Y + i * 1.65 + 0.1, 1.3, 1.3, 0.1, 0.5, C.cream);
    m.tree(-2.6, 2.3, 2.2, 'tree2').tree(2.6, 2.3, 2.2);
  },
  highrise(m, lv, v) {
    const wall = pick(v, C.blue, C.plum, C.slate), floors = 5 + lv;
    m.walls(0, Y, -0.6, 5.6, 1.7, 4.6, C.cream).parapet(0, Y + 1.7, -0.6, 5.6, 4.6, C.white).door(0, Y, 1.7, C.dark, 1.5, 1.35);
    for (const x of [-1.9, 1.9]) m.win(x, Y + 0.9, 1.7, 1.3, 0.9, 0, { lit: true });
    m.box(0, Y + 1.4, 2.2, 2.4, 0.14, 1.1, C.red);
    const top = tower(m, 0, -0.9, 4.3, 3.5, floors, 1.4, wall, C.white, 4, Y + 2.08);
    if (lv > 2) roofGarden(m, 0, top, -0.9, 4.3, 3.5); else { ac(m, -1, top, -1.4); m.box(1, top, -1, 1.3, 0.9, 1.3, C.white); }
    if (lv > 3) m.box(-1.7, top, -2.2, 0.12, 1.8, 0.12, C.red).box(1.7, top, -2.2, 0.12, 1.8, 0.12, C.red);
    hedge(m, [-2.4, 2.4], 2.6);
  },
  villa(m, lv) {
    const homes: [number, number, string][] = [[-2, -1.9, C.peach], [0, -2.2, C.cream], [2, -1.9, C.sage]];
    for (const [x, z, c] of homes) { const h = 1.9 + lv * 0.55; m.walls(x, Y, z, 1.9, h, 1.9, c).gable(x, Y + h, z, 2.2, 1.1, 2.3, c, C.teal).door(x, Y, z + 0.95, C.red, 0.6, 1.2); for (let i = 0; i < lv; i++) m.win(x - 0.5, Y + 1.7 + i * 0.75, z + 0.95, 0.5, 0.5).win(x + 0.5, Y + 1.7 + i * 0.75, z + 0.95, 0.5, 0.5); }
    m.cyl(0, Y, 1, 1.15, 1.25, 0.28, C.white, { seg: 16 }).cyl(0, Y + 0.24, 1, 1, 1, 0.08, C.white, { seg: 16, glow: MARK.water }).cyl(0, Y + 0.2, 1, 0.12, 0.2, 0.9, C.white).cyl(0, Y + 1.05, 1, 0.5, 0.2, 0.18, C.white);
    m.tree(-2.4, 1.4, 2.5, 'tree2').tree(2.4, 1.4, 2.5, 'tree2').cut('flowers', -1.5, Y, 2.6, 0.7).cut('flowers', 1.5, Y, 2.6, 0.7); hedge(m, [-2.7, 2.7]);
    if (lv > 2) m.cut('star', 0, Y + 5, -1.2, 0.9);
  },
  skyscraper(m, lv, v) {
    const wall = pick(v, C.navy, C.teal, C.slate);
    let y = tower(m, 0, -0.7, 5.6, 4.6, 3, 1.3, wall, C.white, 5);
    y = tower(m, 0, -0.8, 4.4, 3.7, 4 + lv, 1.3, wall, C.white, 4, y);
    y = tower(m, 0, -0.9, 3, 2.6, 2 + lv, 1.3, wall, C.yellow, 3, y);
    m.cyl(0, y, -0.9, 0.05, 0.9, 1.6, C.yellow, { seg: 4 }).cyl(0, y + 1.5, -0.9, 0.03, 0.06, 1.7, C.red, { seg: 5 }).ball(0, y + 3.2, -0.9, 0.16, '#ff9d7a', 1);
    m.door(0, Y, 1.6, C.yellow, 1.7, 1.2).box(0, Y + 1.15, 2.05, 2.6, 0.14, 1, C.white); m.tree(-2.6, 2.4, 1.9).tree(2.6, 2.4, 1.9);
    if (lv > 2) roofGarden(m, 0, Y + 4.28, 1.2, 4, 0.9);
  },

  // ---- farms. Fields are folded separately, because they change as they grow.
  farm(m, lv) {
    m.walls(-1.5, Y, -2.1, 2.6, 1.7, 1.8, C.barn).gable(-1.5, Y + 1.7, -2.1, 3.1, 1.3, 2.2, C.barn, C.blue).box(-1.5, Y, -1.17, 1, 1.25, 0.1, C.white).win(-1.5, Y + 2.25, -1.18, 0.5, 0.5, 0, { lit: true });
    if (lv > 1) m.cyl(0.7, Y, -2.2, 0.7, 0.7, 2.6, C.metal).dome(0.7, Y + 2.6, -2.2, 0.72, C.red, 0.8);
    if (lv > 2) { m.cyl(2.3, Y, -2.2, 0.28, 0.6, 3, C.white, { seg: 6 }).cyl(2.3, Y + 3, -2.2, 0.03, 0.4, 0.5, C.red, { seg: 6 }); for (let i = 0; i < 4; i++) m.box(2.3 + Math.cos(i * HALF + 0.5) * 0.65, Y + 2.95 + Math.sin(i * HALF + 0.5) * 0.65, -1.72, 1.2, 0.26, 0.05, C.cream, { rz: i * HALF + 0.5 }); } else crates(m, 1.7, -2.1, lv + 1);
  },
  treefarm(m, lv) { m.walls(-1.9, Y, -2.2, 1.9, 1.5, 1.5, C.wood).gable(-1.9, Y + 1.5, -2.2, 2.3, 0.9, 1.9, C.wood, C.green).door(-1.9, Y, -1.45, C.white, 0.7, 1.1); for (let i = 0; i < 3 + lv; i++) m.cyl(0.3 + (i % 3) * 0.5 + (i > 2 ? 0.25 : 0), Y + (i > 2 ? 0.4 : 0), -2.2, 0.24, 0.24, 1.5, C.wood, { rx: HALF, seg: 8 }); if (lv > 2) m.tree(2.5, -2.2, 3.2, 'pine'); },
  mushroom(m, lv) {
    for (let i = 0; i < Math.min(3, lv + 1); i++) { const x = -2 + i * 2; m.cyl(x, Y - 0.75, -1.9, 0.85, 0.85, 2.1, m.wall(pick(i, C.sage, C.kraft, C.sage)), { rx: HALF, glow: MARK.lantern }).cyl(x, Y - 0.05, -0.82, 0.38, 0.38, 0.06, C.dark, { rx: HALF }); }
    m.cut('mushroom', 2.4, Y, -1.8, 1.5 + lv * 0.4);
  },
  pasture(m, lv) { m.walls(-1.7, Y, -2.2, 2.3, 1.4, 1.5, C.white).gable(-1.7, Y + 1.4, -2.2, 2.7, 1, 1.9, C.white, C.red).box(-1.7, Y, -1.42, 1, 1, 0.1, C.red); fence(m, -2.9, 2.9, 2.85, C.wood); for (let i = 0; i < lv + 1; i++) m.cyl(0.6 + i * 0.75, Y, -2.2, 0.4, 0.4, 0.7, C.yellow, { rz: HALF, seg: 10 }); if (lv > 2) m.tree(2.4, -1.6, 2.4); },
  greenhouse(m, lv) {
    const h = 2 + lv * 0.25, w = 5.8, rib = m.trim(C.white);
    m.box(0, Y, -0.1, w, 0.35, 5.4, m.wall(C.brick));
    for (let i = 0; i <= 4; i++) { const x = (i / 4 - 0.5) * w; for (const z of [-2.75, 2.55]) m.box(x, Y, z, 0.12, h, 0.12, rib); for (const q of [-1, 1]) m.box(x, Y + h + 0.6, -0.1 + q * 1.33, 0.1, 0.1, 2.95, rib, { rx: q * 0.44 }); }
    for (const [y, z] of [[h, -2.75], [h, 2.55], [h + 1.25, -0.1], [h * 0.55, -2.75]]) m.box(0, Y + y, z, w, 0.12, 0.12, rib);
    m.box(0, Y + 0.3, -2.8, w, h - 0.3, 0.06, C.glass, { glow: 0.5 });
    if (lv > 1) for (const x of [-1.5, 1.5]) m.cyl(x, Y + h + 0.7, -0.1, 0.12, 0.5, 0.35, '#fff2c4', { glow: lv > 2 ? 1 : 0.4, seg: 8 });
    if (lv > 2) m.cut('star', 0, Y + h + 1.3, -0.1, 0.8);
  },
  crabber(m, lv) {
    m.walls(-0.9, Y, -1.1, 3.8, 1.9, 3, C.red).gable(-0.9, Y + 1.9, -1.1, 4.2, 1.5, 3.4, C.red, C.slate, true).door(-1.9, Y, 0.4, C.white, 1.2, 1.4).win(-0.1, Y + 1.1, 0.4, 0.95, 0.8, 0, { lit: true }).sign('crabber', -0.9, Y + 1.85, 0.62, 0.9, { most: 3 }).cut('crab', -0.9, Y + 3.4, -0.2, 1.1 + lv * 0.15);
    // Pots, stacked as high as anybody dares.
    for (let i = 0; i < 4 + lv * 3; i++) trap(m, 1.55 + (i % 2) * 1.05, Y + Math.floor(i / 4) * 0.46, -2.2 + (Math.floor(i / 2) % 2) * 0.95); for (let i = 0; i < 1 + lv; i++) trap(m, -2.5 + i * 1.05, Y, 2.1);
    for (const [i, x] of [1.4, 1.9, 2.4].entries()) m.cyl(x, Y, 1.6 + (i % 2) * 0.3, 0.17, 0.17, 0.5, pick(i, C.orange, C.white, C.yellow), { seg: 8 }).cyl(x, Y + 0.5, 1.6 + (i % 2) * 0.3, 0.05, 0.05, 0.45, C.dark, { seg: 6 });
    if (lv > 2) m.cut('star', 0.9, Y + 3.2, -0.4, 0.75);
  },
  dock(m, lv) {
    m.walls(-0.9, Y, -1.1, 3.8, 2, 3, C.teal).gable(-0.9, Y + 2, -1.1, 4.2, 1.3, 3.4, C.teal, C.navy, true).door(-1.9, Y, 0.4, C.navy, 1.3, 1.5).win(-0.1, Y + 1.15, 0.4, 0.95, 0.8, 0, { lit: true }).sign('dock', -0.9, Y + 1.95, 0.62, 0.9, { most: 3 });
    m.cut('fish', -0.9, Y + 3.35, -0.2, 0.9 + lv * 0.2);
    // Nets hung up to dry.
    for (const x of [1.45, 2.9]) m.box(x, Y, -1.9, 0.1, 1.9, 0.1, C.wood); m.box(2.17, Y + 1.8, -1.9, 1.6, 0.09, 0.09, C.wood); for (let i = 0; i < 5; i++) m.box(1.62 + i * 0.28, Y + 0.45, -1.88, 0.05, 1.35, 0.04, '#d9cba6', { plain: true }).box(2.17, Y + 0.5 + i * 0.28, -1.88, 1.35, 0.05, 0.04, '#d9cba6', { plain: true });
    crates(m, 1.5, -0.5, 1 + lv); for (let i = 0; i < 1 + lv; i++) m.box(1.5 + (i % 2) * 0.95, Y + (i > 1 ? 0.42 : 0), 1.5, 0.82, 0.38, 0.62, C.white).box(1.5 + (i % 2) * 0.95, Y + 0.36 + (i > 1 ? 0.42 : 0), 1.5, 0.66, 0.06, 0.46, '#8fb9cc', { plain: true });
    for (const [i, x] of [-2.5, -2, -1.5].entries()) m.ball(x, Y + 0.26, 1.7 + (i % 2) * 0.3, 0.27, pick(i, C.red, C.white, C.orange)); m.cyl(-0.4, Y, 2, 0.42, 0.42, 0.16, C.kraft, { seg: 12 }).cyl(-0.4, Y + 0.16, 2, 0.32, 0.32, 0.12, '#b98f5c', { seg: 12 });
    if (lv > 1) m.box(-3, Y, -2.7, 0.1, 4.2 + lv * 0.5, 0.1, C.white).shape([[0, 0], [1, -0.3], [0, -0.6]], -2.95, Y + 4.1 + lv * 0.5, -2.7, 0.05, C.red);
  },
  vineyard(m, lv) { m.walls(-1.5, Y, -2.2, 2.6, 1.6, 1.6, C.cream).gable(-1.5, Y + 1.6, -2.2, 3, 0.8, 2, C.cream, C.brick, true).door(-1.5, Y, -1.4, C.plum, 0.7, 1.15).win(-2.4, Y + 0.95, -1.4, 0.5, 0.6).win(-0.6, Y + 0.95, -1.4, 0.5, 0.6); for (let i = 0; i < lv + 1; i++) m.cyl(0.7 + i * 0.65, Y, -2.2, 0.27, 0.27, 0.75, C.wood, { seg: 10 }); for (let i = 1; i < lv; i++) m.cut('tree', -2.9 + i * 0.1, Y, -2.6, 2 + i); },

  // ---- factories
  mill(m, lv) { works(m, 'mill', C.wood, C.green, lv, { stacks: 0 }); for (let i = 0; i < 4 + lv; i++) m.cyl(0.6 + (i % 4) * 0.52 + (i > 3 ? 0.26 : 0), Y + (i > 3 ? 0.42 : 0), 2.2, 0.25, 0.25, 1.3, C.kraft, { rx: HALF, seg: 8 }); },
  leather(m, lv) { works(m, 'leather', C.peach, '#9c6a48', lv); for (const x of [1, 2.2]) m.box(x, Y, 2.3, 0.08, 1.3, 0.08, C.dark).box(x + 0.3, Y + 0.35, 2.3, 0.75, 0.85, 0.05, '#9c6a48'); },
  compost(m, lv) { works(m, 'compost', C.sage, '#7d8a5a', lv, { stacks: 0 }); for (let i = 0; i < 2 + lv; i++) m.cyl(0.5 + (i % 3) * 1, Y, 2 + (i > 2 ? 0.7 : 0), 0.05, 0.65, 0.75, '#7a5a40', { seg: 7 }); },
  textile(m, lv) { works(m, 'textile', C.brick, C.slate, lv); bunting(m, 1.9, 2.4, 5); for (const x of [-2.6, 2.6]) m.box(x, Y, 2.4, 0.1, 1.9, 0.1, C.white); },
  // Shallow pans of sea water, each a bit drier than the last, and the salt heaped up beside them.
  saltworks(m, lv) {
    m.box(0, Y, 0, 6.1, 0.05, 6, '#e6cf9e', { plain: true });
    const pans = ['#9fd4de', '#bfe3e4', '#f2c3c9', '#f7dfe0', '#ffffff', '#f4f8fa'];
    for (let i = 0; i < 6; i++) { const x = -1.95 + (i % 3) * 1.95, z = 0.25 + Math.floor(i / 3) * 1.75; m.box(x, Y, z, 1.85, 0.16, 1.62, C.sand).box(x, Y + 0.06, z, 1.6, 0.12, 1.37, pans[i], { plain: true, glow: i < 2 ? MARK.water : 0 }); }
    for (let i = 0; i < 2 + lv * 2; i++) { const back = i > 3, x = back ? 0.55 + (i - 4) * 0.75 : -0.1 + i * 0.85, r = 0.46 + (i % 3) * 0.06; m.cyl(x, Y, back ? -2.5 : -1.6 + (i % 2) * 0.12, 0.03, r, r * 1.35, i % 2 ? '#ffffff' : '#f1f5f8', { seg: 9 }); }
    m.walls(-1.95, Y, -1.9, 2, 1.5, 1.7, C.cream).gable(-1.95, Y + 1.5, -1.9, 2.4, 0.95, 2.1, C.cream, C.blue).door(-1.95, Y, -1.05, C.blue, 0.7, 1.1).sign('saltworks', -1.95, Y + 1.4, -0.98, 0.75, { most: 1.9 });
    // A little windmill does the pumping.
    const h = 2.6 + lv * 0.5, x = 2.45, z = -2.35; m.cyl(x, Y, z, 0.1, 0.28, h, C.wood, { seg: 6 }); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; m.box(x + Math.cos(a) * 0.5, Y + h + Math.sin(a) * 0.5 - 0.13, z + 0.16, 0.85, 0.26, 0.04, i % 2 ? C.white : C.blue, { rz: a, plain: true }); } m.ball(x, Y + h, z + 0.2, 0.13, C.red);
    // A rake, left where somebody had had enough.
    m.box(-0.9, Y + 0.28, 1.1, 0.07, 0.06, 1.9, C.wood, { ry: 0.5, plain: true }).box(-1.35, Y + 0.26, 0.28, 0.9, 0.08, 0.1, C.wood, { ry: 0.5, plain: true });
    if (lv > 2) m.cut('star', -1.95, Y + 2.55, -1.1, 0.75);
  },
  cannery(m, lv) {
    works(m, 'cannery', C.glass, C.teal, lv);
    // A tin as big as a shed, so nobody has to ask what they make.
    m.cyl(-1.7, Y, 2.15, 0.62, 0.62, 1.15, C.metal, { seg: 16 }).cyl(-1.7, Y + 0.22, 2.15, 0.65, 0.65, 0.7, C.red, { seg: 16 }).cyl(-1.7, Y + 1.15, 2.15, 0.56, 0.56, 0.06, '#e3eaee', { seg: 16 }).cut('fish', -1.7, Y + 0.33, 2.84, 0.5);
    for (let i = 0; i < 3 + lv; i++) m.cyl(0.9 + (i % 3) * 0.72 + (i > 2 ? 0.36 : 0), Y + (i > 2 ? 0.42 : 0), 2.25, 0.3, 0.3, 0.42, pick(i, C.metal, C.yellow, C.red), { seg: 12 });
  },
  // A way into a heap of rock, and a wheel that winds things up out of it. `v` is what they are digging for.
  mine(m, lv, v) {
    const ore = pick(v, '#aaa6b0', '#d27a3e', '#3fc2ae'), lump = (x: number, y: number, z: number, r: number, c: string) => m.cyl(x, y, z, r * 0.55, r, r * 1.1, c, { seg: 5 });
    for (const [x, z, r, h] of [[-1.5, -1.5, 1.7, 2.5], [0.2, -1.9, 1.5, 2], [-2.3, -0.3, 0.9, 1.1], [-0.1, -0.6, 0.9, 1.3]]) m.cyl(x, Y, z, r * 0.45, r, h, pick(Math.round(r * 10), '#8c8894', '#9d98a2', '#817c8a'), { seg: 7 });
    m.box(-1.2, Y, -0.05, 1.5, 1.6, 0.5, C.dark); for (const q of [-1.95, -0.45]) m.box(q, Y, 0.28, 0.22, 1.75, 0.22, C.wood); m.box(-1.2, Y + 1.7, 0.28, 2, 0.24, 0.26, C.wood).sign('mine', -1.2, Y + 1.95, 0.42, 0.8, { most: 2.2 }).ball(-0.25, Y + 1.5, 0.45, 0.13, '#fff2c4', 1.2);
    // Rails, and trucks heaped with it.
    for (const q of [-1.5, -0.9]) m.box(q, Y, 1.6, 0.08, 0.1, 2.6, C.metal, { plain: true }); for (let i = 0; i < 6; i++) m.box(-1.2, Y, 0.55 + i * 0.44, 0.95, 0.05, 0.14, C.wood, { plain: true });
    for (let i = 0; i < Math.min(2, lv); i++) { const z = 2.1 - i * 1.15; m.box(-1.2, Y + 0.18, z, 0.95, 0.5, 0.85, C.red); for (const [a, b, r] of [[-0.2, 0.1, 0.34], [0.2, -0.1, 0.32], [0, 0.2, 0.26]]) lump(-1.2 + a, Y + 0.6, z + b, r, ore); }
    // The winding tower.
    const h = 3.1 + lv * 0.5, t = 1.9; for (const a of [-0.55, 0.55]) for (const b of [-1, 1]) m.box(t + a * 0.75, Y, -1.3 + b * 0.45, 0.14, h, 0.14, C.wood, { rz: -a * 0.14 }); for (const y of [0.35, 0.68]) m.box(t, Y + h * y, -1.3, 1.1, 0.12, 1, C.wood);
    m.put(new T.TorusGeometry(0.5, 0.09, 6, 16).translate(t, Y + h + 0.3, -1.3), C.dark).box(t, Y + h + 0.25, -1.3, 0.9, 0.08, 0.08, C.dark, { plain: true }).box(t, Y + h - 0.15, -1.3, 0.08, 0.9, 0.08, C.dark, { plain: true });
    m.walls(t, Y, -1.3, 1.7, 1.2, 1.5, C.brick).gable(t, Y + 1.2, -1.3, 2, 0.6, 1.8, C.brick, C.slate, true).door(t, Y, -0.55, C.dark, 0.6, 0.9);
    for (let i = 0; i < 2 + lv * 2; i++) lump(0.9 + (i % 3) * 0.72, Y + (i > 2 ? 0.4 : 0), 1.3 + (i % 2) * 0.55 - (i > 2 ? 0.1 : 0), 0.45, ore);
    if (v === 2) m.cut('gem', 1.6, Y + 0.85, 1.75, 0.75); if (lv > 2) m.cut('star', t, Y + h + 0.85, -1.3, 0.75);
  },
  gnomery(m, lv) {
    works(m, 'gnomery', C.sage, C.red, lv, { stacks: 0 });
    for (let i = 0; i < 3 + lv; i++) m.cut('gnome', -0.1 + i * (2.9 / (2 + lv)), Y, 2 + (i % 2) * 0.55, 0.95 + (i % 3) * 0.12); m.cut('gnome', 0, Y + 3.25, -0.6, 1.3 + lv * 0.15);
  },
  smith(m, lv) {
    works(m, 'smith', C.brick, '#a8552a', lv, { stacks: 1 });
    // The pot is real. Nobody has a big enough stove.
    m.cyl(1.5, Y, 2, 0.9, 0.78, 1, '#d27a3e', { seg: 16 }).cyl(1.5, Y + 1, 2, 0.95, 0.95, 0.12, '#b9652f', { seg: 16 }).cyl(1.5, Y + 1.09, 2, 0.78, 0.78, 0.05, '#6d3616', { seg: 16 }).box(2.6, Y + 0.75, 2, 0.9, 0.14, 0.2, C.dark);
    for (let i = 0; i < 1 + lv; i++) m.cyl(-2.6 + i * 0.68, Y, 2.35, 0.28, 0.24, 0.42, i % 2 ? '#e08c50' : '#c9703a', { seg: 12 });
  },
  winery(m, lv) { m.walls(-0.4, Y, -0.9, 4.8, 2.6, 3.8, C.cream).gable(-0.4, Y + 2.6, -0.9, 5.3, 1.5, 4.2, C.cream, C.plum, true).door(-0.4, Y, 1, C.plum, 1.3, 1.6).sign('winery', -0.4, Y + 1.75, 1.12, 0.8, { most: 3 }); for (const x of [-2.1, 1.3]) m.win(x, Y + 1.2, 1, 0.8, 1); for (let i = 0; i < lv + 1; i++) m.cyl(2.5, Y, -2.3 + i * 1.15, 0.5, 0.5, 2.4, C.metal).dome(2.5, Y + 2.4, -2.3 + i * 1.15, 0.5, C.metal, 0.6); for (let i = 0; i < 3; i++) m.cyl(-2.4 + i * 0.75, Y, 2.3, 0.3, 0.3, 0.8, C.wood, { seg: 10 }); },

  // ---- food and shops
  stand(m, lv) {
    const w = 3 + lv * 0.7; for (const x of [-w / 2, w / 2]) for (const z of [-1.2, 0.5]) m.box(x, Y, z, 0.14, 2, 0.14, C.white);
    m.awning(0, Y + 2, -1.3, w + 0.5, C.green, C.white, 2.4).box(0, Y, 0.5, w, 0.85, 0.7, m.wall(C.wood)).box(0, Y, -1.25, w, 1.9, 0.1, C.cream, { glow: MARK.lantern });
    ['strawberry', 'corn', 'pumpkin', 'carrot', 'melon'].slice(0, 3 + (lv > 1 ? 2 : 0)).forEach((g, i, a) => m.ball(((i + 0.5) / a.length - 0.5) * (w - 0.3), Y + 0.92, 0.5, 0.24, GOOD_COLOR[g as Good]).ball(((i + 0.5) / a.length - 0.5) * (w - 0.3) + 0.24, Y + 0.9, 0.68, 0.18, GOOD_COLOR[g as Good]));
    m.sign('stand', 0, Y + 2.25, -0.2, 0.95); crates(m, -2.7, 1.9, 1 + lv); m.cut('flowers', 2.2, Y, 2.2, 0.7); if (lv > 2) m.cut('pumpkin', 2.5, Y, -1, 2);
  },
  diner(m, lv) {
    const s = shop(m, 'diner', C.cream, C.teal, { w: 5.2, awning: C.red });
    if (lv > 1) { tower(m, 0, -1.1, 4.4, 2.8, 1, 1.7, C.cream, C.red, 3, s.roof); m.awning(0, s.roof + 1.4, 0.3, 4.4, C.teal); }
    const top = s.roof + (lv > 1 ? 2.08 : 0); chimney(m, 1.7, top, -1.6, 0.9);
    m.cyl(-1.4, top, -1.1, 0.09, 0.09, 0.7, C.dark, { seg: 6 }).cyl(-1.4, top + 0.6, -1.1, 0.95, 0.6, 0.35, C.white).cyl(-1.4, top + 0.95, -1.1, 0.7, 0.85, 0.3, C.orange).ball(-1.4, top + 1.3, -1.1, 0.16, C.red);
    parasol(m, -2, 2.3, C.teal); parasol(m, 2, 2.3, C.yellow); if (lv > 2) parasol(m, 0.1, 2.5, C.red);
  },
  bakery(m, lv) {
    const s = shop(m, 'bakery', C.kraft, C.cream, { w: 4.8, h: 2.3, awning: C.orange });
    if (lv > 1) tower(m, 0, -1, 4, 2.8, 1, 1.5, tint(C.kraft, 0.06), C.cream, 3, s.roof);
    const y = s.roof + (lv > 1 ? 1.88 : 0); chimney(m, 1.6, y, -1.7, 1.1); m.cut('smoke', 1.8, y + 1.3, -1.7, 1.3, { sway: 0.16 });
    // A loaf on the roof, scored along the top.
    m.cyl(-0.4, y - 0.42, -0.8, 0.62, 0.62, 2, '#c98a4b', { rz: HALF, seg: 12 }); for (const x of [-1, -0.4, 0.2]) m.box(x, y + 1.16, -0.8, 0.16, 0.06, 0.7, C.cream, { ry: 0.4, plain: true }); for (const x of [-1.4, 0.6]) m.ball(x, y + 0.58, -0.8, 0.6, '#c98a4b');
    crates(m, -2.7, 2.2, 1 + lv); m.cut('wheat', 1.9, Y, 2.4, 0.9).cut('wheat', 2.5, Y, 2.3, 0.8); if (lv > 2) parasol(m, 1.1, 2.6, C.orange);
  },
  skatepark(m, lv) {
    const ramp = (x: number, z: number, d: number, q: number, h: number) => { const arc = Array.from({ length: 7 }, (_, i): [number, number] => { const a = (i / 6) * HALF; return [q * (0.35 + 1.25 * (1 - Math.sin(a))), h * (1 - Math.cos(a))]; }); m.shape([[0, 0], ...arc, [0, h]], x, Y + 0.06, z, d, C.metal).box(x + q * 0.36, Y + 0.02 + h, z, 0.1, 0.08, d, m.trim(C.red), { plain: true }); };
    m.box(0, Y, 0, 6, 0.06, 5.8, '#d5dae0'); ramp(-2.9, 0.2, 3.4, 1, 1.25 + lv * 0.15); ramp(2.9, 0.2, 3.4, -1, 1.25 + lv * 0.15);
    m.shape([[-1, 0], [-0.45, 0.5], [0.45, 0.5], [1, 0]], 0, Y + 0.06, 0.1, 1.3, C.teal).box(0, Y + 0.45, 1.9, 1.7, 0.08, 0.08, C.yellow, { plain: true }); for (const x of [-0.7, 0.7]) m.box(x, Y, 1.9, 0.08, 0.5, 0.08, C.dark);
    m.box(0, Y, -2.6, 5.2, 1.5, 0.2, m.wall(C.plum)); if (lv < 3) m.sign('skatepark', 0, Y + 1.5, -2.5, 1); [C.yellow, C.teal, C.pink, C.orange].forEach((c, i) => m.ball(-1.9 + i * 1.25, Y + 0.75, -2.5, 0.32, c)); m.cut('star', 0, Y + 0.3, -2.42, 0.9);
    if (lv > 1) { ramp(-2.4, -1.95, 0.8, 1, 0.9); ramp(2.4, -1.95, 0.8, -1, 0.9); m.box(-2.2, Y, 2.6, 1.1, 0.4, 0.4, C.wood); m.box(2.2, Y, 2.6, 1.1, 0.4, 0.4, C.wood); }
    if (lv > 2) canopy(m, 'skatepark', C.plum, C.white, 3.1);
  },
  putt(m, lv) {
    // Each hole is a strip of felt with a raised edge, a cup and a flag.
    const hole = (x: number, z: number, w: number, d: number, fx: number, fz: number, c: string) => m.box(x, Y, z, w + 0.24, 0.1, d + 0.24, C.white).box(x, Y + 0.05, z, w, 0.08, d, '#7cc07a', { plain: true }).cyl(fx, Y + 0.12, fz, 0.13, 0.13, 0.03, C.dark, { seg: 8 }).box(fx, Y + 0.12, fz, 0.05, 1.05, 0.05, C.white).shape([[0, 0], [0.5, -0.17], [0, -0.34]], fx, Y + 1.15, fz, 0.04, c);
    hole(-2.2, 1.1, 0.8, 2.9, -2.2, 0, C.red); hole(-0.2, 2.2, 2, 0.75, 0.5, 2.2, C.yellow); hole(2.2, 1.3, 0.8, 2.5, 2.2, 2.2, C.plum); hole(0, 0.2, 2.3, 1, 0.9, 0.2, C.orange);
    const x = -0.5, z = -1.5; m.cyl(x, Y, z, 0.75, 1.05, 2.3, C.cream, { seg: 8, glow: MARK.lantern }).cyl(x, Y + 2.3, z, 0.05, 0.95, 0.8, C.red, { seg: 8 }).door(x, Y, z + 0.92, C.teal, 0.6, 0.9);
    for (const a of [0.5, 0.5 + HALF]) m.box(x, Y + 2.2, z + 1.05, 3.1, 0.12, 0.06, C.wood, { rz: a, plain: true }); for (let i = 0; i < 4; i++) { const a = 0.5 + i * HALF; m.box(x + Math.cos(a) * 0.95, Y + 2.04 + Math.sin(a) * 0.95, z + 1.1, 1, 0.42, 0.04, pick(i, C.white, C.yellow), { rz: a, plain: true }); } m.ball(x, Y + 2.26, z + 1.12, 0.16, C.red);
    m.walls(2, Y, -1.9, 1.7, 1.3, 1.4, C.teal).gable(2, Y + 1.3, -1.9, 2, 0.6, 1.7, C.teal, C.white, true).win(2, Y + 0.75, -1.2, 1, 0.6, 0, { lit: true }); if (lv < 3) m.sign('putt', 1.75, Y + 1.75, -0.95, 0.75, { most: 2.6 });
    if (lv > 1) m.cyl(-2.5, Y, -2, 0.12, 0.75, 1.3, C.brick, { seg: 8 }).cut('flame', -2.5, Y + 1.15, -2, 0.7, { glow: 0.9 }).cut('flowers', 1.1, Y, 1.3, 0.55).cut('flowers', -1.1, Y, 1.3, 0.55);
    else m.tree(-2.5, -2.3, 2.6);
    if (lv > 2) canopy(m, 'putt', C.green, C.white, 3.6);
  },
  pool(m, lv) {
    m.box(0, Y, 0, 6.1, 0.04, 6, C.cream).box(0, Y, 0.7, 5.1, 0.1, 3, C.white).sheetAt(0, Y + 0.12, 0.7, 4.8, 2.7, lv > 2 ? '#86cdee' : '#ffffff', lv > 2 ? 0 : MARK.water); // indoor water never freezes
    for (const z of [0.25, 1.15]) for (let i = 0; i < 12; i++) m.box(-2.2 + i * 0.4, Y + 0.11, z, 0.24, 0.06, 0.08, i % 2 ? C.white : C.red, { plain: true });
    m.walls(-1.3, Y, -2.1, 3, 1.5, 1.4, C.teal).parapet(-1.3, Y + 1.5, -2.1, 3, 1.4, C.white).door(-0.6, Y, -1.4, C.navy, 0.6, 1.1).win(-1.9, Y + 0.85, -1.4, 1, 0.55, 0, { lit: true }); if (lv < 3) m.sign('pool', -1.3, Y + 1.85, -1.5, 0.95, { most: 2.8 });
    // The slide: a ladder, a platform and a chute into the deep end.
    const h = 1.3 + lv * 0.35; for (const x of [1.45, 2.15]) for (const z of [-2.4, -1.8]) m.box(x, Y, z, 0.1, h, 0.1, C.white); m.box(1.8, Y + h, -2.1, 0.9, 0.1, 0.8, C.yellow); m.box(1.8, Y + h / 2 + 0.05, -0.75, 0.6, 0.1, Math.hypot(2, h - 0.2), C.red, { rx: Math.atan2(h - 0.2, 2) }); for (const q of [-0.32, 0.32]) m.box(1.8 + q, Y + h / 2 - 0.02, -0.75, 0.06, 0.28, Math.hypot(2, h - 0.2), C.yellow, { rx: Math.atan2(h - 0.2, 2), plain: true });
    for (let i = 0; i < 1 + lv; i++) m.box(-2.4 + i * 1.5, Y + 0.12, 2.65, 0.95, 0.1, 0.42, pick(i, C.pink, C.yellow, C.blue, C.orange)).box(-2.8 + i * 1.5, Y + 0.18, 2.65, 0.1, 0.36, 0.42, C.white);
    if (lv > 1) { parasol(m, -2.75, -0.95, C.red); parasol(m, 2.75, -0.95, C.yellow); }
    if (lv > 2) canopy(m, 'pool', C.blue, C.white, 3.3);
  },
  solar(m, lv) {
    m.box(0, Y, 0, 6, 0.03, 5.9, '#b5cf8a');
    const rows = lv < 2 ? [-1.5, 0.9] : [-2, 0, 2];
    for (const z of rows) for (const x of [-1.95, 0, 1.95]) {
      if (lv < 3 && z === rows[rows.length - 1] && x > 1) continue;
      m.box(x, Y, z - 0.3, 0.12, 0.95, 0.12, C.metal).box(x, Y + 0.72, z, 1.75, 0.07, 1.3, C.white, { rx: 0.6 }).box(x, Y + 0.78, z + 0.02, 1.6, 0.05, 1.16, '#3d5c9e', { rx: 0.6, plain: true });
      for (const q of [-0.4, 0, 0.4]) m.box(x + q, Y + 0.8, z + 0.03, 0.04, 0.05, 1.16, '#9db7e0', { rx: 0.6, plain: true });
    }
    if (lv < 3) m.walls(2.1, Y, rows[rows.length - 1] + 0.2, 1.1, 1, 0.9, C.cream).parapet(2.1, Y + 1, rows[rows.length - 1] + 0.2, 1.1, 0.9, C.yellow).cut('sun', 2.1, Y + 1.35, rows[rows.length - 1] + 0.3, 1, { glow: 0.4 });
    else m.cut('sun', -2.6, Y + 0.6, 2.85, 0.9, { glow: 0.4 });
  },
  // Mirrors all round, each turned to throw the sun at the top of the tower, which glows with it.
  suntower(m, lv) {
    m.box(0, Y, 0, 6.1, 0.04, 6, '#e3cb97', { plain: true });
    const z0 = -0.9, h = 4.6 + lv * 0.9; m.cyl(0, Y, z0, 0.42, 0.72, h, m.wall(C.cream), { seg: 12 }).cyl(0, Y + h * 0.45, z0, 0.6, 0.62, 0.22, m.trim(C.orange), { seg: 12 }).cyl(0, Y + h, z0, 0.6, 0.6, 0.95, '#fff0b8', { seg: 12, glow: 1.5 }).cyl(0, Y + h + 0.95, z0, 0.5, 0.68, 0.22, C.slate, { seg: 12 }).cyl(0, Y + h - 0.16, z0, 0.7, 0.55, 0.18, C.slate, { seg: 12 });
    for (const [r, n, from] of [[1.75, 7, 0], [2.65, 11, 0.3], ...(lv > 1 ? [[3.45, 15, 0.1]] : [])] as const) for (let i = 0; i < n; i++) {
      const a = ((i + from) / n) * Math.PI * 2, x = Math.sin(a) * r, z = z0 + 0.9 + Math.cos(a) * r; if (Math.abs(x) > 2.75 || Math.abs(z) > 2.75 || Math.hypot(x, z - z0) < 1.15) continue;
      const way = Math.atan2(-x, z0 - z); m.box(x, Y, z, 0.08, 0.4, 0.08, C.metal, { plain: true }).box(x, Y + 0.42, z, 0.72, 0.05, 0.6, C.white, { rx: 0.55, ry: way }).box(x, Y + 0.46, z, 0.62, 0.05, 0.5, i % 3 ? '#a8d8ef' : '#d5eefa', { rx: 0.55, ry: way, plain: true });
    }
    if (lv > 2) for (const q of [-1, 1]) m.cyl(q * 1.1, Y, z0 - 1.5, 0.5, 0.5, 1.1, C.white, { seg: 12 }).cyl(q * 1.1, Y + 1.1, z0 - 1.5, 0.3, 0.52, 0.25, m.trim(C.orange), { seg: 12 });
  },
  wind(m, lv, v) {
    m.box(0, Y, 0, 0.7, 0.03, 5.9, C.sand, { plain: true });
    for (const [x, z, h] of TURBINES.slice(0, 1 + lv)) {
      m.cyl(x, Y, z, 0.5, 0.6, 0.2, C.metal).cyl(x, Y + 0.2, z, 0.1, 0.22, h - 0.2, C.white, { seg: 10 }).box(x, Y + h - 0.16, z - 0.05, 0.3, 0.32, 0.75, C.white);
      // On the map the blades turn, so they are drawn apart.
      if (v < 3) { const at = [x, Y + h, z + 0.42] as const; for (let i = 0; i < 3; i++) { const a = HALF + (i * Math.PI * 2) / 3; m.box(at[0] + Math.cos(a) * 0.75, at[1] + Math.sin(a) * 0.75 - 0.12, at[2], 1.4, 0.24, 0.05, C.white, { rz: a, plain: true }); } m.ball(at[0], at[1], at[2], 0.17, C.yellow); }
    }
    m.cut('flowers', 1, Y, 0.4, 0.5).cut('bush', -0.9, Y, -0.6, 0.7).cut('flowers', -0.8, Y, 2.5, 0.5);
  },
  water(m, lv) {
    const tub = (x: number, z: number, r: number) => m.cyl(x, Y, z, r, r, 0.7, C.white, { seg: 20 }).cyl(x, Y + 0.68, z, r - 0.18, r - 0.18, 0.05, '#7cc4e4', { seg: 20 }).box(x, Y + 0.78, z, r * 1.9, 0.1, 0.16, C.metal).cyl(x, Y + 0.7, z, 0.16, 0.16, 0.4, C.blue, { seg: 8 });
    m.box(0, Y, 0, 6, 0.03, 5.9, '#d5dae0'); tub(-1.55, 1.25, 1.3); tub(1.55, 1.25, 1.3); m.cyl(0, Y + 0.1, 1.25, 0.16, 0.16, 0.7, C.teal, { rz: HALF, seg: 8 });
    m.walls(-1, Y, -1.9, 3.6, 1.7, 1.7, C.blue).parapet(-1, Y + 1.7, -1.9, 3.6, 1.7, C.white).door(-2, Y, -1.05, C.white, 0.7, 1.2).win(-0.9, Y + 0.95, -1.05, 0.9, 0.7, 0, { lit: true }).win(0.2, Y + 0.95, -1.05, 0.9, 0.7, 0, { lit: true }).sign('water', -1, Y + 1.95, -1, 0.95, { most: 3.4 });
    const h = 1.6 + lv * 0.6; for (const [a, b] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) m.box(2.05 + a, Y, -1.8 + b, 0.12, h, 0.12, C.metal); m.cyl(2.05, Y + h, -1.8, 0.95, 0.75, 1.1, C.white, { seg: 14 }).cyl(2.05, Y + h + 0.35, -1.8, 0.92, 0.88, 0.3, C.blue, { seg: 14 }).cyl(2.05, Y + h + 1.1, -1.8, 0.05, 1.05, 0.5, C.blue, { seg: 14 });
    if (lv > 1) for (const z of [-0.55, -0.2]) m.cyl(0.2, Y + 0.2 - 2.6, z, 0.12, 0.12, 5.2, C.teal, { rz: HALF, seg: 8 });
    if (lv > 2) { m.box(-1, Y + 2.08, -1.9, 3, 0.1, 1.2, '#93c06a', { plain: true }); for (const x of [-2, -1, 0]) m.cut('bush', x, Y + 2.1, -1.7, 0.65); }
  },
  statue(m, lv, v) {
    const bronze = pick(v, '#7fb3a0', '#b98d4e', '#9aa3b5'), h = 0.9 + lv * 0.3, k = 1 + (lv - 1) * 0.12, y = Y + h + 0.42;
    m.cyl(0, Y, 0, 2.5, 2.6, 0.12, C.cream, { seg: 20 }).cyl(0, Y + 0.12, 0, 1.6, 1.75, 0.18, C.white, { seg: 16 }).box(0, Y + 0.3, 0, 1.5, h, 1.5, C.white).box(0, Y + 0.3 + h, 0, 1.75, 0.14, 1.75, C.cream).box(0, Y + 0.3 + h * 0.35, 0.77, 0.9, 0.4, 0.05, bronze);
    for (const x of [-0.17, 0.17]) m.box(x * k, y, 0, 0.24 * k, 0.75 * k, 0.28 * k, bronze); m.cyl(0, y + 0.7 * k, 0, 0.3 * k, 0.48 * k, 0.95 * k, bronze, { seg: 9 }).ball(0, y + 1.95 * k, 0, 0.32 * k, bronze).cyl(0, y + 2.12 * k, 0, 0.42 * k, 0.42 * k, 0.07, bronze, { seg: 12 }).cyl(0, y + 2.15 * k, 0, 0.22 * k, 0.25 * k, 0.28 * k, bronze, { seg: 10 });
    m.box(0.52 * k, y + 1.35 * k, 0, 0.17, 0.95 * k, 0.17, bronze, { rz: -0.55 }).box(-0.42 * k, y + 0.8 * k, 0.1, 0.17, 0.75 * k, 0.17, bronze, { rz: -0.25 }); m.cut('star', 0.85 * k, y + 2.1 * k, 0.05, 0.6, { glow: lv > 2 ? 1 : 0.2 });
    for (const [x, z] of [[-2, 1.5], [2, 1.5], [-2.1, -1.4], [2.1, -1.4]].slice(0, 2 + (lv > 1 ? 2 : 0))) m.cut('flowers', x, Y + 0.1, z, 0.65); m.tree(-2.6, -2.6, 2.5).tree(2.6, -2.6, 2.6, 'tree2');
    if (lv > 1) for (const x of [-1.9, 1.9]) m.box(x, Y + 0.45, 2.5, 1, 0.1, 0.4, C.wood).box(x, Y + 0.1, 2.5, 0.8, 0.35, 0.25, C.dark);
  },
  monument(m, lv) {
    [2.9, 2.35, 1.8].forEach((r, i) => m.box(0, Y + i * 0.32, -0.3, r * 2, 0.32, r * 2, i % 2 ? C.white : C.cream));
    const y = Y + 0.96, h = 4 + lv * 0.9; m.box(0, y, -0.3, 2.3, 1.1, 2.3, C.white).parapet(0, y + 1.1, -0.3, 2.1, 2.1, C.yellow).shape([[-0.75, 0], [0.75, 0], [0.42, h], [0, h + 0.8], [-0.42, h]], 0, y + 1.45, -0.3, 1, C.cream).shape([[-0.5, 0], [0.5, 0], [0.26, h - 0.5], [-0.26, h - 0.5]], 0, y + 1.7, 0.24, 0.05, C.white);
    m.cut('star', 0, y + h + 1.9, -0.25, 1.5, { glow: 1 }).door(0, y, 0.88, C.yellow, 0.7, 0.9);
    for (const x of [-2.05, 2.05]) for (const z of lv > 1 ? [-2.2, 1.55] : [1.55]) m.cyl(x, Y + 0.64, z, 0.2, 0.26, 1.9, C.white, { seg: 10 }).ball(x, Y + 2.75, z, 0.32, lv > 2 ? '#ffe2a0' : C.yellow, lv > 2 ? 1 : 0);
    if (lv > 1) bunting(m, Y + 2.5, 1.6, 3.9); if (lv > 2) { m.bulbs(0, y + 1.6, 0.95, 2.2, 7); for (const x of [-1, 1]) m.cyl(x * 1.5, Y + 0.96, 0.4, 0.3, 0.2, 0.3, C.dark, { seg: 8 }).cyl(x * 1.5, Y + 1.26, 0.4, 0.26, 0.26, 0.05, '#fff2c4', { seg: 8, glow: 1.3 }); }
    m.cut('flowers', -2.5, Y + 0.05, 2.85, 0.55).cut('flowers', 2.5, Y + 0.05, 2.85, 0.55);
  },
  records(m, lv) {
    const s = shop(m, 'records', C.navy, C.yellow, { w: 4.6, h: 2.3, awning: C.red });
    if (lv > 1) tower(m, 0, -1, 3.8, 2.8, lv - 1, 1.5, tint(C.navy, 0.07), C.yellow, 3, s.roof);
    // A record as tall as a person, on a stand.
    const y = s.roof + (lv > 1 ? (lv - 1) * 1.5 + 0.38 : 0), r = 1.25; m.box(0, y, -0.7, 1.4, 0.3, 0.6, C.wood);
    for (const [k, c, d] of [[1, C.dark, 0.14], [0.72, '#5d6078', 0.17], [0.66, C.dark, 0.19], [0.4, C.red, 0.22], [0.08, C.white, 0.26]] as const) m.cyl(0, y + 0.2 + r - d / 2, -0.7, r * k, r * k, d, c, { rx: HALF, seg: 20 });
    m.cut('note', 1.8, y + 0.7, -0.5, 1.1, { sway: 0.1 }).cut('note', -1.8, y + 1.1, -0.5, 0.9, { sway: 0.12 });
    for (let i = 0; i < 1 + lv; i++) { const x = -2.4 + i * 0.85; m.box(x, Y, 2.3, 0.7, 0.55, 0.6, C.kraft); for (let k = 0; k < 4; k++) m.box(x - 0.22 + k * 0.15, Y + 0.3, 2.3, 0.06, 0.45, 0.48, pick(i + k, C.teal, C.pink, C.yellow, C.white), { plain: true }); }
  },
  karts(m, lv) {
    const ring = (a: number, b: number, c: string, y: number) => m.lay(() => m.shape(Array.from({ length: 28 }, (_, i): [number, number] => { const t = (i / 28) * Math.PI * 2; return [Math.cos(t) * a, Math.sin(t) * b - KART.z]; }), 0, 0, 0, 0.06, c), y);
    m.box(0, Y, 0, 6, 0.04, 5.9, '#93c06a'); ring(KART.x + 0.8, KART.d + 0.75, C.white, Y + 0.06); ring(KART.x + 0.68, KART.d + 0.63, C.road, Y + 0.1); ring(KART.x - 0.62, KART.d - 0.58, C.white, Y + 0.13); ring(KART.x - 0.74, KART.d - 0.7, '#93c06a', Y + 0.16);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) m.box(-0.2 + i * 0.2, Y + 0.13, KART.z + KART.d - 0.5 + k * 0.2, 0.2, 0.02, 0.2, (i + k) % 2 ? C.dark : C.white, { plain: true });
    for (let i = 0; i < 5; i++) m.cyl(-0.8 + i * 0.4, Y + 0.16, KART.z, 0.24, 0.24, 0.34, i % 2 ? C.white : C.dark, { seg: 9 });
    m.walls(-1.4, Y, -2.35, 2.9, 1.4, 1, C.red).parapet(-1.4, Y + 1.4, -2.35, 2.9, 1, C.white).door(-2.2, Y, -1.85, C.dark, 0.6, 1.1).win(-1, Y + 0.85, -1.85, 1.3, 0.6, 0, { lit: true }); if (lv < 3) m.sign('karts', -1.4, Y + 1.75, -1.8, 0.9, { most: 3 });
    for (let i = 0; i < 1 + lv; i++) for (let k = 0; k < 2; k++) m.cyl(0.9 + i * 0.52, Y + k * 0.24, -2.45, 0.24, 0.24, 0.24, pick(i + k, C.red, C.white, C.dark), { seg: 9 });
    if (lv > 1) { for (const x of [-2.75, 2.75]) m.box(x, Y, 2.65, 0.12, 2.1, 0.12, C.white); bunting(m, Y + 2.05, 2.65, 5.4); }
    if (lv > 2) canopy(m, 'karts', C.red, C.white, 3.2);
  },
  golf(m, lv) {
    const patch = (x: number, z: number, a: number, b: number, c: string, y: number, glow = 0, k = 3) => m.lay(() => m.shape(Array.from({ length: 22 }, (_, i): [number, number] => { const t = (i / 22) * Math.PI * 2, r = 1 + Math.sin(t * k + 1) * 0.08; return [x + Math.cos(t) * a * r, -z - Math.sin(t) * b * r]; }), 0, 0, 0, 0.05, c, { glow }), y);
    m.box(0, Y, 0, 6.1, 0.04, 6, '#7fb765'); patch(0.2, 0.9, 2.5, 1.35, '#9ad27f', Y + 0.06); patch(1.5, 0.7, 0.95, 0.8, '#b6e39a', Y + 0.1); patch(-0.4, 2.3, 0.7, 0.34, C.sand, Y + 0.12); patch(2.4, 2.2, 0.5, 0.36, C.sand, Y + 0.12); patch(-1.9, 0.5, 0.75, 0.55, '#ffffff', Y + 0.12, MARK.water, 2);
    m.cyl(1.5, Y + 0.14, 0.7, 0.12, 0.12, 0.03, C.dark, { seg: 8 }).box(1.5, Y + 0.14, 0.7, 0.05, 1.7, 0.05, C.white).shape([[0, 0], [0.8, -0.26], [0, -0.52]], 1.5, Y + 1.8, 0.7, 0.04, C.red);
    m.walls(-1.4, Y, -2, 2.9, 1.3 + lv * 0.15, 1.5, C.white).gable(-1.4, Y + 1.3 + lv * 0.15, -2, 3.2, 0.8, 1.8, C.white, C.green, true).door(-1.4, Y, -1.25, C.green, 0.7, 1.1); for (const x of [-2.35, -0.45]) m.win(x, Y + 0.85, -1.25, 0.7, 0.65, 0, { lit: true }); m.sign('golf', -1.4, Y + 1.5 + lv * 0.15, -0.95, 0.75, { most: 2.9 });
    m.tree(-2.7, 1.9, 2.4, 'pine').tree(2.75, -0.5, 2.6, 'pine'); if (lv < 3) m.tree(1.2, -2.5, 3, 'tree2').tree(2.4, -2.3, 2.7);
    if (lv > 1) { m.box(-1.2, Y + 0.18, 1.45, 0.9, 0.3, 0.5, C.white).box(-1.2, Y + 1.05, 1.45, 0.95, 0.07, 0.55, C.green); for (const x of [-1.6, -0.8]) m.box(x, Y + 0.4, 1.45, 0.05, 0.68, 0.4, C.dark); for (const x of [-1.5, -0.9]) for (const z of [1.2, 1.7]) m.cyl(x, Y + 0.08, z, 0.13, 0.13, 0.1, C.dark, { rx: HALF, seg: 8 }); m.cut('flowers', 0.6, Y, -1.1, 0.55); }
    if (lv > 2) { for (let i = 0; i < 4; i++) m.box(0.4 + i * 0.83, Y, -2.1, 0.09, 1.7, 1.5, C.wood); m.box(1.65, Y, -2.85, 2.6, 1.7, 0.1, C.cream, { glow: MARK.lantern }).box(1.65, Y + 1.7, -2, 2.9, 0.12, 1.9, C.green, { rx: 0.12 }).bulbs(1.65, Y + 1.6, -1.15, 2.6, 6); for (let i = 0; i < 3; i++) m.box(0.82 + i * 0.83, Y, -1.9, 0.6, 0.06, 0.9, '#7cc07a', { plain: true }); }
  },
  zoo(m, lv) {
    // Paths between the pens, with a gate at the front.
    m.box(0, Y, 0, 6.1, 0.03, 6, C.sand); const pen = (x: number, z: number, w: number, d: number, c: string) => { m.box(x, Y, z, w, 0.08, d, c, { plain: true }); for (let i = 0; i <= Math.round(w / 0.45); i++) m.box(x - w / 2 + (i * w) / Math.round(w / 0.45), Y, z + d / 2, 0.07, 0.55, 0.07, C.wood); for (const q of [0.22, 0.45]) m.box(x, Y + q, z + d / 2, w, 0.06, 0.05, C.wood); for (const q of [-1, 1]) m.box(x + (q * w) / 2, Y + 0.45, z, 0.05, 0.06, d, C.wood); };
    pen(-1.6, -1.7, 2.7, 2.3, '#93c06a'); m.cut('elephant', -1.7, Y + 0.08, -1.7, 1.75).tree(-2.6, -2.5, 2.5);
    if (lv < 3) { pen(1.6, -1.7, 2.6, 2.3, '#c7cf86'); m.cut('giraffe', 1.4, Y + 0.08, -1.7, 2.9).tree(2.5, -2.5, 2.8, 'tree2'); }
    else { m.box(1.6, Y, -1.7, 2.9, 0.4, 2.5, C.white).box(1.6, Y + 0.4, -1.7, 2.7, 2.1, 2.3, C.glass, { glow: 0.5 }).gable(1.6, Y + 2.5, -1.7, 2.9, 0.8, 2.6, C.glass, C.white, true); for (const x of [0.25, 1.15, 2.05, 2.95]) m.box(x, Y + 0.4, -0.53, 0.08, 2.1, 0.06, C.white); m.cut('giraffe', 1.5, Y + 0.15, -0.44, 2.35).cut('bush', 2.5, Y + 0.1, -0.42, 0.7); }
    if (lv > 1) { pen(-2, 0.75, 1.8, 1.2, '#dff0f6'); m.sheetAt(-2.3, Y + 0.1, 0.75, 0.9, 0.8, '#ffffff', MARK.water); for (const [x, z, h] of [[-1.7, 0.6, 0.75], [-1.35, 0.85, 0.65], [-2.5, 0.45, 0.6]]) m.cut('penguin', x, Y + 0.08, z, h); pen(2, 0.75, 1.8, 1.2, '#e3c98a'); m.cut('lion', 2, Y + 0.08, 0.7, 1.05); }
    else { m.cut('bush', -2.3, Y, 0.8, 0.8).cut('bush', 2.3, Y, 0.8, 0.8).cut('flowers', -1.5, Y, 1, 0.5); }
    for (const x of [-1.25, 1.25]) m.box(x, Y, 2.65, 0.45, 2.1, 0.45, m.wall(C.brick)).box(x, Y + 2.1, 2.65, 0.6, 0.14, 0.6, m.trim(C.cream)); m.box(0, Y + 1.85, 2.65, 2.2, 0.2, 0.25, C.wood).sign('zoo', 0, Y + 1.95, 2.8, 1); fence(m, -2.9, -1.6, 2.75, C.wood); fence(m, 1.6, 2.9, 2.75, C.wood);
  },
  sweets(m, lv) {
    const s = shop(m, 'sweets', C.pink, C.white, { w: 4.4, awning: C.plum });
    if (lv > 1) tower(m, 0, -1, 3.6, 2.8, 1, 1.6, '#f3c4cd', C.white, 3, s.roof);
    const y = s.roof + (lv > 1 ? 1.98 : 0); m.cyl(0, y, -1.1, 0.75, 0.12, 1.7, C.kraft, { seg: 8 }).ball(0, y + 1.9, -1.1, 0.85, C.pink).ball(0, y + 2.75, -1.1, 0.62, C.cream).ball(0, y + 3.4, -1.1, 0.2, C.red);
    parasol(m, -1.9, 2.3, C.pink); if (lv > 2) parasol(m, 1.9, 2.3, C.yellow); m.cut('flowers', 1, Y, 2.6, 0.6);
  },
  juice(m, lv) {
    const s = shop(m, 'juice', C.yellow, C.white, { w: 4.4, h: 2.2, awning: C.orange });
    if (lv > 1) tower(m, 0, -1, 3.6, 2.8, 1, 1.5, tint(C.yellow, 0.06), C.white, 3, s.roof);
    // A tall glass with a straw, and a slice of orange on the rim.
    const y = s.roof + (lv > 1 ? 1.88 : 0); m.cyl(0, y, -1, 0.8, 0.55, 1.5, '#f6982a', { glow: MARK.lantern }).cyl(0, y + 1.5, -1, 0.84, 0.81, 0.3, C.glass).cyl(0.25, y + 1.3, -1, 0.07, 0.07, 1.7, C.red, { rz: -0.3, seg: 6 });
    m.cyl(-0.75, y + 1.15, -0.95, 0.58, 0.58, 0.16, '#e57f0e', { rx: HALF, seg: 18 }).cyl(-0.75, y + 1.15, -0.87, 0.46, 0.46, 0.08, '#ffc46b', { rx: HALF, seg: 18 });
    crates(m, -2.7, 2.1, 1 + lv); for (const [x, z] of [[-2.8, 2], [-2.5, 2.2], [-2.05, 2.05], [-1.8, 2.25]]) m.ball(x, Y + 0.72, z, 0.19, '#f6982a');
    parasol(m, 1.9, 2.4, C.orange); if (lv > 2) parasol(m, 0.3, 2.6, C.yellow);
  },
  salad(m, lv) {
    const s = shop(m, 'salad', C.sage, C.white, { w: 4.8, h: 2.2, awning: C.green });
    if (lv > 1) tower(m, 0, -1, 4, 2.8, 1, 1.5, tint(C.sage, 0.06), C.white, 3, s.roof);
    // A wooden bowl, piled high.
    const y = s.roof + (lv > 1 ? 1.88 : 0); m.cyl(0, y, -1, 1.2, 0.6, 0.75, C.wood, { seg: 18 }).cyl(0, y + 0.72, -1, 1.1, 1.1, 0.08, '#5f9c46', { seg: 18 });
    ([[-0.6, 0.85, 0.3, 0.4, '#7cc05c'], [0.55, 0.85, 0.35, 0.38, '#8fce74'], [0, 0.85, -0.5, 0.5, '#6fb562'], [0, 1.1, 0.1, 0.45, '#9ad67e'], [-0.15, 0.9, 0.75, 0.24, C.red], [0.75, 0.95, -0.25, 0.25, C.orange], [-0.75, 0.95, -0.3, 0.24, C.yellow]] as const).forEach(([a, b, c, r, q]) => m.ball(a, y + b, -1 + c, r, q));
    for (const q of [-1, 1]) m.box(q * 0.75, y + 0.75, -1.2, 0.12, 1.5, 0.12, C.kraft, { rz: -q * 0.45 });
    hedge(m, [-2.5, 2.5], 2.3, 0.8); parasol(m, -1.4, 2.5, C.green); if (lv > 2) parasol(m, 1.4, 2.5, C.white);
  },
  pizza(m, lv) {
    const s = shop(m, 'pizza', '#e3b98c', C.cream, { w: 4.8, h: 2.3, awning: C.red });
    if (lv > 1) tower(m, 0, -1, 4, 2.8, 1, 1.5, '#ecc9a0', C.cream, 3, s.roof);
    // A whole pizza on its edge, so the street can see what's on it.
    const y = s.roof + (lv > 1 ? 1.88 : 0); pizza(m, 0, y + 1.3, -1, 1.4);
    const q = lv > 1 ? 1.6 : 1.95; m.box(q, y, -1.9, 0.6, 1.5, 0.6, C.brick).cut('smoke', q, y + 1.5, -1.9, 0.9);
    parasol(m, -1.6, 2.5, C.red); if (lv > 2) parasol(m, 1.6, 2.5, C.green); hedge(m, [2.7], 2.3, 0.7);
  },
  grocery(m, lv) { const s = shop(m, 'grocery', C.white, C.green, { w: 5.8, d: 4.3, h: 2.1 + lv * 0.45, awning: C.green }); ac(m, 1.6, s.roof, -1.5); ac(m, -1.6, s.roof, -1.8); if (lv > 1) m.box(0, s.roof, -1.6, 2, 0.8, 1.6, C.cream); crates(m, -2.6, 2.3, 2 + lv); for (let i = 0; i < 2 + lv; i++) m.box(1 + i * 0.4, Y + 0.25, 2.4, 0.3, 0.4, 0.6, C.metal); },
  boutique(m, lv) { const s = shop(m, 'boutique', C.plum, C.white, { w: 4.2, h: 2.4, awning: C.pink }); for (let i = 1; i < lv; i++) tower(m, 0, -0.8, 3.8, 3.2, 1, 1.5, tint(C.plum, 0.06 * i), C.white, 3, s.roof + (i - 1) * 1.88); hedge(m, [-2.5, 2.5], 2.4, 0.9); },
  cafe(m, lv) { const s = shop(m, 'cafe', '#b98a66', C.cream, { w: 4.8, awning: '#80553a' }); if (lv > 1) tower(m, 0, -1, 4, 2.8, lv - 1, 1.5, '#c79c7a', C.cream, 3, s.roof); const y = s.roof + (lv > 1 ? (lv - 1) * 1.5 + 0.38 : 0); m.cyl(0, y, -1, 0.95, 0.65, 1.2, C.white).cyl(0, y + 1.1, -1, 0.82, 0.82, 0.12, '#80553a').box(1.05, y + 0.45, -1, 0.5, 0.14, 0.14, C.white).cut('smoke', 0, y + 1.25, -1, 1.1, { sway: 0.14 }); for (const x of [-2, 0, 2]) parasol(m, x, 2.35, pick(x + 2, C.cream, C.orange, C.teal)); },
  catcafe(m, lv) {
    const s = shop(m, 'catcafe', C.pink, C.white, { w: 4.8, h: 2.4, awning: C.plum });
    if (lv > 1) tower(m, 0, -1, 4.2, 2.8, lv - 1, 1.5, tint(C.pink, 0.04), C.white, 3, s.roof);
    // The roof has ears, and somebody is always up there.
    const y = s.roof + (lv > 1 ? (lv - 1) * 1.5 + 0.38 : 0), back = -1.3;
    for (const q of [-1, 1]) m.shape([[-0.75, 0], [0.75, 0], [q * 0.35, 1.45]], q * 1.45, y - 0.1, back, 0.35, m.wall(C.pink)).shape([[-0.42, 0], [0.42, 0], [q * 0.2, 0.85]], q * 1.45, y + 0.02, back + 0.2, 0.08, C.white);
    m.cut('cat', 0, y - 0.02, -0.4, 1.5);
    // Cats in both windows, and a climbing post by the door.
    m.cut('cat2', -1.5, Y + 0.7, s.front + 0.1, 0.72).cut('cat3', 1.5, Y + 0.7, s.front + 0.1, 0.72);
    m.cyl(2.3, Y, 2.3, 0.5, 0.5, 0.12, C.plum).cyl(2.3, Y + 0.1, 2.3, 0.14, 0.14, 1.1, C.kraft, { seg: 8 }).cyl(2.3, Y + 1.2, 2.3, 0.55, 0.55, 0.12, C.plum).cut('cat2', 2.3, Y + 1.3, 2.3, 0.95);
    parasol(m, -2, 2.35, C.plum); if (lv > 2) { parasol(m, -0.5, 2.5, C.pink); m.cut('cat', 0.9, Y, 2.7, 0.9); }
  },
  taffy(m, lv) {
    const s = shop(m, 'taffy', '#9bd5cf', C.white, { w: 4.4, h: 2.2, awning: C.pink }); if (lv > 1) tower(m, 0, -1, 3.6, 2.8, 1, 1.5, '#b5e0da', C.white, 3, s.roof);
    // One sweet, in its wrapper, as big as a bathtub.
    const y = s.roof + (lv > 1 ? 1.9 : 0) + 0.85, n = 5; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, r = 0.8 * Math.sqrt(1 - (t * 1.5) ** 2); m.cyl(t * 2, y - 0.2, -0.9, r, r, 0.4, i % 2 ? C.white : C.pink, { rz: HALF, seg: 14 }); }
    for (const q of [-1, 1]) m.cyl(q * 1.35, y - 0.3, -0.9, q > 0 ? 0.72 : 0.16, q > 0 ? 0.16 : 0.72, 0.6, C.pink, { rz: -HALF, seg: 9 });
    m.box(-0.45, s.roof + (lv > 1 ? 1.9 : 0), -0.9, 0.2, 0.3, 0.5, C.dark).box(0.45, s.roof + (lv > 1 ? 1.9 : 0), -0.9, 0.2, 0.3, 0.5, C.dark);
    parasol(m, -1.9, 2.35, C.teal); if (lv > 2) parasol(m, 1.9, 2.35, C.pink);
    for (let i = 0; i < 1 + lv; i++) m.cyl(0.9 + i * 0.5, Y, 2.35 + (i % 2) * 0.2, 0.2, 0.2, 0.5, C.glass, { seg: 10 }).cyl(0.9 + i * 0.5, Y + 0.05, 2.35 + (i % 2) * 0.2, 0.16, 0.16, 0.36, pick(i, C.pink, C.teal, C.yellow, C.plum), { seg: 10 }).cyl(0.9 + i * 0.5, Y + 0.5, 2.35 + (i % 2) * 0.2, 0.22, 0.22, 0.09, C.red, { seg: 10 });
  },
  crabshack(m, lv) {
    const s = shop(m, 'crabshack', '#dfe9ea', C.red, { w: 4.8, h: 2.3, awning: C.red }); if (lv > 1) tower(m, 0, -1, 4, 2.8, 1, 1.4, '#cddcde', C.red, 3, s.roof);
    m.cut('crab', 0, s.roof + (lv > 1 ? 1.75 : 0), -0.6, 1.7 + lv * 0.2); parasol(m, -1.8, 2.45, C.red); if (lv > 2) parasol(m, 0.9, 2.45, C.white);
    for (let i = 0; i < 1 + lv; i++) trap(m, 2.35, Y + i * 0.46, 2.2 - (i % 2) * 0.08);
  },
  jeweler(m, lv) {
    const s = shop(m, 'jeweler', C.white, C.navy, { w: 4.4, h: 2.6, awning: C.navy }); if (lv > 1) tower(m, 0, -1, 3.6, 2.8, lv - 1, 1.5, C.white, C.navy, 3, s.roof);
    const y = s.roof + (lv > 1 ? (lv - 1) * 1.5 + 0.38 : 0); m.box(0, y, -0.7, 1.5, 0.3, 0.7, C.yellow).cut('gem', 0, y + 0.25, -0.7, 1.7 + lv * 0.15, { glow: 0.5 });
    m.box(0, Y, 2.15, 1, 0.02, 1.7, C.red, { plain: true }); for (const q of [-0.7, 0.7]) for (const z of [1.5, 2.8]) m.cyl(q, Y, z, 0.05, 0.1, 0.8, C.yellow, { seg: 6 }).ball(q, Y + 0.85, z, 0.1, C.yellow); hedge(m, [-2.2, 2.2], 2.4, 0.7);
  },
  chocolatier(m, lv) { const s = shop(m, 'chocolatier', '#8a5a40', C.yellow, { w: 4.6, h: 2.5, awning: C.pink }); if (lv > 1) tower(m, 0, -1, 3.8, 2.8, lv - 1, 1.5, '#9a6a4e', C.yellow, 3, s.roof); const y = s.roof + (lv > 1 ? (lv - 1) * 1.5 + 0.38 : 0); m.box(0, y, -1, 2, 0.75, 1.4, C.red).box(0, y, -1, 0.3, 0.8, 1.45, C.yellow, { plain: true }).box(0, y, -1, 2.05, 0.8, 0.3, C.yellow, { plain: true }).cut('heart', 0, y + 0.7, -1, 1.3); m.cut('flowers', -2.2, Y, 2.3, 0.7).cut('flowers', 2.2, Y, 2.3, 0.7); },
  department(m, lv) { const top = tower(m, 0, -0.8, 5.7, 4.4, 3 + lv, 1.5, C.cream, C.navy, 5); m.door(0, Y, 1.4, C.navy, 1.8, 1.3); for (const x of [-1.9, 1.9]) m.win(x, Y + 0.75, 1.4, 1.5, 1, 0, { lit: true }); m.awning(0, Y + 1.35, 1.4, 5.7, C.navy).sign('department', 0, top - 0.25, 1.75, 1.15, { most: 5.4 }); for (const x of [-2.3, 0, 2.3]) m.box(x, top, -1.5, 0.08, 1.7, 0.08, C.dark).shape([[0, 0], [1, -0.3], [0, -0.6]], x, top + 1.7, -1.5, 0.05, pick(x + 3, C.red, C.yellow, C.teal)); },
  winebar(m, lv) { const top = tower(m, 0, -0.9, 4.8, 3.9, 2 + lv, 1.55, '#8a5560', C.cream, 4); m.door(0, Y, 1.05, C.yellow, 1, 1.35).sign('winebar', 0, top + 1.3, 0.9, 1, { most: 4.4 }); for (const x of [-1.5, 1.5]) { m.box(x, top - 0.3, 0.85, 0.1, 1.7, 0.1, C.dark); parasol(m, x, -1.5, pick(x + 2, C.red, C.cream), top); } m.bulbs(0, top + 0.5, 1.1, 4.8, 9).cut('bush', 0, top, -2.2, 0.9); hedge(m, [-2.4, 2.4], 2.3, 0.8); },

  // ---- fun
  park(m, lv, v) {
    m.box(0, Y, 1.4, 1.2, 0.05, 3.4, C.sand, { plain: true }).box(0, Y, -0.3, 5.6, 0.05, 1.1, C.sand, { plain: true });
    if (lv < 2) m.cyl(0, Y, -0.3, 1, 1.1, 0.35, C.white, { seg: 14 }).cut('flowers', 0, Y + 0.3, -0.3, 0.9);
    else m.cyl(0, Y, -0.3, 1.3, 1.4, 0.35, C.white, { seg: 16 }).cyl(0, Y + 0.3, -0.3, 1.15, 1.15, 0.08, C.white, { seg: 16, glow: MARK.water }).cyl(0, Y + 0.3, -0.3, 0.12, 0.2, 1.1, C.white).cyl(0, Y + 1.3, -0.3, 0.6, 0.2, 0.2, C.white);
    const kinds = ['tree', 'tree2', 'pine'] as const;
    [[-2.3, -2.1], [2.2, -2.2], [0.2, -2.6], [-2.5, 1.9], [2.5, 1.8], [-1.2, -1.9], [1.3, -1.8]].slice(0, 4 + lv).forEach(([x, z], i) => m.tree(x, z, 2.9 + m.roll() * 0.9, pick(i + v, ...kinds)));
    for (const x of [-1.6, 1.6]) m.box(x, Y + 0.35, 0.7, 1.2, 0.1, 0.45, C.wood).box(x, Y + 0.45, 0.48, 1.2, 0.42, 0.08, C.wood).box(x, Y, 0.7, 1, 0.35, 0.3, C.dark);
    if (lv > 2) { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; m.box(1.7 + Math.cos(a) * 0.75, Y, 2.1 + Math.sin(a) * 0.55, 0.1, 1.2, 0.1, C.white); } m.cyl(1.7, Y + 1.2, 2.1, 0.05, 1.05, 0.7, C.red, { seg: 6 }); }
    m.cut('flowers', -1.4, Y, 2.7, 0.6);
  },
  lake(m, lv) {
    const oval = (r: number, c: string, glow = 0) => m.shape(Array.from({ length: 22 }, (_, i): [number, number] => { const a = (i / 22) * Math.PI * 2, q = r * (1 + Math.sin(a * 3 + 1) * 0.06); return [Math.cos(a) * q * 1.12, Math.sin(a) * q]; }), 0, 0, 0, 0.1, c, { glow });
    m.lay(() => oval(2.75, C.sand), Y + 0.02).lay(() => oval(2.4, '#ffffff', MARK.water), Y + 0.06).lay(() => oval(1.7, '#eafaff', MARK.water), Y + 0.09);
    m.box(2.1, Y + 0.16, 1.2, 1.9, 0.1, 0.7, C.wood); m.tree(-2.6, -2.5, 3).tree(2.6, -2.6, 2.7, 'pine');
    if (lv > 1) m.walls(-0.2, Y, -2.75, 1.7, 1.2, 0.7, C.white).gable(-0.2, Y + 1.2, -2.75, 2, 0.6, 1, C.white, C.red, true);
    if (lv > 2) { parasol(m, -2.6, 1.9, C.red); parasol(m, 2.6, -0.9, C.yellow); m.box(-1.2, Y + 0.12, 0.6, 1, 0.22, 0.45, C.red); }
  },
  arcade(m, lv) { const s = shop(m, 'arcade', '#7478c9', C.yellow, { w: 5, h: 2.3 + lv * 0.5 }); m.bulbs(0, s.roof - 0.55, s.front + 0.12, 4.8, 9); const y = s.roof; for (let i = 0; i < 1 + lv; i++) { const x = ((i + 0.5) / (1 + lv) - 0.5) * 4.2; m.box(x, y, -1.4, 0.9, 1.4, 0.7, pick(i, C.red, C.teal, C.orange, C.pink)).win(x, y + 0.9, -1.05, 0.65, 0.5, 0, { lit: true, bars: false }); } m.cut('star', 2.4, y + 0.1, s.front, 1.1, { glow: 0.8 }); },
  cinema(m, lv) {
    const h = 3 + lv * 0.4; m.walls(0, Y, -0.9, 5.4, h, 4.1, C.plum).parapet(0, Y + h, -0.9, 5.4, 4.1, C.cream).box(0, Y + h - 0.6, 1, 2.7, 2.6, 0.6, C.yellow).box(0, Y + h - 0.35, 1.2, 2.2, 2.1, 0.3, C.red).cut('star', 0, Y + h - 0.2, 1.42, 1.7, { glow: 0.9 });
    m.box(0, Y + 1.85, 1.75, 4.8, 0.6, 1.4, C.white).bulbs(0, Y + 2.1, 2.5, 4.6, 10).sign('cinema', 0, Y + 2.42, 2.3, 0.8);
    for (const x of [-1.9, 1.9]) m.win(x, Y + 0.95, 1.15, 1.1, 1.3, 0, { lit: true, frame: C.yellow }); m.win(0, Y + 0.85, 1.15, 1.7, 1.5, 0, { lit: true, frame: C.yellow }).facade(0, -0.9, 5.4, 4.1, Y + 2.1, 0, 0.7, 0.7, { sides: 3 });
    if (lv > 2) for (const x of [-2.4, 2.4]) m.cyl(x, Y + h + 0.38, 0.6, 0.35, 0.2, 0.5, C.dark).cyl(x, Y + h + 0.85, 0.6, 0.3, 0.3, 0.1, '#fff2c4', { glow: 1 });
  },
  sports(m, lv) {
    const R = 2.9; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; if (Math.sin(a) > 0.8) continue; for (let t = 0; t < 1 + lv; t++) m.box(Math.cos(a) * (R - 0.35 + t * 0.12), Y + t * 0.75, -0.3 + Math.sin(a) * (R - 0.55 + t * 0.12), 0.7, 0.75, 1.25, pick(i + t, m.wall(C.blue), C.white, m.trim(C.red)), { ry: -a }); }
    m.cyl(0, Y, -0.3, 2.05, 2.05, 0.08, '#93c06a', { seg: 20 }).box(0, Y + 0.08, -0.3, 3, 0.03, 0.08, C.white).cyl(0, Y + 0.08, -0.3, 0.6, 0.6, 0.02, C.white, { seg: 16 });
    for (const [x, z] of [[-2.7, -2.7], [2.7, -2.7]]) m.box(x, Y, z, 0.16, 4.2 + lv * 0.4, 0.16, C.dark).box(x, Y + 4.1 + lv * 0.4, z + 0.1, 1.2, 0.7, 0.2, '#fff2c4', { glow: 1.1 });
    m.sign('sports', 0, Y + 0.7, 2.75, 1);
  },
  casino(m, lv) { const s = shop(m, 'casino', C.red, C.yellow, { w: 5.4, d: 4, h: 2.6 + lv * 0.5 }); m.dome(0, s.roof, -0.9, 1.6, C.yellow, 1.1, MARK.lantern).cyl(0, s.roof + 1.7, -0.9, 0.03, 0.12, 0.9, C.red, { seg: 6 }); m.bulbs(0, s.roof - 0.5, s.front + 0.14, 5.2, 11); for (const x of [-2.2, 2.2]) { for (let i = 0; i < lv; i++) m.box(x, s.roof + i * 0.55, s.front - 0.5, 0.75, 0.5, 0.75, pick(i, C.white, C.navy, C.red)); m.cut('heart', x, s.roof + lv * 0.55, s.front - 0.5, 0.85, { glow: 0.8 }); } },
  aquarium(m, lv) {
    m.walls(0, Y, -0.7, 5.8, 2, 4.4, C.blue).parapet(0, Y + 2, -0.7, 5.8, 4.4, C.white).door(0, Y, 1.5, C.white, 1.4, 1.4).sign('aquarium', 0, Y + 1.55, 1.95, 0.95, { most: 5 }); for (const x of [-2, 2]) m.win(x, Y + 0.95, 1.5, 1.2, 1.1, 0, { lit: true });
    const h = 1.4 + lv * 0.5; m.box(0, Y + 2.38, -1, 4.6, h, 2.9, C.glass, { glow: 0.55 }).box(0, Y + 2.38 + h, -1, 4.8, 0.2, 3.1, C.white); for (let i = 0; i < 2 + lv; i++) m.cut('fish', -1.6 + (i * 3.2) / (1 + lv), Y + 2.7 + (i % 2) * h * 0.4, 0.5, 0.75, { glow: 0.5, sway: 0.1 });
  },
  concert(m, lv) {
    m.walls(0, Y, -0.8, 5.8, 2.1, 4.6, C.cream).parapet(0, Y + 2.1, -0.8, 5.8, 4.6, C.navy); for (let i = 0; i < 2 + lv; i++) { const r = 2.7 - i * 0.42, cy = Y + 2.775 - r, from = Math.asin((Y + 1.9 - cy) / r); m.shape(Array.from({ length: 11 }, (_, k): [number, number] => { const a = from + ((Math.PI - 2 * from) * k) / 10; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0, cy, -2.6 + i * 0.95, 0.75, pick(i, C.navy, C.white), { glow: MARK.lantern }); }
    for (let i = 0; i < 5; i++) m.cyl((i - 2) * 1.2, Y, 2, 0.16, 0.18, 1.9, C.white, { seg: 8 }); m.box(0, Y + 1.9, 2, 5.6, 0.3, 0.8, C.white).sign('concert', 0, Y + 2.15, 2.3, 0.85); for (const x of [-1.8, 0, 1.8]) m.win(x, Y + 0.95, 1.5, 1.3, 1.4, 0, { lit: true }); m.cut('note', -2.6, Y + 2.5, 1.2, 1).cut('note', 2.6, Y + 2.5, 1.2, 1);
  },
  themepark(m, lv) {
    const R = 2, cy = Y + 2.9; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; m.box(-1.3 + Math.cos(a) * R, cy + Math.sin(a) * R - 0.06, -1.9, 1.1, 0.12, 0.16, C.white, { rz: a + HALF, plain: true }); if (i % 2) m.box(-1.3 + Math.cos(a) * R, cy + Math.sin(a) * R - 0.65, -1.9, 0.55, 0.5, 0.55, pick(i >> 1, C.red, C.yellow, C.teal, C.plum), { glow: 0.4 }); if (i < 6) m.box(-1.3, cy - 0.04, -1.9, R * 2, 0.08, 0.08, C.metal, { rz: a, plain: true }); }
    for (const q of [-1, 1]) m.box(-1.3 + q * 0.7, Y, -1.6, 0.16, 3, 0.16, C.dark, { rz: q * 0.24, plain: true }); m.ball(-1.3, cy, -1.7, 0.25, C.yellow, 1);
    const track = Array.from({ length: 15 }, (_, i) => [0.2 + i * 0.2, 1 + Math.abs(Math.sin(i * 0.62)) * (1.5 + lv * 0.5)]); track.forEach(([x, h], i) => { m.box(x, Y, -2.5 + (i % 2) * 0.02, 0.07, h, 0.07, C.white, { plain: true }); if (i) { const [a, b] = track[i - 1]; m.box((x + a) / 2, Y + (h + b) / 2, -2.5, Math.hypot(x - a, h - b) + 0.05, 0.12, 0.5, m.trim(C.red), { rz: Math.atan2(h - b, x - a), plain: true }); } });
    m.cyl(1.5, Y, 0.6, 1.2, 1.2, 1.2, m.wall(C.white), { seg: 10, glow: MARK.lantern }).cyl(1.5, Y + 1.2, 0.6, 0.04, 1.5, 1.2, m.trim(C.red), { seg: 10 }).shape([[0, 0], [0.7, -0.22], [0, -0.44]], 1.5, Y + 2.9, 0.6, 0.04, C.yellow);
    for (const x of [-1.9, 1.9]) m.box(x, Y, 2.6, 0.5, 2, 0.5, pick(x + 2, C.yellow, C.teal)); m.sign('themepark', 0, Y + 1.75, 2.7, 1.05); bunting(m, 1.85, 2.5, 3.2); if (lv > 1) parasol(m, -2, 1, C.plum); if (lv > 2) m.cut('balloon', -2.4, Y + 1.6, 0.9, 2.6, { sway: 0.1 });
  },

  // ---- places that bring people in
  motel(m, lv) {
    const floors = 1 + Math.min(2, lv), fh = 1.35;
    for (let i = 0; i < floors; i++) {
      const y = Y + i * fh; m.walls(-0.2, y, -1.7, 5.4, fh, 2.2, C.peach).box(-0.2, y + fh - 0.08, -0.2, 5.6, 0.1, 0.9, C.white);
      for (let k = 0; k < 4; k++) { const x = -2.35 + k * 1.4; m.door(x, y, -0.6, pick(k + i, C.teal, C.red), 0.55, 1).win(x + 0.66, y + 0.65, -0.6, 0.55, 0.6, 0, { lit: true, bars: false }); }
      if (i) m.box(-0.2, y + 0.42, 0.2, 5.5, 0.07, 0.05, C.white).box(-2.9, y, 0.2, 0.07, 0.45, 0.07, C.white).box(2.5, y, 0.2, 0.07, 0.45, 0.07, C.white);
    }
    m.parapet(-0.2, Y + floors * fh, -1.7, 5.4, 2.2, C.teal);
    m.cyl(-1.3, Y, 1.75, 1.25, 1.3, 0.12, C.white, { seg: 18 }).cyl(-1.3, Y + 0.08, 1.75, 1.05, 1.05, 0.06, C.white, { seg: 18, glow: MARK.water });
    parasol(m, 0.5, 1.4, C.yellow); if (lv > 1) parasol(m, -2.7, 2.6, C.red);
    m.box(2.3, Y, 2.3, 0.16, 3.5, 0.16, C.dark).sign('motel', 2.05, Y + 2.6, 2.45, 0.95, { most: 2 }).cut('star', 2.3, Y + 3.5, 2.4, 0.9, { glow: 0.9 });
    if (lv > 2) m.tree(0.9, 2.6, 2.2, 'tree2');
  },
  hotel(m, lv) {
    const top = tower(m, 0, -0.9, 5.4, 3.9, 4 + lv, 1.25, C.cream, C.red, 6);
    for (const x of [-1.9, 1.9]) m.walls(x, Y, 1.25, 1.5, 2.2, 0.7, C.cream).parapet(x, Y + 2.2, 1.25, 1.5, 0.7, C.red).win(x, Y + 1.15, 1.6, 0.9, 1.1, 0, { lit: true });
    m.door(0, Y, 1.05, C.yellow, 1.5, 1.4).awning(0, Y + 1.75, 1.05, 2.2, C.red, C.yellow, 1.3).box(0, Y, 2.1, 1.1, 0.04, 2, C.red, { plain: true });
    m.sign('hotel', 0, top - 0.3, 1.42, 0.95, { most: 5 }); for (const x of [-2.2, 0, 2.2]) m.box(x, top, -0.9, 0.07, 1.5, 0.07, C.dark).shape([[0, 0], [0.95, -0.28], [0, -0.56]], x, top + 1.45, -0.9, 0.04, pick(x + 3, C.red, C.yellow, C.teal));
    if (lv > 2) m.dome(0, top, -1.2, 1.3, C.yellow, 0.9, MARK.lantern); hedge(m, [-2.7, 2.7], 2.6, 1);
  },
  agency(m, lv) {
    const s = shop(m, 'agency', C.teal, C.white, { w: 4.8, h: 2.3 }); if (lv > 2) tower(m, 0, -1, 4, 2.6, 1, 1.5, C.teal, C.white, 4, s.roof);
    const y = s.roof + (lv > 2 ? 1.88 : 0), w = 3.6 + lv * 0.35;
    for (const x of [-1.2, 1.2]) m.box(x, y, -1.2, 0.14, 1, 0.14, C.dark);
    m.box(0, y + 0.8, -1.15, w + 0.3, 2, 0.16, C.white).box(0, y + 0.92, -1.05, w, 1.76, 0.08, C.yellow, { glow: MARK.lantern }).cut('balloon', -w / 3, y + 1, -0.92, 1.55).cut('heart', 0, y + 1.25, -0.92, 1).cut('star', w / 3, y + 1.2, -0.92, 1.15);
    if (lv > 1) m.box(2.7, Y, 2.2, 0.12, 1.5, 0.12, C.dark).box(2.35, Y + 1.3, 2.2, 1.3, 1, 0.1, C.pink).cut('note', 2.35, Y + 1.4, 2.32, 0.8);
    m.cut('flowers', -2.2, Y, 2.2, 0.6);
  },
  // The variant is 0 for an open field, or 1 to 4 for the fair of each season from spring.
  fairground(m, lv, v) {
    fence(m, -2.9, -1.3, 2.85); fence(m, 1.3, 2.9, 2.85); for (const x of [-1.05, 1.05]) m.box(x, Y, 2.75, 0.3, 2.3, 0.3, m.trim(C.red)); m.box(0, Y + 2.2, 2.75, 2.5, 0.16, 0.3, C.white).sign('fairground', 0, Y + 2.3, 2.85, 0.95);
    if (!v) { m.tree(-2.6, -2.5, 2.8).tree(2.6, -2.6, 3, 'tree2'); for (const [x, z] of [[-1.4, -1], [1.1, -0.2], [0, -2.3], [2.2, 1], [-2.2, 1.1]]) m.cut('flowers', x, Y, z, 0.55); return; }
    const colours = [[C.pink, C.green, C.cream], [C.red, C.yellow, C.blue], [C.orange, C.brick, C.kraft], [C.navy, C.teal, C.white]][v - 1];
    const tent = (x: number, z: number, r: number, i: number) => { const c = colours[i % 3]; m.cyl(x, Y, z, r, r, 1.15, C.white, { seg: 10, glow: MARK.lantern }).cyl(x, Y + 1.15, z, 0.05, r * 1.25, r * 0.95, c, { seg: 10 }).shape([[0, 0], [0.6, -0.18], [0, -0.36]], x, Y + 1.6 + r * 0.95, z, 0.04, colours[(i + 1) % 3]).box(x, Y + 1, z, 0.05, 0.65 + r * 0.95, 0.05, C.dark); };
    ([[-2, -2, 0.95], [2.1, -2.1, 0.9], [0.1, -2.3, 0.75], [2.5, 0.2, 0.6], [-2.5, 0.2, 0.6]] as const).slice(0, 2 + lv).forEach(([x, z, r], i) => tent(x, z, r, i));
    if (v === 1) for (let i = 0; i < 12; i++) m.box(-1.5 + (i % 4), Y, 1.3 + Math.floor(i / 4) * 0.45, 0.85, 0.12, 0.35, C.soil, { plain: true }).cut('flowers', -1.5 + (i % 4), Y + 0.1, 1.3 + Math.floor(i / 4) * 0.45, 0.5);
    if (v === 2) { m.cyl(0, Y, 0.2, 1.05, 1.05, 0.2, C.yellow, { seg: 12 }).cyl(0, Y, 0.2, 0.12, 0.12, 1.7, C.white).cyl(0, Y + 1.6, 0.2, 0.05, 1.25, 0.8, C.red, { seg: 12 }); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; m.box(Math.cos(a) * 0.8, Y + 0.2, 0.2 + Math.sin(a) * 0.8, 0.06, 1.45, 0.06, C.white).box(Math.cos(a) * 0.8, Y + 0.6, 0.2 + Math.sin(a) * 0.8, 0.3, 0.35, 0.5, pick(i, C.pink, C.teal, C.cream), { ry: -a }); } m.cut('balloon', 2.3, Y + 2.2, 1.6, 2.1, { sway: 0.1 }); }
    if (v === 3) { for (const [x, z, h] of [[-0.8, 0.2, 1], [0.3, 0.5, 1.3], [1, -0.4, 0.8], [-1.5, 1.4, 0.8], [1.6, 1.5, 0.95]]) m.cut('pumpkin', x, Y, z, h); for (const x of [-0.6, 0.5]) m.cyl(x, Y, -0.6, 0.4, 0.4, 0.7, C.yellow, { rz: HALF, seg: 10 }); }
    if (v === 4) { m.cut('pine', 0, Y, 0, 3.4).cut('star', 0, Y + 3.2, 0.1, 0.8, { glow: 1.2 }); for (let i = 0; i < 9; i++) m.ball(Math.sin(i * 2.3) * (1 - i * 0.09), Y + 0.5 + i * 0.3, 0.12, 0.1, pick(i, '#ffd97a', '#ff9d7a', '#fff2c4'), 1.3); m.bulbs(0, Y + 2.05, 2.95, 5.6, 14).bulbs(0, Y + 1.7, -1.1, 5.4, 14); }
    if (v < 4) bunting(m, 2.15, 1.9, 5.4);
  },
  // Trains come out of the hill on the left. The track runs along z = -1.9.
  station(m, lv) {
    const arch = (r: number, h: number): [number, number][] => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * h]; });
    m.shape(arch(1.35, 2), -1.75, Y, -1.9, 2.6, '#ffffff', { ry: HALF, glow: MARK.grass }).shape(arch(1, 1.62), -0.42, Y, -1.9, 0.12, C.white, { ry: HALF }).shape(arch(0.84, 1.46), -0.36, Y, -1.9, 0.1, C.dark, { ry: HALF });
    m.cut('pine', -2.5, Y + 1.7, -1.9, 1.7).cut('bush', -1.2, Y + 1.85, -1.8, 0.7);
    m.box(1.4, Y, -1.9, 3.5, 0.06, 1.3, C.kraft, { plain: true }); for (let i = 0; i < 8; i++) m.box(-0.1 + i * 0.44, Y + 0.05, -1.9, 0.16, 0.06, 1, C.wood, { plain: true }); for (const z of [-2.2, -1.6]) m.box(1.4, Y + 0.1, z, 3.5, 0.07, 0.07, C.metal, { plain: true }); m.box(3.1, Y, -1.9, 0.18, 0.6, 1, C.red);
    m.box(1.4, Y, -0.75, 3.5, 0.32, 0.85, C.cream).box(1.4, Y + 0.32, -1.12, 3.5, 0.03, 0.1, C.yellow, { plain: true });
    if (lv > 1) { for (const x of [0.2, 1.4, 2.6]) m.box(x, Y + 0.3, -0.5, 0.1, 1.5, 0.1, C.green); m.box(1.4, Y + 1.8, -0.7, 3.4, 0.1, 1, C.green); }
    m.walls(-1.6, Y, 0.95, 2.9, 1.8, 1.9, C.brick).gable(-1.6, Y + 1.8, 0.95, 3.3, 1, 2.3, C.brick, C.slate).door(-1.6, Y, 1.9, C.green, 0.8, 1.3).sign('station', -1.6, Y + 1.5, 2.06, 0.75, { most: 2.6 }); for (const x of [-2.55, -0.65]) m.win(x, Y + 0.95, 1.9, 0.6, 0.8, 0, { lit: true });
    m.walls(0.5, Y, 1, 0.9, 2.7 + lv * 0.4, 0.9, C.brick).gable(0.5, Y + 2.7 + lv * 0.4, 1, 1.2, 0.8, 1.2, C.brick, C.slate).cyl(0.5, Y + 2.2 + lv * 0.4, 1.46, 0.32, 0.32, 0.06, C.white, { rx: HALF, glow: 0.6, seg: 14 });
    m.box(2, Y, 1.4, 1.2, 0.1, 0.4, C.wood).box(2, Y + 0.1, 1.24, 1.2, 0.35, 0.07, C.wood); m.tree(2.7, 2.4, 2.1); if (lv > 2) m.cut('flowers', 1.3, Y, 2.5, 0.7).bulbs(1.4, Y + 1.72, -0.2, 3.2, 8);
  },
  // All decks and railings, like something that might cast off at any moment.
  cruise(m, lv) {
    const floors = 1 + lv, fh = 1.15;
    for (let i = 0; i < floors; i++) { const w = 5.8 - i * 0.75, d = 3.6 - i * 0.35, y = Y + i * (fh + 0.12); m.walls(0, y, -0.9, w, fh, d, C.white).box(0, y + fh, -0.9, w + 0.35, 0.12, d + 0.35, m.trim(C.navy)).facade(0, -0.9, w, d, y + 0.62, i ? 5 - Math.min(2, i) : 0, 0.66, 0.56, { lit: true, sides: 3 }); }
    const top = Y + floors * (fh + 0.12);
    m.door(0, Y, 0.9, C.navy, 1.5, 1).win(-1.9, Y + 0.62, 0.9, 1.3, 0.62, 0, { lit: true }).win(1.9, Y + 0.62, 0.9, 1.3, 0.62, 0, { lit: true }).sign('cruise', 0, Y + fh - 0.02, 1.12, 0.95, { most: 4 });
    m.cyl(0.9, top, -1.3, 0.42, 0.52, 1.1, C.red, { seg: 12 }).cyl(0.9, top + 0.72, -1.3, 0.45, 0.46, 0.2, C.white, { seg: 12 }).cyl(0.9, top + 1.1, -1.3, 0.38, 0.42, 0.14, C.dark, { seg: 12 }).box(-1, top, -1, 0.09, 1.9, 0.09, C.white).shape([[0, 0], [1, -0.28], [0, -0.56]], -0.95, top + 1.85, -1, 0.05, C.yellow);
    // An anchor on the lawn, and a heap of luggage.
    m.box(-2.1, Y + 0.25, 2.1, 0.16, 1.3, 0.16, C.navy).box(-2.1, Y + 1.2, 2.1, 0.75, 0.14, 0.14, C.navy).ball(-2.1, Y + 1.65, 2.1, 0.17, C.navy).box(-2.45, Y + 0.28, 2.1, 0.75, 0.16, 0.16, C.navy, { rz: -0.55 }).box(-1.75, Y + 0.28, 2.1, 0.75, 0.16, 0.16, C.navy, { rz: 0.55 });
    for (const [i, [x, h]] of ([[1.2, 0.5], [1.75, 0.7], [2.3, 0.42]] as const).entries()) m.box(x, Y, 2.1, 0.46, h, 0.3, pick(i, C.red, C.teal, C.yellow)).box(x, Y + h, 2.1, 0.2, 0.1, 0.06, C.dark, { plain: true });
    if (lv > 1) bunting(m, top + 0.55, 0.3, 4.2);
  },
  // A yard of coloured boxes, with an office that keeps an eye on them.
  port(m, lv) {
    const box = (x: number, y: number, z: number, c: string) => { m.box(x, y, z, 1.5, 0.72, 0.72, c); for (let i = 0; i < 4; i++) m.box(x - 0.54 + i * 0.36, y + 0.08, z + 0.365, 0.07, 0.56, 0.03, '#ffffff55'.slice(0, 7), { plain: true }); };
    m.box(0, Y, 0, 6.1, 0.05, 6.1, '#b9bcc4', { plain: true });
    m.walls(-1.7, Y, 1.2, 2.3, 1.5 + lv * 0.35, 1.7, C.cream).parapet(-1.7, Y + 1.5 + lv * 0.35, 1.2, 2.3, 1.7, C.red).door(-2.2, Y, 2.05, C.red, 0.7, 1.15).win(-1.15, Y + 0.95, 2.05, 0.9, 0.7, 0, { lit: true }).sign('port', -1.7, Y + 1.55 + lv * 0.35, 2.18, 0.9, { most: 2.6 });
    const cols = [C.red, C.teal, C.yellow, C.blue, C.orange, C.green];
    for (let i = 0; i < 4 + lv * 2; i++) { const row = i % 3, up = Math.floor(i / 6); box(-1.9 + row * 1.75, Y + 0.05 + up * 0.72, -2.2 + (Math.floor(i / 3) % 2) * 0.95, pick(i * 2 + up, ...cols)); }
    box(1.5, Y + 0.05, 0.9, C.blue); if (lv > 1) box(1.5, Y + 0.77, 0.9, C.orange);
    crates(m, 0.9, 2.2, 1 + lv); m.cyl(2.75, Y, 2.75, 0.06, 0.1, 2.6, C.dark, { seg: 6 }).ball(2.75, Y + 2.7, 2.75, 0.2, '#fff2c4', 1.2);
  },
  // Thatch, palms and a small pool. The rooms are out over the water: see foldPier.
  resort(m, lv) {
    const hut = (x: number, z: number, w: number, d: number, h: number) => { m.walls(x, Y, z, w, h, d, C.cream).gable(x, Y + h, z, w + 0.7, 1.15, d + 0.7, C.cream, C.wood); };
    hut(-0.9, -1.4, 3.3, 2.2, 1.7); m.door(-0.9, Y, -0.3, C.teal, 1.1, 1.3); for (const x of [-2.05, 0.25]) m.win(x, Y + 0.95, -0.3, 0.75, 0.7, 0, { lit: true }); m.sign('resort', -0.9, Y + 1.6, -0.02, 0.95, { most: 3 });
    if (lv > 1) { hut(1.95, -1.9, 1.7, 1.6, 1.3); m.win(1.95, Y + 0.8, -1.1, 0.7, 0.6, 0, { lit: true }); }
    m.cyl(-0.9, Y, 1.55, 1.25, 1.25, 0.1, C.white, { seg: 16 }).cyl(-0.9, Y + 0.06, 1.55, 1.05, 1.05, 0.08, '#6fd0e6', { seg: 16, glow: 0.3 });
    for (const [x, z, c] of [[0.95, 1.1, C.yellow], [-2.6, 1.3, C.red]] as const) parasol(m, x, z, c);
    for (const [i, x] of [1.25, 1.95].entries()) m.box(x, Y + 0.2, 2.3, 0.45, 0.08, 1.05, C.white).box(x, Y + 0.3, 1.9, 0.45, 0.3, 0.08, pick(i, C.teal, C.orange));
    m.palm(2.5, 0.4, 3.6).palm(-2.7, -2.6, 3.2).palm(-2.6, 2.6, 2.6).cut('flowers', 0.6, Y, 2.7, 0.6); if (lv > 2) { m.palm(1, -2.75, 3.4).bulbs(-0.9, Y + 1.75, 0.15, 3.2, 8); bunting(m, Y + 2, 2.6, 5); }
  },
  // A lap of sand with a dune in the way. The buggies go over it: see drawPeople.
  rally(m, lv) {
    m.box(0, Y, 0, 6.1, 0.04, 6, '#ecd19a', { plain: true }); sandSheet(m, -2.9, -2.95, 5.85, 5.2, 16, 14, (x, z) => { const h = rallyHill(x, z); return h > 0.02 ? Y + 0.04 + h : -0.12; });
    // The track, marked out with flags all the way over.
    const at = (t: number, k: number): [number, number] => [RALLY.x + Math.cos(t) * RALLY.a * k, RALLY.z + Math.sin(t) * RALLY.b * k];
    for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2, [x, z] = at(t, 1); m.box(x, Y + 0.05 + rallyHill(x, z), z, 0.2, 0.05, 0.42, '#cf9f5c', { ry: Math.atan2(-Math.sin(t) * RALLY.a, Math.cos(t) * RALLY.b), plain: true }); }
    for (let i = 0; i < 10; i++) { const [x, z] = at((i / 10) * Math.PI * 2 + 0.3, 1.26); if (Math.abs(x) > 2.95 || z > 2.85 || z < -2.9) continue; const y = Y + rallyHill(x, z); m.box(x, y, z, 0.05, 0.75, 0.05, C.white, { plain: true }).shape([[0, 0], [0.4, -0.13], [0, -0.26]], x, y + 0.75, z, 0.03, pick(i, C.red, C.orange, C.teal)); }
    // Start here.
    for (const q of [-1, 1]) m.box(0.45 + q * 0.95, Y, 2.3, 0.14, 1.75, 0.14, C.dark); m.box(0.45, Y + 1.7, 2.3, 2.2, 0.16, 0.2, C.dark).sign('rally', 0.45, Y + 1.72, 2.42, 0.8, { most: 2.9 });
    m.walls(-2.15, Y, -2.1, 1.5, 1.3, 1.5, C.orange).parapet(-2.15, Y + 1.3, -2.1, 1.5, 1.5, C.white).door(-2.15, Y, -1.35, C.dark, 0.6, 1); if (lv > 1) { for (const a of [-0.55, 0.55]) for (const b of [-0.5, 0.5]) m.box(-2.15 + a, Y + 1.5, -2.1 + b, 0.1, 0.95, 0.1, C.white); m.box(-2.15, Y + 2.45, -2.1, 1.7, 0.12, 1.5, C.red); }
    for (let i = 0; i < 2 + lv; i++) for (let k = 0; k < 2; k++) m.cyl(-2.7 + (i % 2) * 0.55, Y + k * 0.26, 0.1 + Math.floor(i / 2) * 0.6, 0.26, 0.26, 0.26, pick(i + k, C.dark, C.white, C.red), { seg: 9 });
    m.cactus(-2.6, 2.5, 1.6).cut('scrub', -1.7, Y, 2.75, 0.6); if (lv > 2) { for (const x of [-2.8, 2.8]) m.box(x, Y, 2.75, 0.1, 2.3, 0.1, C.white); bunting(m, Y + 2.25, 2.75, 5.5); m.bulbs(0.45, Y + 1.92, 2.42, 2.2, 7); }
  },
  // A chalet beside a run of its own, with a chair lift up the far side. `v` is 1 when the snow has gone. Guests go down it: see drawPeople.
  skilodge(m, lv, v) {
    const { x, from, to, high } = SLOPE, deep = to - from, tilt = Math.atan2(high, deep), long = Math.hypot(high, deep), snow = v ? '#9cc97c' : '#f7fbff';
    m.box(0, Y, 0, 6.1, 0.05, 6, v ? '#a9d08a' : '#e6eef2', { plain: true });
    // The run is a stack of steps under one smooth sheet of snow.
    for (let i = 0; i < 6; i++) m.box(x, Y, from + (i + 0.5) * (deep / 6), 2.1, high * (1 - (i + 0.5) / 6) - 0.12, deep / 6, i % 2 ? '#b9c6cf' : '#aebcc6', { plain: true });
    m.box(x, Y + high / 2 - 0.08, (from + to) / 2, 2.3, 0.16, long, snow, { rx: tilt }).box(x, Y + high - 0.1, from - 0.25, 2.3, 0.16, 0.6, snow);
    for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2; m.box(x + (i % 2 ? 0.55 : -0.55), Y + high * (1 - t), from + deep * t, 0.04, 0.55, 0.04, C.dark, { plain: true }).shape([[0, 0], [0.34, -0.11], [0, -0.22]], x + (i % 2 ? 0.55 : -0.55), Y + high * (1 - t) + 0.56, from + deep * t, 0.03, i % 2 ? '#2f7fc4' : C.red); }
    // The lift.
    const lift = x + 1.3; for (const [z, h] of [[to - 0.3, 2.1], [from + 0.3, high + 1.3]] as const) m.cyl(lift, Y, z, 0.08, 0.12, h, C.metal, { seg: 7 }).box(lift, Y + h, z, 0.55, 0.12, 0.2, C.red);
    const a = to - 0.3, b = from + 0.3, ya = Y + 2.1, yb = Y + high + 1.3, run = Math.hypot(a - b, yb - ya), up = Math.atan2(yb - ya, a - b); m.box(lift, (ya + yb) / 2 + 0.02, (a + b) / 2, 0.04, 0.04, run, C.dark, { rx: up, plain: true });
    for (let i = 0; i < 2 + lv; i++) { const t = (i + 0.7) / (2.4 + lv), z = a + (b - a) * t, y = ya + (yb - ya) * t; m.box(lift, y - 0.5, z, 0.04, 0.5, 0.04, C.dark, { plain: true }).box(lift, y - 0.58, z, 0.46, 0.07, 0.3, pick(i, C.orange, C.teal, C.yellow)).box(lift, y - 0.55, z - 0.14, 0.46, 0.3, 0.05, pick(i, C.orange, C.teal, C.yellow)); }
    // The chalet has the steepest roof in town, so that the snow slides off.
    const w = 2.9, h = 1.3 + lv * 0.35, cx = -1.35; m.walls(cx, Y, -1.1, w, h, 2.9, C.wood).gable(cx, Y + h, -1.1, w + 0.8, 1.9, 3.4, C.wood, C.dark).door(cx, Y, 0.36, C.red, 0.8, 1.1).sign('skilodge', cx, Y + h - 0.05, 0.7, 0.8, { most: 2.9 });
    for (const q of [-0.95, 0.95]) m.win(cx + q, Y + 0.75, 0.36, 0.62, 0.62, 0, { lit: true }); if (lv > 1) for (const q of [-0.5, 0.5]) m.win(cx + q, Y + h + 0.62, 0.38, 0.5, 0.5, 0, { lit: true });
    m.box(cx + 0.85, Y + h + 0.5, -1.9, 0.5, 1.9, 0.5, C.brick).cut('smoke', cx + 0.85, Y + h + 2.4, -1.9, 0.95, { sway: 0.14 });
    // Skis, left outside by people who have gone in for cocoa.
    for (let i = 0; i < 3 + lv; i++) m.box(-2.75 + i * 0.3, Y, 1.35, 0.1, 1.15 + (i % 3) * 0.12, 0.05, pick(i, C.red, C.yellow, C.teal, C.orange), { rx: -0.14 }); m.box(-2.2, Y + 0.6, 1.25, 1.5, 0.07, 0.07, C.wood);
    m.tree(-2.7, 2.6, 2.3, 'pine').tree(-0.3, 2.75, 1.7, 'pine'); if (lv > 2) m.bulbs(cx, Y + h + 0.05, 0.75, 3.4, 8).cut('star', cx, Y + h + 2.1, 0.5, 0.75);
  },
  // Pools in the rock, each one hotter than the last. Guests sit in them: see drawPeople.
  springs(m, lv) {
    m.box(0, Y, 0, 6.1, 0.05, 6, '#8b8590', { plain: true });
    m.walls(-1, Y, -2, 3.6, 1.7, 1.7, C.wood).gable(-1, Y + 1.7, -2, 4.2, 1, 2.3, C.wood, C.dark).door(-1, Y, -1.15, C.red, 0.8, 1.2).sign('springs', -1, Y + 1.5, -0.85, 0.85, { most: 3.4 }); for (const x of [-2.25, 0.25]) m.win(x, Y + 0.95, -1.15, 0.7, 0.6, 0, { lit: true });
    if (lv > 1) m.walls(1.9, Y, -2.1, 1.7, 1.3, 1.5, C.wood).gable(1.9, Y + 1.3, -2.1, 2.1, 0.8, 1.9, C.wood, C.dark).win(1.9, Y + 0.75, -1.35, 0.7, 0.5, 0, { lit: true });
    SPRINGS.forEach(([x, z, r], k) => {
      m.cyl(x, Y, z, r + 0.16, r + 0.3, 0.16, C.sand, { seg: 14 }).cyl(x, Y + 0.12, z, r, r, 0.06, pick(k, '#6fd0d8', '#58bfd0', '#8adfd6'), { seg: 14, glow: 0.35 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + k, q = 0.2 + ((i * 7 + k) % 5) * 0.035; m.cyl(x + Math.cos(a) * (r + 0.24), Y, z + Math.sin(a) * (r + 0.24), q * 0.6, q, q * 1.3, i % 2 ? '#a19ca6' : '#87828d', { seg: 5 }); }
      m.cut('smoke', x + r * 0.4, Y + 0.35, z - r * 0.5, 1 + k * 0.15, { sway: 0.14 });
    });
    for (const [x, z] of [[2.8, -0.9], [-2.85, -0.7], [0.3, 2.85]]) m.box(x, Y, z, 0.28, 0.5, 0.28, C.metal).box(x, Y + 0.5, z, 0.42, 0.3, 0.42, '#fff2c4', { glow: 1 }).box(x, Y + 0.8, z, 0.56, 0.12, 0.56, C.metal);
    m.tree(-2.7, -2.8, 2.9, 'pine'); if (lv > 2) { m.tree(2.8, -2.9, 2.6, 'pine').bulbs(-1, Y + 1.75, -0.8, 4, 9); hedge(m, [-2.8, 2.8], 2.8, 0.6); }
  },
  // Planes land from the right along z = 1.9, in front of the terminal where they can be seen.
  airport(m, lv) {
    m.box(0, Y, 1.9, 6.3, 0.05, 1.5, '#5f6375', { plain: true }); for (let i = 0; i < 6; i++) m.box(-2.6 + i * 1.04, Y + 0.05, 1.9, 0.55, 0.02, 0.1, C.white, { plain: true }); for (const z of [1.2, 2.6]) m.bulbs(0, Y + 0.1, z, 6, 8);
    const w = 3.9, th = 1.4 + lv * 0.4; m.walls(-1.1, Y, -1.1, w, th, 1.9, C.white).parapet(-1.1, Y + th, -1.1, w, 1.9, C.navy).door(-1.1, Y, -0.15, C.navy, 1.2, 1.15); for (const x of [-2.4, 0.2]) m.win(x, Y + 0.85, -0.15, 1, 0.9, 0, { lit: true }); m.sign('airport', -1.1, Y + th + 0.15, 0.05, 0.95, { most: 3.7 });
    const h = 3.2 + lv * 0.6; m.cyl(2, Y, -1.1, 0.42, 0.6, h, C.cream, { seg: 10 }).cyl(2, Y + h, -1.1, 0.95, 0.65, 0.75, C.glass, { seg: 10, glow: 0.8 }).cyl(2, Y + h + 0.75, -1.1, 0.7, 1.05, 0.25, C.red, { seg: 10 }).box(2, Y + h + 1, -1.1, 0.06, 0.9, 0.06, C.dark).ball(2, Y + h + 1.9, -1.1, 0.12, '#ff9d7a', 1.2);
    m.box(2.9, Y, 0.4, 0.07, 1.4, 0.07, C.white).shape([[0, 0.16], [-0.8, 0.07], [-0.8, -0.07], [0, -0.16]], 2.9, Y + 1.35, 0.4, 0.1, C.orange);
    if (lv > 1) for (const [x, c] of [[-2.2, C.red], [-1.5, C.yellow], [-0.1, C.teal]] as const) m.box(x, Y, 0.45, 0.4, 0.28, 0.3, c).box(x, Y + 0.28, 0.45, 0.28, 0.2, 0.22, c);
    if (lv > 2) m.dome(-1.1, Y + th, -1.2, 1, C.glass, 0.7, 0.8);
    m.tree(-2.6, -2.7, 2.4).cut('bush', 1, Y, -0.1, 0.6);
  },

  // ---- infrastructure
  warehouse(m, lv) {
    const h = 2.1 + lv * 0.35; m.walls(0, Y, -1, 5.6, h, 3.6, C.metal).gable(0, Y + h, -1, 6, 1.1, 4, C.metal, C.teal); const doors = Math.min(3, lv + 1);
    for (let i = 0; i < doors; i++) { const x = ((i + 0.5) / doors - 0.5) * 5.2; m.box(x, Y, 0.86, 1.5, 1.7, 0.14, C.yellow).box(x, Y, 0.93, 1.2, 1.5, 0.12, C.white); }
    m.sign('warehouse', 0, Y + h - 0.35, 1.02, 0.8, { most: 4.6 }).facade(0, -1, 5.6, 3.6, Y + 1.6, 0, 0.7, 0.5, { sides: 3 }); crates(m, -2.8, 2, 2 + lv); m.box(2.3, Y, 2.2, 0.9, 0.3, 0.9, C.kraft);
  },
  depot(m, lv) {
    for (const [i, x] of [-1.95, 0, 1.95].entries()) m.walls(x, Y, -1, 1.95, 3 + lv * 0.4, 4, pick(i, C.metal, C.slate, C.metal)).gable(x, Y + 3 + lv * 0.4, -1, 2.1, 0.8, 4.3, C.metal, C.navy);
    for (let i = 0; i < 4; i++) { const x = ((i + 0.5) / 4 - 0.5) * 5.6; m.box(x, Y, 1.06, 1.1, 1.6, 0.14, C.orange).box(x, Y, 1.13, 0.85, 1.4, 0.12, C.white); }
    m.sign('depot', 0, Y + 1.85, 1.3, 1.1); crates(m, -2.8, 2.3, 5); crates(m, 1, 2.3, 2 + lv); m.box(2.8, Y, -2.7, 0.12, 5.4, 0.12, C.red).ball(2.8, Y + 5.4, -2.7, 0.16, '#ff9d7a', 1);
  },
  builders(m, lv) {
    m.walls(-1.1, Y, -1.4, 3.2, 1.9, 2.4, C.yellow).parapet(-1.1, Y + 1.9, -1.4, 3.2, 2.4, C.dark).door(-1.7, Y, -0.2, C.dark, 0.8, 1.35).win(-0.5, Y + 1.1, -0.2, 1, 0.8, 0, { lit: true }).sign('builders', -1.1, Y + 1.95, 0, 0.9);
    const h = 4 + lv * 0.7; for (let y = 0; y < h; y += 0.8) m.box(1.9, Y + y, -1.8, 0.55, 0.12, 0.55, C.orange).box(1.65, Y + y, -1.55, 0.1, 0.8, 0.1, C.orange).box(2.15, Y + y, -1.55, 0.1, 0.8, 0.1, C.orange).box(1.65, Y + y, -2.05, 0.1, 0.8, 0.1, C.orange).box(2.15, Y + y, -2.05, 0.1, 0.8, 0.1, C.orange);
    m.box(1, Y + h, -1.8, 5, 0.28, 0.28, C.orange).box(2.9, Y + h - 0.6, -1.8, 0.7, 0.6, 0.6, C.slate).box(-0.9, Y + h - 1.4, -1.8, 0.04, 1.4, 0.04, C.dark).box(-0.9, Y + h - 1.8, -1.8, 0.7, 0.4, 0.5, C.brick);
    for (let i = 0; i < 2 + lv; i++) m.box(1.4, Y + i * 0.16, 1.6, 2.6, 0.13, 0.9, C.kraft); for (const x of [-2.4, -1.6]) m.cyl(x, Y, 1.9, 0.06, 0.28, 0.65, C.orange, { seg: 7 });
  },
  fire(m, lv) {
    m.walls(-0.7, Y, -1, 4.2, 2.4, 3.8, C.red).parapet(-0.7, Y + 2.4, -1, 4.2, 3.8, C.white); for (const x of [-1.7, 0.3]) m.box(x, Y, 0.92, 1.6, 1.75, 0.14, C.white).win(x, Y + 1.1, 1, 1.1, 0.5, 0, { lit: true });
    m.sign('fire', -0.7, Y + 2.1, 1.2, 1).walls(2.1, Y, -1.7, 1.4, 4.2 + lv * 0.6, 1.5, tint(C.red, -0.04)).gable(2.1, Y + 4.2 + lv * 0.6, -1.7, 1.8, 0.9, 1.9, C.red, C.white).win(2.1, Y + 3.5 + lv * 0.6, -0.95, 0.7, 0.8, 0, { lit: true }); if (lv > 1) ac(m, -1.6, Y + 2.78, -1.6); if (lv > 2) m.box(-0.7, Y + 2.78, -1.4, 2.2, 1.2, 1.8, C.red);
  },
  dump(m, lv) {
    for (const [i, [x, z, r]] of ([[-1.6, -1.6, 1.4], [0.6, -2, 1.1], [1.9, -1, 0.9]] as const).entries()) m.cyl(x, Y, z, 0.15, r, r * (lv > 2 ? 0.7 : 1.05), pick(i, '#8b8468', '#9a8f72', '#7d7a5f'), { seg: 7 });
    m.cut('trash', -1.3, Y + 0.3, -0.3, 1).cut('trash', 0.8, Y, -0.7, 0.9).walls(-1.9, Y, 1.2, 1.7, 1.4, 1.3, C.sage).box(-1.9, Y + 1.4, 1.2, 2, 0.14, 1.6, m.trim(C.green)).door(-1.9, Y, 1.86, C.dark, 0.6, 1.05).sign('dump', 0.4, Y + 1.1, 2.6, 0.8).box(0.4, Y, 2.55, 0.12, 1.2, 0.12, C.dark);
    for (let i = 0; i < lv; i++) m.box(1.6 + (i % 2) * 0.95, Y, 1 + (i > 1 ? 1 : 0), 0.8, 0.9, 0.8, pick(i, C.green, C.blue, C.yellow)); if (lv > 2) m.cut('tree', 2.6, Y, -2.4, 2.4, { season: true });
  },
};
export const hasRecipe = (def: string) => partsOf(def).every((d) => d in RECIPES);
/** Something enormous that stands on the roof of a two-in-one place, to show what its other half is. Each is about 1.6 wide. */
/** Standing up and facing the street: crust, sauce, cheese, then olives and mushrooms. */
/** A crab pot: a frame with a net over it and a hole somebody will regret. */
function trap(m: Model, x: number, y: number, z: number) {
  m.box(x, y, z, 0.9, 0.4, 0.8, '#c9b98c', { plain: true }); for (const q of [-1, 0, 1]) m.box(x + q * 0.42, y, z, 0.07, 0.43, 0.84, '#7a5a3c', { plain: true }); for (const q of [-1, 1]) m.box(x, y + 0.36, z + q * 0.39, 0.92, 0.07, 0.06, '#7a5a3c', { plain: true });
  m.cyl(x + 0.2, y + 0.2, z + 0.41, 0.11, 0.11, 0.03, '#3a2c20', { rx: HALF, seg: 8 });
}
function pizza(m: Model, x: number, y: number, z: number, r: number) {
  const disc = (dx: number, dy: number, dz: number, k: number, deep: number, c: string) => m.cyl(x + dx * r, y + dy * r, z + dz, r * k, r * k, deep, c, { rx: HALF, seg: k > 0.5 ? 22 : 10 });
  disc(0, 0, 0, 1, 0.24, '#d1914a'); disc(0, 0, 0.22, 0.86, 0.06, '#cf4630'); disc(0, 0, 0.26, 0.79, 0.06, '#ffdf7d');
  ([[-0.4, 0.35, '#cf4630'], [0.35, 0.42, '#5f7030'], [0.5, -0.1, '#cf4630'], [0.05, -0.02, '#fff3dc'], [-0.5, -0.2, '#5f7030'], [0.1, -0.52, '#cf4630'], [-0.05, 0.6, '#fff3dc'], [-0.28, -0.5, '#fff3dc'], [0.45, -0.45, '#5f7030']] as const).forEach(([a, b, c]) => disc(a, b, 0.3, 0.13, 0.07, c));
}
const CROWNS: Record<string, (m: Model, x: number, y: number, z: number) => unknown> = {
  stand: (m, x, y, z) => { m.box(x, y, z, 1.5, 0.6, 1, C.kraft); [C.red, C.orange, C.yellow, C.leaf, C.red].forEach((c, i) => m.ball(x - 0.5 + (i % 3) * 0.5, y + 0.7 + (i > 2 ? 0.35 : 0), z + (i > 2 ? -0.1 : 0.15), 0.32, c)); },
  diner: (m, x, y, z) => m.cyl(x, y, z, 0.8, 0.7, 0.35, C.sand).cyl(x, y + 0.35, z, 0.9, 0.9, 0.16, C.leaf).cyl(x, y + 0.5, z, 0.82, 0.82, 0.3, '#8a5a40').cyl(x, y + 0.8, z, 0.9, 0.9, 0.1, C.yellow, { seg: 4 }).dome(x, y + 0.9, z, 0.85, '#e0a552', 0.8),
  bakery: (m, x, y, z) => { m.put(new T.TorusGeometry(0.65, 0.3, 8, 18).translate(x, y + 0.95, z), '#d99a4e').put(new T.TorusGeometry(0.65, 0.24, 8, 18).translate(x, y + 0.95, z + 0.12), C.pink); for (let i = 0; i < 7; i++) m.box(x + Math.cos(i * 0.9) * 0.65, y + 0.9 + Math.sin(i * 0.9) * 0.65, z + 0.36, 0.2, 0.08, 0.06, pick(i, C.white, C.teal, C.yellow), { rz: i, plain: true }); },
  sweets: (m, x, y, z) => m.cyl(x, y, z, 0.6, 0.06, 1.3, '#d99a4e', { seg: 10 }).ball(x, y + 1.5, z, 0.68, C.pink).ball(x, y + 2.25, z, 0.52, C.cream).ball(x, y + 2.8, z, 0.18, C.red),
  grocery: (m, x, y, z) => { m.box(x, y + 0.5, z, 1.5, 0.75, 0.9, C.metal); for (const q of [-0.5, 0.5]) m.ball(x + q, y + 0.2, z + 0.4, 0.2, C.dark); [C.red, C.yellow, C.leaf].forEach((c, i) => m.ball(x - 0.45 + i * 0.45, y + 1.35, z, 0.32, c)); m.box(x + 0.95, y + 1.2, z, 0.5, 0.12, 0.8, C.red); },
  boutique: (m, x, y, z) => m.cyl(x, y, z, 0.12, 0.3, 0.9, C.dark).cyl(x, y + 0.7, z, 0.3, 0.9, 1, C.pink).cyl(x, y + 1.7, z, 0.42, 0.26, 0.6, C.pink).ball(x, y + 2.4, z, 0.14, C.yellow),
  juice: (m, x, y, z) => m.cyl(x, y, z, 0.62, 0.42, 1.3, '#f6982a', { glow: MARK.lantern }).cyl(x, y + 1.3, z, 0.66, 0.63, 0.25, C.glass).cyl(x + 0.15, y + 1.1, z, 0.06, 0.06, 1.3, C.red, { rz: -0.3, seg: 6 }).cyl(x - 0.5, y + 1, z + 0.05, 0.42, 0.42, 0.14, '#ffc46b', { rx: HALF, seg: 16 }),
  salad: (m, x, y, z) => { m.cyl(x, y, z, 0.9, 0.5, 0.6, C.wood, { seg: 16 }); ([[-0.4, 0.2, 0.34, '#7cc05c'], [0.4, 0.2, 0.34, '#8fce74'], [0, -0.35, 0.38, '#6fb562'], [0.05, 0.5, 0.22, C.red], [0, 0.05, 0.42, '#9ad67e']] as const).forEach(([a, c, r, q]) => m.ball(x + a, y + 0.72, z + c, r, q)); },
  pizza: (m, x, y, z) => pizza(m, x, y + 0.9, z, 0.95),
  catcafe: (m, x, y, z) => m.cyl(x, y, z, 0.8, 0.8, 0.18, C.plum).cut('cat', x, y + 0.15, z, 1.9),
  cafe: (m, x, y, z) => m.cyl(x, y, z, 0.9, 0.9, 0.1, C.white).cyl(x, y + 0.1, z, 0.7, 0.5, 0.95, C.white).cyl(x, y + 1, z, 0.6, 0.6, 0.08, '#80553a').box(x + 0.85, y + 0.4, z, 0.35, 0.12, 0.12, C.white).cut('smoke', x, y + 1.1, z, 0.9, { sway: 0.14 }),
  chocolatier: (m, x, y, z) => m.box(x, y, z, 1.7, 0.65, 1.2, C.red).box(x, y, z, 0.26, 0.7, 1.24, C.yellow, { plain: true }).cut('heart', x, y + 0.6, z, 1.2),
  department: (m, x, y, z) => [[-0.45, 1.3, C.navy], [0.45, 1, C.red]].forEach(([q, h, c]) => m.box(x + +q, y, z, 0.8, +h, 0.5, String(c)).box(x + +q - 0.18, y + +h, z, 0.07, 0.35, 0.07, C.white).box(x + +q + 0.18, y + +h, z, 0.07, 0.35, 0.07, C.white)),
  winebar: (m, x, y, z) => m.cyl(x, y, z, 0.45, 0.5, 0.1, C.white).cyl(x, y + 0.1, z, 0.07, 0.07, 0.75, C.white).cyl(x, y + 0.8, z, 0.85, 0.08, 0.8, '#d98aa0', { seg: 12 }).ball(x + 0.45, y + 1.65, z, 0.2, C.red).box(x + 0.2, y + 1, z, 0.06, 1.3, 0.06, C.wood, { rz: -0.5, plain: true }),
  park: (m, x, y, z) => { m.box(x, y, z, 1.7, 0.4, 1.1, C.brick); m.tree(x - 0.3, z, 1.9, 'tree2', y + 0.4).cut('flowers', x + 0.4, y + 0.35, z + 0.4, 0.7); },
  skatepark: (m, x, y, z) => { m.box(x, y + 0.45, z, 2, 0.14, 0.6, C.teal, { rz: 0.16 }); for (const q of [-0.65, 0.65]) for (const k of [-0.25, 0.25]) m.ball(x + q, y + 0.3 + q * 0.16, z + k, 0.2, C.yellow); },
  putt: (m, x, y, z) => m.cyl(x, y, z, 0.9, 1, 0.16, C.leaf).box(x, y, z, 0.1, 2.2, 0.1, C.white).shape([[0, 0], [1, -0.35], [0, -0.7]], x, y + 2.2, z, 0.06, C.red).ball(x - 0.5, y + 0.4, z + 0.3, 0.27, C.white),
  pool: (m, x, y, z) => m.put(new T.TorusGeometry(0.62, 0.28, 8, 18).rotateX(HALF).translate(x, y + 0.28, z), C.pink).cut('duck', x, y + 0.3, z, 1.4),
  arcade: (m, x, y, z) => m.box(x, y, z, 1.4, 0.55, 1.1, C.dark).cyl(x - 0.2, y + 0.5, z, 0.09, 0.09, 0.9, C.metal).ball(x - 0.2, y + 1.55, z, 0.36, C.red, 0.5).cyl(x + 0.45, y + 0.5, z + 0.2, 0.18, 0.18, 0.16, C.yellow, { glow: 0.8 }),
  records: (m, x, y, z) => m.cyl(x, y - 0.02, z, 0.95, 0.95, 0.14, '#33283a', { rx: HALF, seg: 24 }).cyl(x, y + 0.02, z + 0.06, 0.36, 0.36, 0.1, C.red, { rx: HALF, seg: 18 }).cyl(x, y + 0.03, z + 0.12, 0.09, 0.09, 0.08, C.white, { rx: HALF }),
  karts: (m, x, y, z) => { m.box(x, y + 0.2, z, 1.8, 0.35, 0.9, C.red).box(x - 0.2, y + 0.5, z, 0.5, 0.45, 0.6, C.dark).box(x - 0.85, y + 0.5, z, 0.2, 0.4, 0.9, C.yellow); for (const q of [-0.6, 0.6]) for (const k of [-0.5, 0.5]) m.cyl(x + q, y + 0.12, z + k, 0.27, 0.27, 0.2, '#33283a', { rx: HALF }); },
  cinema: (m, x, y, z) => { m.cyl(x, y, z, 0.72, 0.5, 1.15, C.white, { seg: 10 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; m.box(x + Math.cos(a) * 0.62, y + 0.03, z + Math.sin(a) * 0.62, 0.22, 1.1, 0.08, C.red, { ry: -a + HALF, plain: true }); } for (let i = 0; i < 8; i++) m.ball(x + Math.cos(i * 0.9) * (i > 5 ? 0.15 : 0.45), y + 1.25 + (i > 5 ? 0.25 : 0), z + Math.sin(i * 0.9) * (i > 5 ? 0.15 : 0.45), 0.27, '#fff0c2'); },
  sports: (m, x, y, z) => m.cyl(x, y, z, 0.35, 0.5, 0.25, C.white).ball(x, y + 1, z, 0.85, C.orange).put(new T.TorusGeometry(0.86, 0.04, 5, 24).translate(x, y + 1, z), C.dark).put(new T.TorusGeometry(0.86, 0.04, 5, 24).rotateY(HALF).translate(x, y + 1, z), C.dark),
  casino: (m, x, y, z) => { m.box(x - 0.35, y, z, 0.95, 0.95, 0.95, C.white, { ry: 0.3 }).box(x + 0.6, y, z + 0.3, 0.75, 0.75, 0.75, C.red, { ry: -0.25 }); for (const [a, b] of [[-0.25, 0.2], [0, 0.47], [0.25, 0.74]]) m.ball(x - 0.35 + a + 0.14, y + b, z + 0.47, 0.09, C.dark); m.cut('heart', x, y + 0.95, z, 0.9); },
  aquarium: (m, x, y, z) => m.cyl(x, y, z, 0.7, 0.75, 0.3, C.sand).cut('fish', x, y + 0.35, z, 1.25),
  golf: (m, x, y, z) => m.cyl(x, y, z, 0.5, 0.1, 0.6, C.red).ball(x, y + 1.15, z, 0.72, C.white),
  zoo: (m, x, y, z) => m.cut('giraffe', x, y - 0.05, z, 2.5),
  concert: (m, x, y, z) => m.box(x, y, z, 1.3, 0.25, 0.8, C.dark).cut('guitar', x, y + 0.2, z, 1.7).cut('note', x + 0.9, y + 0.9, z + 0.1, 1.1),
  themepark: (m, x, y, z) => m.cyl(x, y, z, 0.12, 0.3, 0.5, C.metal).cut('balloon', x, y + 0.35, z, 2.2, { sway: 0.06 }),
};
/** Folds a place with two halves: the building is one of them, and its colours, the word over its name and the thing on its roof are the other. */
function foldMix(m: Model, twist: string, main: string, level: number, variant: number) {
  m.stain(twistColour(twist)).over = `twist-${twist}`;
  RECIPES[main](m, level, variant);
  // With no name of its own to hang it on, the word goes over the way in.
  if (m.over) { const c = m.over; m.over = null; for (const q of [-1.3, 1.3]) m.box(q, Y, 2.95, 0.16, 2.5, 0.16, C.wood); m.cut(c, 0, Y + 1.8, 3.06, 0.62, { glow: 0.75 }); }
  // The thing goes on the flattest bit of roof, or by the gate of a place without one.
  const spots = (OPEN_AIR.includes(main) ? [[-2.1, 2.1]] : main === 'stand' ? [[-1.1, -0.9]] : [[-1.5, -1.3], [1.5, -1.3], [-1.6, 0], [1.6, 0], [-1.9, -2], [1.9, -2]]).map(([x, z]) => ({ x, z, ...m.roofAt(x, z, 0.7) }));
  const best = spots.reduce((a, b) => (b.top - b.low < a.top - a.low - 0.1 ? b : a));
  CROWNS[twist](m, best.x, best.top, best.z);
}

/** A little light through the paper after dark, like the walls of a shop. */
const G = MARK.lantern;
/** Big paper models of what residents invent, for the post outside a shop. Each stands on 0 and is about 1.5 wide. */
const SERVED: Record<Vessel, (m: Model, a: string, b: string) => unknown> = {
  glass: (m, a, b) => m.cyl(0, 0, 0, 0.56, 0.4, 1.15, a, { glow: G }).cyl(0, 1.15, 0, 0.58, 0.57, 0.22, b, { glow: G }).cyl(0.2, 1.1, 0, 0.05, 0.05, 1, C.red, { rz: -0.3, seg: 6 }).ball(-0.5, 1.45, 0, 0.27, b, G),
  shake: (m, a, b) => m.cyl(0, 0, 0, 0.5, 0.45, 0.14, C.white).cyl(0, 0.14, 0, 0.56, 0.34, 1.2, a, { glow: G }).cyl(0, 0.65, 0, 0.5, 0.44, 0.2, b).dome(0, 1.34, 0, 0.6, C.white, 0.9, G).ball(0, 1.95, 0, 0.18, C.red).cyl(0.26, 1.4, 0, 0.05, 0.05, 1, C.red, { rz: -0.25, seg: 6 }),
  mug: (m, a, b) => m.cyl(0, 0, 0, 0.68, 0.6, 1, C.blue).cyl(0, 0.98, 0, 0.58, 0.58, 0.08, a, { glow: G }).put(new T.TorusGeometry(0.32, 0.09, 6, 14).translate(0.78, 0.5, 0), C.blue).dome(-0.1, 1.05, 0, 0.3, b, 0.8, G).cut('smoke', 0.1, 1.2, 0, 0.75, { sway: 0.1 }),
  bowl: (m, a, b) => { m.cyl(0, 0, 0, 0.35, 0.42, 0.12, C.white).cyl(0, 0.12, 0, 0.92, 0.45, 0.62, C.blue).cyl(0, 0.5, 0, 0.945, 0.84, 0.12, C.white).cyl(0, 0.72, 0, 0.82, 0.82, 0.1, a, { glow: G }); for (const [x, z] of [[-0.35, 0.2], [0.3, 0.3], [0.05, -0.3]]) m.ball(x, 0.86, z, 0.24, b, G); },
  cone: (m, a, b) => m.cyl(0, 0, 0, 0.5, 0.05, 1.05, '#dba45c', { seg: 10 }).ball(0, 1.25, 0, 0.58, a, G).ball(0, 1.9, 0, 0.44, b, G).ball(0, 2.35, 0, 0.14, C.red),
  sundae: (m, a, b) => m.cyl(0, 0, 0, 0.2, 0.45, 0.25, C.white).cyl(0, 0.25, 0, 0.9, 0.35, 0.55, C.glass).ball(-0.42, 1, 0, 0.44, a, G).ball(0.42, 1, 0, 0.44, a, G).ball(0, 1.2, 0.12, 0.48, b, G).ball(0, 1.75, 0.12, 0.15, C.red),
  jar: (m, a, b) => m.cyl(0, 0, 0, 0.62, 0.62, 1.05, a, { glow: G }).cyl(0, 1.05, 0, 0.5, 0.62, 0.12, a).cyl(0, 1.17, 0, 0.62, 0.62, 0.26, b).box(0, 0.25, 0.56, 0.75, 0.55, 0.12, C.white).ball(0, 0.53, 0.6, 0.16, b),
  pie: (m, a, b) => { m.cyl(0, 0, 0, 0.95, 0.75, 0.42, '#d99a4e').cyl(0, 0.42, 0, 0.8, 0.8, 0.08, a, { glow: G }); for (const q of [-0.35, 0, 0.35]) m.box(q, 0.48, 0, 0.12, 0.08, 1.4, '#e8b56a', { plain: true }).box(0, 0.5, q, 1.4, 0.08, 0.12, '#e8b56a', { plain: true }); for (let i = 0; i < 8; i++) m.ball(Math.cos(i * 0.785) * 0.86, 0.5, Math.sin(i * 0.785) * 0.86, 0.16, i % 2 ? b : '#e8b56a'); },
  plate: (m, a, b) => { m.cyl(0, 0, 0, 1, 0.7, 0.16, C.white); [[-0.45, 0.2, 0.25], [0.45, 0.2, 0.25], [0, 0.2, -0.4], [0, 0.22, 0.45], [0, 0.72, 0.05]].forEach(([x, y, z], i) => m.ball(x, y + 0.24, z, 0.38, i % 2 ? b : a, G)); },
  loaf: (m, a, b) => { m.cyl(0, -0.22, 0, 0.5, 0.5, 1.7, '#d99a4e', { rz: HALF }).box(0, 0, 0, 1.7, 0.5, 0.95, '#d99a4e'); [-0.55, -0.18, 0.18, 0.55].forEach((x, i) => m.box(x, 1.04, 0, 0.14, 0.12, 0.6, i % 2 ? b : a, { ry: 0.4 })); },
  buns: (m, a, b) => { m.cyl(0, 0, 0, 1, 0.7, 0.14, C.white); [[-0.42, 0.14, 0.15], [0.42, 0.14, 0.15], [0, 0.5, 0]].forEach(([x, y, z], i) => m.cyl(x, y, z, 0.45, 0.34, 0.3, '#d99a4e').dome(x, y + 0.3, z, 0.48, i === 1 ? b : a, 0.85, G).ball(x, y + 0.75, z, 0.1, i === 1 ? a : b)); },
  ring: (m, a, b) => { m.put(new T.TorusGeometry(0.62, 0.3, 8, 18).translate(0, 0.92, 0), '#d99a4e').put(new T.TorusGeometry(0.62, 0.25, 8, 18).translate(0, 0.92, 0.11), a, G); for (let i = 0; i < 9; i++) m.box(Math.cos(i * 0.7) * 0.62, 0.88 + Math.sin(i * 0.7) * 0.62, 0.35, 0.2, 0.08, 0.06, b, { rz: i * 1.3, plain: true }); },
  bag: (m, a, b) => { for (const [x, z, r] of [[-0.3, 0, 0.3], [0.28, 0.05, -0.4], [0, -0.08, 0.1], [-0.05, 0.14, 0.9]]) m.cyl(x, 0.95, z, 0.36, 0.36, 0.1, a, { rx: HALF, seg: 9, rz: r, glow: G }); m.box(0, 0, 0, 1.15, 1.05, 0.55, b === '#fff3dc' ? C.red : b).box(0, 0.3, 0.02, 1.17, 0.42, 0.56, C.white).ball(0, 0.52, 0.28, 0.17, a); },
  skewer: (m, a, b) => { m.box(0, 0, 0, 0.1, 2.2, 0.1, C.wood, { plain: true }); [0.55, 0.98, 1.41, 1.84].forEach((y, i) => m.ball(0, y, 0, 0.36, i % 2 ? b : a, G)); },
  taco: (m, a, b) => { const half: [number, number][] = Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * Math.PI) * 0.95, Math.sin((i / 12) * Math.PI) * 0.95]); m.shape(half, 0, 0, 0.22, 0.1, '#f2bd5c').shape(half, 0, 0.12, -0.22, 0.1, '#e5a945'); for (let i = 0; i < 5; i++) { const t = (0.14 + i * 0.18) * Math.PI; m.ball(-Math.cos(t) * 0.78, Math.sin(t) * 0.86, 0, 0.24, i % 2 ? b : a, G); } },
  scarf: (m, a, b) => { m.put(new T.TorusGeometry(0.52, 0.24, 8, 16).rotateX(HALF).scale(1, 1.2, 1).translate(0, 1.5, 0), a, G); for (const [x, h, k] of [[-0.05, 1.35, 0], [0.38, 1.05, 1]]) for (let i = 0; i < 5; i++) m.box(x, 1.4 - ((i + 1) * h) / 5, 0.55 + k * 0.06, 0.38, h / 5, 0.1, i % 2 ? b : a, { plain: true }); },
  sweater: (m, a, b) => { m.box(0, 0, 0, 1.05, 1.35, 0.42, a, { glow: G }).cyl(0, 1.33, 0, 0.3, 0.34, 0.16, b); for (const q of [-1, 1]) m.box(q * 0.72, 0.3, 0, 0.34, 1.05, 0.36, a, { rz: q * 0.38 }).box(q * 0.92, 0.18, 0, 0.36, 0.2, 0.38, b, { rz: q * 0.38, plain: true }); for (const y of [0, 0.55, 0.85]) m.box(0, y, 0, 1.07, 0.16, 0.44, b, { plain: true }); },
  hat: (m, a, b) => m.cyl(0, 0, 0, 1, 1, 0.1, a, { glow: G, seg: 18 }).cyl(0, 0.1, 0, 0.5, 0.6, 0.85, a, { glow: G }).cyl(0, 0.12, 0, 0.6, 0.63, 0.25, b).ball(0.5, 0.35, 0.35, 0.16, C.white),
  jacket: (m, a, b) => { m.box(0, 0, 0, 1.1, 1.3, 0.46, a, { glow: G }).box(0, 0, 0.03, 0.07, 1.2, 0.46, C.metal, { plain: true }); for (const q of [-1, 1]) m.box(q * 0.74, 0.28, 0, 0.36, 1.02, 0.4, a, { rz: q * 0.34 }).box(q * 0.24, 1.02, 0.2, 0.34, 0.36, 0.14, b, { rz: q * 0.5, plain: true }).box(q * 0.3, 0.3, 0.24, 0.26, 0.08, 0.04, b, { plain: true }); m.box(0, 1.28, -0.05, 0.6, 0.18, 0.4, b, { plain: true }); },
  boots: (m, a, b) => { for (const [x, z] of [[-0.42, 0.05], [0.42, -0.1]]) m.box(x, 0, z, 0.62, 0.14, 1.1, b).box(x, 0.14, z - 0.22, 0.56, 1.25, 0.6, a, { glow: G }).box(x, 0.14, z + 0.28, 0.54, 0.42, 0.5, a).box(x, 1.3, z - 0.22, 0.6, 0.2, 0.64, b); },
};
export const foldDish = (m: Model, form: string, goods: Good[]) => { SERVED[VESSEL[form]](m, ...mixOf(goods)); return m; };
/** What a dish stands on: a post with a little shelf, out by the street. */
export const POST = { x: 2.55, z: 2.6, high: 1.75, size: 1.15 };
export const foldPost = (m: Model, classic: boolean) => { m.box(0, 0.1, 0, 0.16, POST.high - 0.2, 0.16, C.wood).cyl(0, POST.high - 0.12, 0, 0.85, 0.6, 0.12, classic ? C.yellow : C.white, { seg: 18 }); if (classic) m.cut('star', 0, 0.75, 0.2, 0.85, { glow: 0.8 }); return m; };
/** Somebody in there is having an idea. */
export const foldBulb = (m: Model) => { m.cyl(0, 0, 0, 0.22, 0.16, 0.16, C.dark).cyl(0, 0.16, 0, 0.3, 0.26, 0.26, C.metal).cyl(0, 0.4, 0, 0.5, 0.3, 0.3, '#ffe27a', { glow: 1.3 }).ball(0, 1.05, 0, 0.62, '#ffe27a', 1.3); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; m.box(Math.cos(a) * 1.1, 1.02 + Math.sin(a) * 1.1, 0, 0.36, 0.1, 0.08, '#ffc629', { rz: a, plain: true, glow: 1 }); } return m; };

export function foldStructure(m: Model, def: string, level: number, variant: number) {
  const r = RECIPES[def], parts = STRUCTURES[def]?.parts;
  if (parts) foldMix(m, parts[0], parts[1], level, variant);
  else if (r) r(m, level, variant);
  // A building added to data.ts still gets a home of its own until someone folds it properly.
  else { m.walls(0, Y, -0.9, 4.4, 1.6 + level * 0.8, 3.6, C.kraft).parapet(0, Y + 1.6 + level * 0.8, -0.9, 4.4, 3.6, C.white).facade(0, -0.9, 4.4, 3.6, Y + 1.3, 3, 0.9, 0.9); if (STRUCTURES[def]?.crops) m.box(0, Y, 1.4, 5.6, 0.1, 3, C.soil); }
  return m;
}

// ---- fields
interface Plot { cols: number; rows: number; x: number; z0: number; z1: number; tall: number; bed?: string }
const PLOTS: Record<string, Plot> = {
  farm: { cols: 7, rows: 4, x: 2.75, z0: -0.5, z1: 2.6, tall: 1.15, bed: C.soil }, treefarm: { cols: 5, rows: 4, x: 2.5, z0: -0.7, z1: 2.5, tall: 1.9 }, mushroom: { cols: 6, rows: 3, x: 2.6, z0: -0.1, z1: 2.5, tall: 0.95, bed: '#7a5a48' },
  pasture: { cols: 4, rows: 3, x: 2.4, z0: -0.6, z1: 2.2, tall: 1.15 }, greenhouse: { cols: 6, rows: 4, x: 2.4, z0: -1.9, z1: 2, tall: 1.5, bed: '#8a6548' }, vineyard: { cols: 5, rows: 4, x: 2.6, z0: -0.8, z1: 2.5, tall: 1.4, bed: '#b99a72' },
};
/** How grown each row is: 0 bare, then sprouting, growing and ripe. Rows ripen from the back, and are picked in the same order. */
export function rowsOf(def: string, f: Farm): number[] {
  const n = PLOTS[def]?.rows ?? 4, done = (i: number) => f.progress / (100 / n) > i;
  return Array.from({ length: n }, (_, i) => {
    if (f.phase === 'till') return done(i) ? 0 : -1;
    if (f.phase === 'plant') return done(i) ? 1 : 0;
    if (f.phase === 'harvest') return done(i) ? 0 : 3;
    return Math.min(3, 1 + Math.floor((f.progress + i * 6) / 34));
  });
}
export function foldField(m: Model, def: string, crop: Good, rows: number[]) {
  const p = PLOTS[def] ?? PLOTS.farm, gap = (p.z1 - p.z0) / (p.rows - 1), wool = crop === 'wool', rice = crop === 'rice';
  if (p.bed) m.box(0, Y - 0.02, (p.z0 + p.z1) / 2, p.x * 2 + 0.6, 0.08, p.z1 - p.z0 + 0.9, rice ? '#c8d8cf' : p.bed);
  rows.forEach((stage, i) => {
    const z = p.z0 + i * gap;
    if (p.bed && stage >= 0) m.box(0, Y + 0.05, z, p.x * 2 + 0.2, 0.1, gap * 0.5, tint(p.bed, stage ? -0.05 : -0.02), { plain: true });
    if (stage < 1 && !wool) return;
    for (let c = 0; c < p.cols; c++) {
      const jog = (m.roll() - 0.5) * 0.18, x = ((c + 0.5) / p.cols - 0.5) * p.x * 2 + jog, k = [0.72, 0.8, 0.9, 1][Math.max(0, stage)] * (0.92 + m.roll() * 0.16);
      if (stage === 1 && !wool) m.cut('sprout', x, Y + 0.08, z + jog, p.tall * 0.75, { sway: 0.02 });
      else m.cut(crop, x + (wool ? jog * 4 : 0), Y + 0.06, z + (wool ? jog * 3 : jog), p.tall * (stage === 2 && !wool ? 0.68 : k), { sway: wool ? 0 : 0.035 });
    }
  });
  return m;
}

// ---- building sites
/** waiting: pegs and string. ready: its lumber has come. working: scaffold up to `height`. */
export function foldSite(m: Model, stage: 'waiting' | 'ready' | 'working', height: number) {
  const [w, d] = [6, 5.2];
  if (stage !== 'working') {
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) m.box(x, Y, z, 0.14, 0.75, 0.14, C.wood).box(x, Y + 0.6, z, 0.16, 0.16, 0.16, C.red);
    for (const z of [-d / 2, d / 2]) m.box(0, Y + 0.5, z, w, 0.05, 0.05, C.white, { plain: true }); for (const x of [-w / 2, w / 2]) m.box(x, Y + 0.5, 0, 0.05, 0.05, d, C.white, { plain: true });
    if (stage === 'ready') for (let i = 0; i < 9; i++) m.box(-0.6 + (i % 3) * 0.75, Y + Math.floor(i / 3) * 0.24, 0.2, 0.62, 0.2, 2.8, i % 2 ? C.kraft : C.wood);
    return m;
  }
  const h = Math.max(1.6, height + 0.5), poles = [-w / 2, 0, w / 2];
  for (const x of poles) for (const z of [-2.95, 1.75]) m.box(x, Y, z, 0.12, h, 0.12, C.wood);
  for (let y = 1.5; y < h; y += 1.7) { for (const z of [-2.95, 1.75]) m.box(0, Y + y, z, w + 0.3, 0.1, 0.45, C.kraft); for (const x of [-w / 2, w / 2]) m.box(x, Y + y, -0.6, 0.4, 0.1, 4.8, C.kraft); }
  for (const x of [-2.2, 0.2, 2.4]) m.cyl(x, Y, 2.65, 0.05, 0.26, 0.6, C.orange, { seg: 7 });
  return m;
}

// ---- things that drive. Forward is +z.
/** The blimp, nose towards +x. It is about 15 long. */
export function foldBlimp(m: Model) {
  const body = (r: number, c: string) => { const g = new T.SphereGeometry(r, 16, 10); g.rotateZ(HALF); g.scale(2.5, 1, 1); return m.put(g, c); };
  body(3, '#f3e3b6');
  for (const x of [-2.9, 2.9]) m.cyl(x, -0.35, 0, 2.84, 2.84, 0.7, C.red, { rz: HALF, seg: 16 });
  m.box(-6.4, -2.6, 0, 2.2, 5.2, 0.2, '#5b90b8').box(-6.4, -0.1, 0, 2.2, 0.2, 5.2, '#5b90b8').box(0, -3.7, 0, 3.4, 0.9, 1.2, '#40527f').box(0.3, -3.35, 0, 2.6, 0.35, 1.26, '#fff2c4', { glow: 1.1 });
  return m;
}
export function foldVehicle(m: Model, kind: VehicleKind | 'train' | 'plane' | 'kart' | 'buggy', cargo?: string) {
  if (kind === 'kart') {
    m.box(0, 0.12, 0, 0.62, 0.22, 1.1, cargo ?? C.red).box(0, 0.12, 0.62, 0.8, 0.12, 0.2, C.white).box(0, 0.3, -0.42, 0.56, 0.42, 0.14, C.dark).box(0, 0.36, 0.34, 0.3, 0.16, 0.08, C.dark);
    for (const z of [-0.38, 0.38]) for (const x of [-0.4, 0.4]) m.cyl(x, 0.02, z, 0.17, 0.17, 0.16, C.dark, { rz: HALF, seg: 8 });
    return m;
  }
  if (kind === 'buggy') {
    m.box(0, 0.26, 0, 0.5, 0.18, 1.15, cargo ?? C.red).box(0, 0.4, 0.4, 0.42, 0.14, 0.34, cargo ?? C.red).box(0, 0.42, -0.42, 0.44, 0.24, 0.24, C.dark); for (const x of [-0.24, 0.24]) m.box(x, 0.42, -0.24, 0.05, 0.6, 0.05, C.dark, { plain: true }).box(x, 0.98, -0.02, 0.05, 0.05, 0.5, C.dark, { plain: true }); m.box(0, 1.02, -0.24, 0.53, 0.05, 0.05, C.dark, { plain: true });
    for (const z of [-0.42, 0.44]) for (const x of [-0.42, 0.42]) m.cyl(x, 0.1, z, 0.25, 0.25, 0.2, C.dark, { rz: HALF, seg: 9 }); m.box(-0.2, 0.5, -0.5, 0.03, 1.1, 0.03, C.white, { plain: true }).shape([[0, 0], [0.3, -0.1], [0, -0.2]], -0.2, 1.6, -0.5, 0.02, C.orange, { ry: HALF });
    return m;
  }
  if (kind === 'train') {
    m.box(0, 0.25, 0.75, 0.85, 0.75, 0.9, C.red).box(0, 0.25, 0.42, 0.85, 1.15, 0.4, C.red).box(0, 1.38, 0.42, 0.98, 0.1, 0.55, C.dark).cyl(0, 0.95, 0.95, 0.17, 0.1, 0.42, C.dark, { seg: 8 }).box(0, 0.45, 1.21, 0.4, 0.3, 0.05, '#fff2c4', { glow: 1.2 }).box(0, 0.3, -0.65, 0.88, 1, 1.35, C.yellow).box(0, 1.3, -0.65, 0.98, 0.1, 1.45, C.white);
    for (const z of [-1, -0.35]) for (const x of [1, -1]) m.win(x * 0.44, 0.9, z, 0.42, 0.42, x * HALF, { lit: true, bars: false }); for (const z of [-1, -0.3, 0.5, 0.95]) for (const x of [-0.4, 0.4]) m.cyl(x, -0.02, z, 0.2, 0.2, 0.1, C.dark, { rz: HALF, seg: 9 });
    return m;
  }
  if (kind === 'plane') {
    m.cyl(0, -0.75, 0, 0.34, 0.34, 2.2, C.white, { rx: HALF, seg: 10 }).ball(0, 0.35, 1.1, 0.34, C.red).cyl(0, -0.02, -1.35, 0.34, 0.12, 0.75, C.white, { rx: HALF, seg: 10 }).box(0, 0.22, 0.15, 3.2, 0.09, 0.75, C.red).box(0, 0.4, -1.5, 1.2, 0.07, 0.4, C.red).shape([[0, 0], [0.55, 0], [0.1, 0.75], [-0.12, 0.75]], 0, 0.45, -1.5, 0.08, C.red, { ry: HALF });
    for (const x of [-0.9, 0.9]) m.cyl(x, -0.12, 0.35, 0.15, 0.15, 0.55, C.slate, { rx: HALF, seg: 8 }); m.box(0, 0.42, 1, 0.5, 0.16, 0.3, C.glass); for (const z of [-0.6, -0.1, 0.4]) for (const x of [1, -1]) m.win(x * 0.34, 0.42, z, 0.2, 0.2, x * HALF, { lit: true, bars: false });
    return m;
  }
  const wheels = (...z: number[]) => { for (const q of z) for (const x of [-0.5, 0.5]) m.cyl(x, 0.02, q, 0.25, 0.25, 0.16, C.dark, { rz: HALF, seg: 9 }); };
  const cab = (c: string, z: number) => m.box(0, 0.25, z, 1.02, 1, 0.8, c).box(0, 0.72, z + 0.38, 0.84, 0.38, 0.06, C.glass).box(0, 0.35, z + 0.41, 0.8, 0.12, 0.04, '#fff2c4', { glow: 1.2 });
  if (kind === 'bus') { m.box(0, 0.28, 0, 1.15, 1.35, 3.6, C.yellow).box(0, 0.4, 0, 1.19, 0.16, 3.64, C.red, { plain: true }); for (const z of [-1.2, -0.4, 0.4, 1.2]) for (const x of [1, -1]) m.win(x * 0.575, 1.18, z, 0.6, 0.5, x * HALF, { lit: true, bars: false }); m.win(0, 1.15, 1.8, 0.9, 0.55, 0, { lit: true, bars: false }); wheels(-1.2, 1.2); return m; }
  if (kind === 'fire') { cab(C.red, 1.05); m.box(0, 0.28, -0.35, 1.1, 0.95, 2, C.red).box(0, 1.23, -0.4, 0.4, 0.12, 2.6, C.white).box(0, 1.24, 1.05, 0.5, 0.18, 0.2, '#6fb7ff', { glow: 1.4 }); wheels(-0.9, 1); return m; }
  if (kind === 'garbage') { cab(C.green, 0.95); m.box(0, 0.28, -0.4, 1.15, 1.35, 1.9, tint(C.green, -0.06)).box(0, 0.5, -1.4, 0.9, 0.8, 0.16, C.dark); wheels(-0.9, 0.95); return m; }
  const long = kind === 'supplier' ? 0.5 : 0;
  cab(kind === 'supplier' ? C.brick : C.blue, 0.9 + long); m.box(0, 0.28, -0.4, 1.1, 0.16, 1.9 + long * 1.6, C.white);
  if (kind === 'supplier') { if (cargo) for (let i = 0; i < 6; i++) m.box(-0.3 + (i % 3) * 0.3, 0.44 + Math.floor(i / 3) * 0.28, -0.4, 0.27, 0.25, 2.3, i % 2 ? C.kraft : C.wood); }
  else { for (const x of [-0.52, 0.52]) m.box(x, 0.44, -0.4, 0.07, 0.42, 1.9, C.white); if (cargo) for (const [x, z] of [[-0.24, -0.95], [0.24, -0.95], [-0.24, -0.35], [0.24, -0.35], [0, 0.2]]) m.box(x, 0.44, z, 0.46, 0.62, 0.52, cargo); }
  wheels(-0.9, 0.85 + long);
  return m;
}
/** A town bus or a subway train, in the colour of its line. */
export function foldCar(m: Model, kind: TransitKind, colour: string) {
  const wheels = (...z: number[]) => { for (const q of z) for (const x of [-0.5, 0.5]) m.cyl(x, 0.02, q, 0.24, 0.24, 0.16, C.dark, { rz: HALF, seg: 9 }); }, windows = (z: number[], y: number, w: number) => { for (const q of z) for (const x of [1, -1]) m.win(x * 0.56, y, q, w, 0.46, x * HALF, { lit: true, bars: false }); };
  if (kind === 'bus') {
    m.box(0, 0.26, 0, 1.12, 0.62, 3.1, colour).box(0, 0.88, 0, 1.1, 0.56, 3.06, C.white).box(0, 1.44, 0, 1.16, 0.12, 3.14, colour).box(0, 1.56, -0.5, 0.6, 0.14, 0.9, C.white).box(0, 0.4, 1.56, 0.86, 0.12, 0.05, '#fff2c4', { glow: 1.2 });
    windows([-1.05, -0.35, 0.35, 1.05], 1.15, 0.56); m.win(0, 1.14, 1.54, 0.9, 0.48, 0, { lit: true, bars: false }); wheels(-1, 1);
  } else {
    for (const z of [-1.7, 1.7]) { m.box(0, 0.1, z, 1.12, 1.15, 3.2, C.white).box(0, 0.42, z, 1.16, 0.26, 3.22, colour, { plain: true }).box(0, 1.25, z, 1, 0.1, 3.05, colour); windows([z - 1.05, z - 0.35, z + 0.35, z + 1.05], 0.98, 0.5); }
    m.box(0, 0.2, 0, 0.7, 0.8, 0.3, C.dark); for (const z of [-3.31, 3.31]) m.box(0, 0.75, z, 0.8, 0.4, 0.04, C.glass).box(0, 0.25, z, 0.7, 0.12, 0.05, '#fff2c4', { glow: 1.2 });
  }
  return m;
}
/** A shelter with a flag, or the stairs down to a station. Both face the road. */
export function foldStop(m: Model, kind: TransitKind) {
  if (kind === 'bus') {
    for (const x of [-0.95, 0.95]) m.box(x, 0, -0.1, 0.1, 1.5, 0.1, C.dark);
    m.box(0, 1.5, 0, 2.2, 0.1, 0.75, C.red).box(0, 0.35, -0.16, 1.8, 0.95, 0.05, C.glass).box(0, 0.3, 0.02, 1.3, 0.1, 0.3, C.wood).box(1.45, 0, 0.1, 0.08, 2.3, 0.08, C.dark).box(1.45, 1.8, 0.16, 0.5, 0.5, 0.06, C.blue).box(1.45, 1.95, 0.2, 0.28, 0.2, 0.03, C.white);
  } else {
    m.box(0, 0, 0, 2, 0.06, 0.8, C.dark); for (let i = 0; i < 4; i++) m.box(-0.6 + i * 0.35, 0.02, 0, 0.3, 0.05 + i * 0.05, 0.66, C.walk);
    m.box(0, 0, -0.36, 2.1, 0.6, 0.1, C.green).box(0, 0, 0.36, 2.1, 0.6, 0.1, C.green).box(-1, 0, 0, 0.1, 0.6, 0.8, C.green);
    for (const z of [-0.36, 0.36]) m.box(1, 0, z, 0.1, 1.5, 0.1, C.green).ball(1, 1.62, z, 0.2, '#fff2c4', 1.2);
    m.box(1, 1.15, 0, 0.1, 0.36, 0.66, C.white);
  }
  return m;
}
