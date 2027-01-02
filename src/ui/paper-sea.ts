/** Folds everything beyond the edge of the map: the beach, the sea, the bridge to the mainland, piers, boats and ships. */
import { inMap, landRects, landsSouth, districtAt, isDeveloped, islandOf, type GameState } from '../sim';
import { MARK, Model, PAPER as C, dice } from './paper-kit';
import { rim, type Spot } from './outline';
import { PITCH } from './paper-size';
import { PIER, pierEnd } from './theme';

/** How far the sea reaches beyond the map before the board ends, in blocks, and how high it lies. */
export const SEA = { wide: 3, y: -0.72 };
/** The pavement and road round the outermost blocks end here, measured from the middle of a block. Piers start from it. */
const QUAY = PITCH / 2 + 1.1;
const box = (s: GameState) => { const { c0, r0, cols, rows } = islandOf(s); return { x0: c0 * PITCH, x1: (c0 + cols) * PITCH, z0: r0 * PITCH, z1: (r0 + rows) * PITCH }; };

/** A line right round the island, `out` from the edge of its blocks, wandering up to `sway` further. Never closer, so it can't cut into a road. */
function coast(s: GameState, out: number, sway: number, seed: number): Spot[] {
  const bends = rim(islandOf(s), PITCH, out, 5), roll = dice(seed), waves = [1.7, 3.1, 6.3].map((k) => ({ k: Math.round(k * 7), at: roll() * 6 })), pts: Spot[] = [];
  bends.forEach(({ from, at, to }, i) => {
    for (let k = 0; k < 5; k++) { const t = k / 5, u = 1 - t; pts.push([u * u * from[0] + 2 * u * t * at[0] + t * t * to[0], u * u * from[1] + 2 * u * t * at[1] + t * t * to[1]]); }
    const b = bends[(i + 1) % bends.length].from, n = Math.max(1, Math.round(Math.hypot(b[0] - to[0], b[1] - to[1]) / 1.6)); for (let k = 0; k < n; k++) pts.push([to[0] + ((b[0] - to[0]) * k) / n, to[1] + ((b[1] - to[1]) * k) / n]);
  });
  const all = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05; });
  return all.map((p, i) => {
    const a = all[(i + all.length - 1) % all.length], b = all[(i + 1) % all.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = (i / all.length) * Math.PI * 2, by = sway * (0.5 + waves.reduce((n, w) => n + Math.sin(t * w.k + w.at), 0) / 6);
    return [p[0] + ((b[1] - a[1]) / len) * by, p[1] - ((b[0] - a[0]) / len) * by];
  });
}
const lay = (m: Model, pts: Spot[], low: number, top: number, c: string, glow = 0) => m.lay(() => m.shape(pts.map(([x, z]) => [x, -z]), 0, 0, 0, top - low, c, { glow }), (low + top) / 2);

