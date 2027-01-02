/** The shape of things made of blocks: lakes, and whole islands. Shared by both maps and the sea chart, so nothing here is about three.js. */
import { isLand, type Island } from '../sim';

export type Spot = [number, number];
/** The edges round a set of blocks, as corners in order, with the blocks on the right of each step. More than one loop if they don't all join up. */
export function outlines(blocks: { c: number; r: number }[]): Spot[][] {
  const has = new Set(blocks.map((q) => `${q.c},${q.r}`)), next = new Map<string, Spot[]>(), loops: Spot[][] = [];
  const edge = (a: Spot, b: Spot) => { const k = a.join(); next.set(k, [...(next.get(k) ?? []), b]); };
  for (const { c, r } of blocks) {
    if (!has.has(`${c},${r - 1}`)) edge([c, r], [c + 1, r]);
    if (!has.has(`${c + 1},${r}`)) edge([c + 1, r], [c + 1, r + 1]);
    if (!has.has(`${c},${r + 1}`)) edge([c + 1, r + 1], [c, r + 1]);
    if (!has.has(`${c - 1},${r}`)) edge([c, r + 1], [c, r]);
  }
  while (next.size) {
    const first = next.keys().next().value!, loop: Spot[] = [];
    let at = first.split(',').map(Number) as Spot, from: Spot | null = null;
    do {
      const ways: Spot[] = next.get(at.join())!, turn = (b: Spot) => (from ? (at[0] - from[0]) * (b[1] - at[1]) - (at[1] - from[1]) * (b[0] - at[0]) : 0);
      // Where two blocks only meet at a corner, stay with the one being followed.
      const to: Spot = ways.reduce((a, b) => (turn(b) > turn(a) ? b : a)), rest = ways.filter((q) => q !== to);
      if (rest.length) next.set(at.join(), rest); else next.delete(at.join());
      loop.push(at); from = at; at = to;
    } while (at.join() !== first);
    loops.push(loop);
  }
  return loops;
}
/** How far along each side of an inlet sand has gathered, in blocks. It takes the whole of a side that is hardly any longer, rather than leave a stub. It is what makes a coast of square blocks look round. */
const SILT = 1.6;
/**
 * The way round an island, `out` from its edge, as a list of bends: each has a corner, and where the curve round it starts and ends. Everything is in units of
 * which there are `k` to a block. Inlets are cut off at a slant and only ever filled in, so nothing comes closer to the blocks than `out`, apart from
 * corners that stick out, which are rounded by up to `round`.
 */
export function rim(q: Island, k: number, out: number, round: number): { from: Spot; at: Spot; to: Spot }[] {
  const land = Array.from({ length: q.cols * q.rows }, (_, i) => ({ c: q.c0 + (i % q.cols), r: q.r0 + Math.floor(i / q.cols) })).filter((p) => isLand(q, p.c, p.r)), loop = outlines(land)[0];
  const unit = (a: Spot, b: Spot): Spot => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; }, far = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const turns = loop.filter((v, i) => { const a = unit(loop[(i + loop.length - 1) % loop.length], v), b = unit(v, loop[(i + 1) % loop.length]); return a[0] !== b[0] || a[1] !== b[1]; }), n = turns.length, pts: Spot[] = [];
  turns.forEach((v, i) => {
    const p = turns[(i + n - 1) % n], t = turns[(i + 1) % n], a = unit(p, v), b = unit(v, t), at: Spot = [v[0] * k + (a[1] + b[1]) * out, v[1] * k - (a[0] + b[0]) * out];
    if (a[0] * b[1] - a[1] * b[0] > 0) { pts.push(at); return; }
    const silt = (d: number) => (d < SILT + 0.5 ? d : SILT) * k, l = silt(far(p, v)), m = silt(far(v, t)); pts.push([at[0] - a[0] * l, at[1] - a[1] * l], [at[0] + b[0] * m, at[1] + b[1] * m]);
  });
  // Where two slants meet at the corner between them, there is only one bend.
  const all = pts.filter((v, i) => far(v, pts[(i + 1) % pts.length]) > 0.01);
  return all.map((v, i) => {
    const p = all[(i + all.length - 1) % all.length], t = all[(i + 1) % all.length], a = unit(p, v), b = unit(v, t), l = Math.min(round, far(p, v) / 2), m = Math.min(round, far(v, t) / 2);
    return { from: [v[0] - a[0] * l, v[1] - a[1] * l], at: v, to: [v[0] + b[0] * m, v[1] + b[1] * m] };
  });
}
/** The same as a path to draw, moved over by `x` and `y`. */
export const rimPath = (q: Island, k: number, out: number, round: number, x = 0, y = 0) => { const f = (p: Spot) => `${+(p[0] + x).toFixed(2)} ${+(p[1] + y).toFixed(2)}`; return `${rim(q, k, out, round).map((v, i) => `${i ? 'L' : 'M'}${f(v.from)}Q${f(v.at)} ${f(v.to)}`).join('')}z`; };