/** The board, the sea on it and the beach round the town. `wild` is the colour of the forest floor in a district. */
export function foldCoast(m: Model, s: GameState, wild: (open: boolean) => string) {
  const { x0, x1, z0, z1 } = box(s), e = SEA.wide * PITCH, x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0 + e * 2, d = z1 - z0 + e * 2, { gate, climate } = islandOf(s), dry = climate === 'desert';
  m.box(x, -1.35, z, w + 2.4, 0.3, d + 2.4, C.kraft).box(x, -1.05, z, w + 1.6, 0.2, d + 1.6, C.white).box(x, -0.86, z, w, SEA.y + 0.86, d, '#a9cbe2', { glow: MARK.water, plain: true });
  lay(m, coast(s, 7.6, 3.4, 5), SEA.y - 0.06, SEA.y + 0.035, '#e6f5fb', MARK.water);
  lay(m, coast(s, 3.5, 2, 11), SEA.y, SEA.y + 0.07, '#ffffff');
  // The sand round a volcano is black, and up north there are only pebbles.
  lay(m, coast(s, 2.3, 2, 11), SEA.y, -0.15, { volcanic: '#77717c', northern: '#b4bcc2', mild: C.sand, tropical: C.sand, desert: '#f6e2ae' }[climate]);
  // Where the forest runs down to the beach, its edge is ragged. Along a road there is only sand.
  for (const q of landRects(s)) for (let r = q.r0; r < q.r1; r++) for (let c = q.c0; c < q.c1; c++) for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    if (inMap(s, c + a, r + b)) continue;
    const roll = dice((c + 40) * 91 + (r + 40) * 53 + a * 7 + b), px = (c + 0.5 + a / 2) * PITCH, pz = (r + 0.5 + b / 2) * PITCH, along = (u: number, out: number): Spot => [px + a * out - b * u, pz + b * out + a * u];
    if (landsSouth(s) ? b > 0 && r === gate.y - 1 && (c === gate.x || c === gate.x - 1) : c === gate.x && a < 0 && (r === gate.y || r === gate.y - 1)) { /* the bridge lands here */ }
    else if (roll() < 0.55) { const [rx, rz] = along((roll() - 0.5) * 7, 2.1 + roll() * 0.8), big = roll(); m.cyl(rx, -0.3, rz, 0.2 + big * 0.25, 0.4 + big * 0.35, 0.4 + big * 0.4, dry ? (big < 0.5 ? '#c99f72' : '#b88a5f') : big < 0.5 ? '#b5afa6' : '#a19c98', { seg: 5 }); }
    if (isDeveloped(s, c, r)) continue;
    const green = wild(s.districts.includes(districtAt(s, c, r)?.id ?? ''));
    for (let k = 0; k < 4; k++) {
      const big = 1 + roll() * 0.9, [bx, bz] = along(-3.75 + k * 2.5 + (roll() - 0.5) * 0.9, -0.35);
      m.cyl(bx, -0.2, bz, big, big, 0.085, green, { seg: 9 });
      if (roll() < (dry ? 0.2 : 0.4)) m.cut(dry ? 'scrub' : 'bush', bx + a * 0.5, -0.12, bz + b * 0.5 + 0.1, 0.6 + roll() * 0.4);
    }
  }
}

/** Strips of waves cut like stage scenery. There are two sets, which slide past each other. */
export function foldWaves(m: Model, s: GameState, set: number) {
  const { x0, x1, z0, z1 } = box(s), e = SEA.wide * PITCH, roll = dice(31 + set * 17), south = landsSouth(s), gate = islandOf(s).gate[south ? 'x' : 'y'] * PITCH;
  const strip = (x: number, z: number, n: number) => {
    const w = 1.15, pts: Spot[] = [[-n * w * 0.5, -0.12]];
    for (let i = 0; i < n; i++) for (let k = i ? 1 : 0; k <= 5; k++) { const t = k / 5; pts.push([(i - n / 2 + t) * w, 0.08 + Math.sin(t * Math.PI) * 0.42]); }
    pts.push([n * w * 0.5, -0.12]);
    m.shape(pts, x, SEA.y + 0.06, z, 0.09, '#b9e2ee');
  };
  // As many for its size on a small island as on a big one.
  const count = Math.round((74 * (x1 - x0 + z1 - z0 + e * 4)) / 500);
  for (let i = 0; i < count; i++) {
    const t = roll(), side = Math.floor(roll() * 4), out = 11 + roll() * (e - 13), n = 3 + Math.floor(roll() * 4), x = side < 2 ? x0 - e + 4 + t * (x1 - x0 + e * 2 - 8) : side === 2 ? x0 - out : x1 + out, z = side === 0 ? z0 - out : side === 1 ? z1 + out : z0 + t * (z1 - z0);
    if (south ? z > z1 && Math.abs(x - gate) < 6 : x < x0 && Math.abs(z - gate) < 2.2) continue;
    strip(Math.max(x0 - e + 4, Math.min(x1 + e - 4, x)), z, n);
  }
  // More of them where the island leaves room inside its own corners.
  const { c0, r0, cols, rows, shape } = islandOf(s);
  if (shape) for (let r = r0; r < r0 + rows; r++) for (let c = c0; c < c0 + cols; c++) if (roll() < 0.3 && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => !inMap(s, c + a, r + b)))) strip((c + 0.3 + roll() * 0.4) * PITCH, (r + roll()) * PITCH, 3);
}

/** The road in from the mainland, hung from two towers. It ends under the arch with the town's name on. */
export function foldBridge(m: Model, s: GameState) {
  const { x0 } = box(s), z = islandOf(s).gate.y * PITCH, far = x0 - SEA.wide * PITCH - 0.8, near = x0 - 1, towers = [x0 - 10.5, x0 - 22.5], high = 5.6, dip = 1.1, beside = 1.3;
  m.box((far + near) / 2, -0.34, z, near - far, 0.335, 2.3, C.road, { plain: true }).box((far + near) / 2, -0.42, z, near - far, 0.1, 2.9, C.white);
  for (let x = near - 1; x > far + 1; x -= 2) m.sheetAt(x, 0.012, z, 0.8, 0.15, '#fbf6ea');
  for (const q of [-1, 1]) {
    m.box((far + near) / 2, 0.32, z + q * beside, near - far, 0.09, 0.09, C.white, { plain: true });
    for (let x = near - 0.4; x > far; x -= 1.5) m.box(x, -0.1, z + q * beside, 0.1, 0.45, 0.1, C.white, { plain: true });
    for (const t of towers) m.box(t, -0.9, z + q * (beside + 0.22), 0.6, high + 0.9, 0.42, C.red);
    // Each cable sags from the top of one tower to the next, with straps down to the road.
    for (const [a, b, ya, yb] of [[far + 0.6, towers[1], 0.5, high], [towers[1], towers[0], high, high], [towers[0], near - 0.6, high, 0.5]]) for (let i = 0, n = 9; i < n; i++) {
      const y = (t: number) => ya + (yb - ya) * t - (ya === yb ? high - dip : 2.1) * Math.sin(t * Math.PI), t0 = i / n, t1 = (i + 1) / n, xa = a + (b - a) * t0, xb = a + (b - a) * t1, h = y(t1) - y(t0), mid = (y(t0) + y(t1)) / 2;
      m.box((xa + xb) / 2, mid - 0.05, z + q * (beside + 0.1), Math.hypot(xb - xa, h) + 0.04, 0.1, 0.1, C.red, { rz: Math.atan2(h, xb - xa), plain: true });
      if (i && y(t0) > 0.6) m.box(xa, 0.3, z + q * (beside + 0.1), 0.05, y(t0) - 0.3, 0.05, C.white, { plain: true });
    }
  }
  for (const t of towers) m.box(t, high - 0.6, z, 0.5, 0.45, beside * 2 + 0.4, C.red).box(t, 2.9, z, 0.4, 0.35, beside * 2 + 0.4, C.red).box(t, -0.9, z, 1.6, 0.35, 4.2, C.slate);
  for (const q of [-1, 1]) m.box(x0 - 3.2, -0.55, z + q * 2.1, 0.5, 5.2, 0.5, C.white);
  m.box(x0 - 3.2, 4.2, z, 0.4, 0.3, 5.4, C.wood);
}

/** Where an island without a bridge is reached from: a wooden pier, a ferry tied up at the end of it, and the same arch with the town's name on. */
export function foldLanding(m: Model, s: GameState) {
  // Everything is measured out from the shore, and along it from the middle of the pier, so that it can stand on the west coast or the south.
  const { x0, z1 } = box(s), south = landsSouth(s), { gate } = islandOf(s), at = gate[south ? 'x' : 'y'] * PITCH, far = 15, head = south ? 1.5 : 2.5;
  const spot = (out: number, along: number): Spot => (south ? [at + along, z1 + out] : [x0 - out, at + along]);
  const block = (out: number, along: number, y: number, w: number, h: number, d: number, c: string) => { const [x, z] = spot(out, along); m.box(x, y, z, south ? d : w, h, south ? w : d, c); };
  const post = (out: number, along: number, y: number, top: number, foot: number, h: number, c: string, seg = 7) => { const [x, z] = spot(out, along); m.cyl(x, y, z, top, foot, h, c, { seg }); };
  for (let out = 1, i = 0; out < far; out += 0.5, i++) block(out, 0, -0.13, 0.46, 0.13, out > far - 2.6 ? head * 2 : 2.3, i % 2 ? C.wood : C.kraft);
  for (let out = 2; out < far; out += 2) for (const q of [-1, 1]) post(out, q * 1.2, -0.95, 0.13, 0.13, 1.35, C.wood);
  for (const q of [-1, 1]) { const k = q * (head - 0.3); post(far - 0.3, q * (head - 0.1), -0.95, 0.15, 0.15, 1.5, C.wood); post(far - 2.3, k, 0, 0.05, 0.08, 1.8, C.navy, 6); const [x, z] = spot(far - 2.3, k); m.ball(x, 1.85, z, 0.18, '#fff2c4', 1.3); }
  const k = head - 0.8; block(far - 1.3, k, 0, 0.7, 0.55, 0.6, C.kraft); block(far - 1.2, -k - 0.1, 0, 0.6, 0.4, 0.5, C.teal); block(far - 1.9, -k, 0, 0.5, 0.6, 0.5, C.red);
  for (const q of [-1, 1]) block(3.2, q * 2.1, -0.55, 0.5, 5.2, 0.5, C.white);
  block(3.2, 0, 4.2, 0.4, 0.3, 5.4, C.wood);
}
/** The ferry at the end of that pier, about six long, with its bow towards +z. */
export function foldFerry(m: Model) {
  hull(m, 1.05, 6.2, -0.12, 0.6, C.teal); hull(m, 1.1, 6.3, 0.46, 0.12, C.white);
  m.box(0, 0.56, -0.5, 1.7, 0.85, 3.2, C.cream).box(0, 1.41, -0.5, 1.95, 0.1, 3.5, C.white).box(0, 1.5, 0.3, 1.2, 0.6, 1, C.cream).box(0, 2.1, 0.3, 1.4, 0.1, 1.2, C.teal);
  for (const q of [1, -1]) for (let i = 0; i < 4; i++) m.win(q * 0.85, 1, -1.65 + i * 0.78, 0.5, 0.4, (q * Math.PI) / 2, { lit: true, bars: false });
  m.win(0, 1.8, 0.8, 0.9, 0.34, 0, { lit: true, bars: false }).cyl(0, 1.5, -1.5, 0.22, 0.28, 0.85, C.red, { seg: 10 }).box(0, 2.2, 0.3, 0.06, 0.8, 0.06, C.wood, { plain: true });
  return m;
}

/** What a place by the sea has out on the water. The sea is towards +z, and the middle of its block is 0,0. */
export function foldPier(m: Model, kind: 'dock' | 'cruise' | 'port' | 'resort', level: number) {
  const post = (x: number, z: number, up = 0.35) => m.cyl(x, -0.95, z, 0.13, 0.13, 0.95 + up, C.wood, { seg: 7 });
  const planks = (x: number, from: number, to: number, w: number, c: string, d: string) => { const n = Math.round((to - from) / 0.5); for (let i = 0; i < n; i++) m.box(x, -0.13, from + ((i + 0.5) * (to - from)) / n, w, 0.13, (to - from) / n - 0.04, i % 2 ? c : d, { plain: true }); };
  if (kind === 'dock') {
    const end = pierEnd(level);
    planks(0, QUAY, end, PIER.walk, C.wood, C.kraft); planks(0, end - PIER.deep, end, PIER.wide, C.wood, C.kraft);
    for (let z = QUAY + 0.5; z < end; z += 1.7) { post(-0.66, z); post(0.66, z); } for (const x of [-1.6, 1.6]) post(x, end - 0.3);
    m.box(1.2, 0, end - 0.7, 0.62, 0.5, 0.6, C.kraft).box(-1.15, 0, end - 0.75, 0.7, 0.35, 0.6, C.teal).box(1.2, 0.5, end - 0.7, 0.5, 0.1, 0.45, '#cfe3ea');
    m.cyl(0, 0, end - 0.4, 0.06, 0.09, 1.9, C.dark, { seg: 6 }).ball(0, 2, end - 0.4, 0.2, '#fff2c4', 1.3);
    return m;
  }
  if (kind === 'resort') {
    // Huts on stilts, on either side of a boardwalk. There are more of them at each level.
    const end = QUAY + 3.4 + level * 3.1, straw = ['#e3bd78', '#d3a75f'];
    planks(0, QUAY, end, 1, C.wood, C.kraft); for (let z = QUAY + 0.6; z < end; z += 1.8) { post(-0.55, z, 0.2); post(0.55, z, 0.2); }
    for (let i = 0; i < level + 1; i++) for (const q of [-1, 1]) {
      const x = q * 2.1, z = QUAY + 2.3 + i * 3; m.box(q * 1, -0.13, z, 1, 0.13, 0.7, C.kraft); for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) post(x + a, z + b, -0.1);
      m.box(x, -0.12, z, 2.1, 0.14, 2.1, C.wood).box(x, 0, z, 1.5, 0.95, 1.5, C.cream).win(x, 0.5, z + 0.76, 0.6, 0.5, 0, { lit: true }).win(x - q * 0.76, 0.45, z, 0.5, 0.7, (-q * Math.PI) / 2, { lit: true });
      m.cyl(x, 0.9, z, 0.55, 1.42, 0.55, straw[i % 2], { seg: 8 }).cyl(x, 1.42, z, 0.05, 0.62, 0.6, straw[1], { seg: 8 });
    }
    return m;
  }
  if (kind === 'port') {
    const end = 22, x = 2.4; m.box(x, -0.5, (QUAY + end) / 2, 1.9, 0.5, end - QUAY, '#b9bcc4', { plain: true }).box(x, -0.02, (QUAY + end) / 2, 1.95, 0.04, end - QUAY, C.walk, { plain: true });
    for (let z = QUAY + 0.8; z < end; z += 2.6) for (const q of [-1, 1]) m.cyl(x + q * 0.85, -0.95, z, 0.2, 0.2, 0.7, C.slate, { seg: 7 }).cyl(x + q * 0.82, 0, z, 0.1, 0.13, 0.22, C.yellow, { seg: 7 });
    // Cranes stand over the quay, and reach out above the ship.
    for (let i = 0; i < Math.min(2, level); i++) {
      const z = 14.6 + i * 4.3, c = i ? C.orange : C.red, h = 4.3;
      for (const q of [-1, 1]) for (const b of [-0.6, 0.6]) m.box(x + q * 0.8, 0, z + b, 0.18, h, 0.18, c);
      m.box(x, h, z, 1.9, 0.25, 1.5, c).box(x - 1.3, h + 0.25, z, 5.6, 0.26, 0.4, c).box(x + 0.9, h + 0.5, z, 0.8, 0.55, 0.8, C.white).box(x, h + 0.5, z, 0.16, 1.5, 0.16, c);
      m.box(x - 2.6, h - 1.2, z, 0.05, 1.5, 0.05, C.dark, { plain: true }).box(x - 2.6, h - 1.75, z, 0.6, 0.55, 1.1, i ? C.teal : C.yellow);
    }
    for (let i = 0; i < 3 + level; i++) m.box(x + 0.25, 0.02 + (i > 3 ? 0.6 : 0), QUAY + 1.6 + (i % 4) * 1.55, 0.7, 0.6, 1.3, [C.blue, C.orange, C.green, C.red][i % 4]);
    m.ball(x, 0.5, end - 0.3, 0.2, '#ff9d7a', 1.3);
    return m;
  }
  const end = 22; planks(2.4, QUAY, end, 1.5, C.walk, C.white);
  for (let z = QUAY + 0.6; z < end; z += 2.4) { post(1.75, z); post(3.05, z); }
  m.box(3.05, 0.33, (QUAY + 0.6 + end) / 2, 0.06, 0.06, end - QUAY - 0.6, C.white, { plain: true });
  for (let z = QUAY + 2; z < end; z += 3.6) m.cyl(2.95, 0, z, 0.05, 0.08, 1.7, C.navy, { seg: 6 }).ball(2.95, 1.75, z, 0.17, '#fff2c4', 1.3);
  // A covered walk out to the ship, with flags on top.
  for (let i = 0; i < 9; i++) { const z = QUAY + 0.6 + i * 1.02; m.box(2.3, 1.25, z, 1.35, 0.1, 1, i % 2 ? C.white : C.navy, { plain: true }).box(1.75, 0, z, 0.07, 1.3, 0.07, C.white, { plain: true }); }
  m.box(1.35, 0.15, 15.4, 0.9, 0.12, 0.7, C.yellow);
  return m;
}

const hull = (m: Model, half: number, long: number, y: number, h: number, c: string, glow = 0) => {
  const l = long / 2, pts: Spot[] = [[-half * 0.82, -l], [half * 0.82, -l], [half, -l + half * 0.5], [half, l - half * 2.1], [half * 0.72, l - half * 0.95], [0, l], [-half * 0.72, l - half * 0.95], [-half, l - half * 2.1], [-half, -l + half * 0.5]];
  return lay(m, pts, y, y + h, c, glow);
};
/** A fishing boat, about three long, with its bow towards +z. It floats at 0. */
export function foldBoat(m: Model, i: number) {
  const c = [C.red, C.teal, C.blue][i % 3];
  hull(m, 0.62, 3, -0.12, 0.42, c); hull(m, 0.66, 3.1, 0.3, 0.1, C.white);
  m.box(0, 0.38, 0.25, 0.8, 0.75, 0.85, C.cream).box(0, 1.13, 0.25, 1, 0.1, 1.05, c).win(0, 0.82, 0.68, 0.6, 0.34, 0, { lit: true, bars: false });
  for (const q of [1, -1]) m.win(q * 0.4, 0.82, 0.25, 0.5, 0.34, (q * Math.PI) / 2, { lit: true, bars: false });
  m.box(0, 1.2, 0, 0.07, 1.2, 0.07, C.wood, { plain: true }).box(0, 1.55, -0.55, 0.06, 0.06, 1.3, C.wood, { rx: 0.5, plain: true }).ball(0, 2.45, 0, 0.1, '#fff2c4', 1.4);
  m.box(0, 0.38, -0.8, 0.7, 0.28, 0.55, C.kraft).box(0, 0.62, -0.8, 0.58, 0.1, 0.42, '#9fc4d4');
  return m;
}
/** The cruise ship, about thirteen long, with its bow towards +z. */
export function foldShip(m: Model) {
  const half = 1.5, long = 13, side = Math.PI / 2;
  hull(m, half, long, -0.15, 0.75, C.navy); hull(m, half + 0.03, long + 0.06, 0.6, 0.12, C.red); hull(m, half, long, 0.72, 0.5, C.white);
  const decks: [number, number, number, number][] = [[2.66, 9.4, -0.7, 1.22], [2.4, 8.2, -0.9, 1.92], [2.1, 6.6, -1.1, 2.62]];
  for (const [w, d, z, y] of decks) {
    m.box(0, y, z, w, 0.64, d, C.white).box(0, y + 0.64, z, w + 0.14, 0.06, d + 0.14, '#e7ecef', { plain: true });
    const n = Math.floor(d / 0.72); for (let i = 0; i < n; i++) for (const q of [1, -1]) m.win((q * w) / 2, y + 0.33, z + ((i + 0.5) / n - 0.5) * (d - 0.3), 0.46, 0.36, q * side, { bars: false });
    m.win(0, y + 0.36, z + d / 2, w * 0.8, 0.34, 0, { lit: true, bars: false });
  }
  for (let i = 0; i < 9; i++) for (const q of [1, -1]) m.win(q * half, 0.95, -4.6 + i * 0.95, 0.26, 0.26, q * side, { bars: false });
  for (let i = 0; i < 4; i++) for (const q of [1, -1]) m.box(q * 1.42, 1.98, -3.6 + i * 1.7, 0.26, 0.3, 1, C.orange);
  // On the top deck: a bridge with wings, a pool, sunshades and the funnel.
  m.box(0, 3.32, 1.3, 2.5, 0.5, 0.9, C.white).win(0, 3.58, 1.75, 2, 0.28, 0, { lit: true, bars: false }).box(0, 3.3, -0.6, 1.3, 0.05, 1.5, '#6fd0e6', { plain: true, glow: 0.3 });
  for (const [x, z, c] of [[-0.85, 0.3, C.yellow], [0.85, -0.2, C.red], [-0.85, -1.2, C.teal]] as const) m.cyl(x, 3.3, z, 0.03, 0.03, 0.55, C.white, { seg: 5 }).cyl(x, 3.8, z, 0.02, 0.36, 0.2, c, { seg: 8 });
  m.cyl(0, 3.3, -2.9, 0.5, 0.62, 1.35, C.red, { seg: 12 }).cyl(0, 4.3, -2.9, 0.53, 0.54, 0.2, C.white, { seg: 12 }).cyl(0, 4.65, -2.9, 0.46, 0.5, 0.16, C.dark, { seg: 12 });
  m.box(0, 3.8, 1.2, 0.08, 1.2, 0.08, C.white, { plain: true });
  for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, c = [C.red, C.yellow, C.teal, C.plum][i % 4]; m.shape([[-0.16, 0], [0.16, 0], [0, -0.34]], 0, 4.95 - t * 3.1 - Math.sin(t * Math.PI) * 0.3, 1.3 + t * 4.3, 0.03, c, { ry: side }); }
  return m;
}
/** A cargo ship, about twelve long, with its bow towards +z. The boxes on deck are there only if it is carrying something. */
export function foldFreighter(m: Model, c: string, boxes: number) {
  const half = 1.35, long = 12, side = Math.PI / 2, cols = [C.red, C.yellow, C.blue, C.green, C.orange, C.teal];
  hull(m, half, long, -0.15, 0.6, '#8e3b36'); hull(m, half + 0.02, long + 0.04, 0.45, 0.75, c); hull(m, half + 0.05, long + 0.1, 1.2, 0.1, C.white);
  // The bridge is at the stern, with the funnel behind it.
  m.box(0, 1.2, -4.1, 2.2, 1.5, 1.5, C.white).box(0, 2.7, -4, 2.7, 0.75, 1.2, C.white).box(0, 3.45, -4, 2.9, 0.1, 1.4, c).win(0, 3.08, -3.39, 2.2, 0.36, 0, { lit: true, bars: false });
  for (const q of [1, -1]) for (let i = 0; i < 2; i++) m.win(q * 1.1, 1.75 + i * 0.6, -4.1, 0.9, 0.3, q * side, { lit: true, bars: false });
  m.cyl(0, 2.7, -5.1, 0.32, 0.4, 1.3, c, { seg: 10 }).cyl(0, 3.7, -5.1, 0.34, 0.34, 0.18, C.white, { seg: 10 });
  for (let i = 0; i < boxes; i++) { const row = Math.floor(i / 2) % 4, up = Math.floor(i / 8); m.box(i % 2 ? 0.58 : -0.58, 1.3 + up * 0.72, -2.2 + row * 1.62, 1.1, 0.7, 1.5, cols[(i * 5 + up) % 6]); }
  m.box(0, 1.3, 4.5, 0.12, 1.7, 0.12, C.white, { plain: true }).ball(0, 3.05, 4.5, 0.12, '#fff2c4', 1.3);
  return m;
}
