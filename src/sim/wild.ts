/** Lakes and mountains that were here before the town: where they lie, what they do for the blocks beside them, and getting rid of them. */
import { LANDFORMS, LANDFORM_SIZE } from './config';
import { DUNE_NAMES, LAKE_NAMES, MOUNTAIN_NAMES, OASIS_NAMES, type District, type StructureDef } from './data';
import type { GameState, Landform, LandformKind, Structure } from './types';
import { cell, cellPos, defOf, districtAt, districtLand, index, inMap, islandOf, pick, randInt, sample } from './util';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const blocksOf = (s: GameState, d: District) => { const q = districtLand(s, d); return Array.from({ length: q.cols * q.rows }, (_, i) => ({ c: q.c0 + (i % q.cols), r: q.r0 + Math.floor(i / q.cols) })).filter((p) => districtAt(s, p.c, p.r) === d).map((p) => cell(p.c, p.r)); };
const around = (s: GameState, i: number, wide = false) => {
  const { c, r } = cellPos(i), out: number[] = [];
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && (wide || !x || !y) && inMap(s, c + x, r + y)) out.push(cell(c + x, r + y));
  return out;
};
/** The town can always build round them: what is left of a district stays in one piece, with at least this many ways across to each district beside it, or as many as there are. */
const WAYS_OVER = 3;
function passable(s: GameState, d: District, taken: Set<number>) {
  const free = blocksOf(s, d).filter((i) => !taken.has(i)), left = new Set(free), todo = [free[0]];
  left.delete(free[0]);
  while (todo.length) for (const n of around(s, todo.pop()!)) if (left.delete(n)) todo.push(n);
  if (left.size) return false;
  return islandOf(s).districts.every((q) => {
    if (q === d) return true;
    const over = blocksOf(s, d).flatMap((i) => { const { c, r } = cellPos(i); return SIDES.filter(([x, y]) => districtAt(s, c + x, r + y) === q).map(([x, y]) => [i, cell(c + x, r + y)]); });
    return over.filter(([a, b]) => !taken.has(a) && !taken.has(b)).length >= Math.min(WAYS_OVER, over.length);
  });
}

/**
 * Scatters lakes and mountains over the districts given, never on land that is already developed. They follow from the town's seed
 * alone, and have their own dice, so nothing else about a town depends on them.
 */
export function layLand(s: GameState, districts = islandOf(s).districts.map((d) => d.id)): Landform[] {
  const fixed = islandOf(s).wild;
  if (fixed) return fixed.map((w) => ({ ...w, cells: [...w.cells] }));
  const dice = { rng: (s.seed ^ 0x3ad0f21b) | 0 }, out: Landform[] = [], taken = new Set<number>(), { start: first, climate } = islandOf(s), dry = climate === 'desert';
  const names: Record<string, string[]> = { lake: sample(dice, LAKE_NAMES, LAKE_NAMES.length), mountain: sample(dice, MOUNTAIN_NAMES, MOUNTAIN_NAMES.length) };
  // A desert has dunes instead of mountains, and one oasis to begin with.
  if (dry) { names.lake = sample(dice, OASIS_NAMES, OASIS_NAMES.length); names.dune = sample(dice, DUNE_NAMES, DUNE_NAMES.length); }
  for (const d of islandOf(s).districts) {
    const home = !d.needs.length, kinds: LandformKind[] = dry ? (home ? ['dune', 'lake'] : ['dune', 'dune']) : ['lake', 'mountain'];
    if (!home && !dry) kinds.push(pick(dice, kinds));
    for (const kind of kinds) {
      const [least, most] = LANDFORM_SIZE[home ? 'home' : 'away'], size = randInt(dice, least, most), name = names[kind].pop()!;
      for (let go = 0; go < 30; go++) {
        // Two of them never touch, so each is clearly one thing.
        const start = (c: number, r: number) => c >= first.c0 && c <= first.c1 && r >= first.r0 && r <= first.r1;
        const spare = new Set(blocksOf(s, d).filter((i) => { const { c, r } = cellPos(i); return !start(c, r) && !taken.has(i) && !around(s, i, true).some((n) => taken.has(n)); }));
        if (!spare.size) break;
        const cells = [pick(dice, [...spare])];
        while (cells.length < size) {
          // Blocks that touch more of it are likelier, which keeps it from straggling.
          const next = cells.flatMap((i) => around(s, i).filter((n) => spare.has(n) && !cells.includes(n)));
          if (!next.length) break;
          cells.push(pick(dice, next));
        }
        if (cells.length < size || !passable(s, d, new Set([...taken, ...cells]))) continue;
        for (const i of cells) taken.add(i);
        // Worked out everywhere and then left out, so that a district's land doesn't depend on which others are asked for.
        if (districts.includes(d.id)) out.push({ kind, name, cells: cells.sort((a, b) => a - b) });
        break;
      }
    }
  }
  return out;
}

/** Which blocks they cover, and how much they add to the looks of each block. Kept until one of them is cleared. */
const maps = new WeakMap<GameState, { rev: number; wild: Landform[]; left: number; at: Map<number, Landform>; looks: Map<number, number> }>();
function wildOf(s: GameState) {
  const hit = maps.get(s);
  if (hit && hit.rev === s.rev && hit.wild === s.wild) return hit;
  let left = 0;
  for (const w of s.wild) for (const i of w.cells) if (!s.owned[i]) left++;
  if (hit && hit.wild === s.wild && hit.left === left) { hit.rev = s.rev; return hit; }
  const at = new Map<number, Landform>(), looks = new Map<number, number>();
  for (const w of s.wild) {
    const near = new Set<number>();
    for (const i of w.cells) if (!s.owned[i]) { at.set(i, w); for (const n of around(s, i, true)) near.add(n); }
    // A big lake is no better to live by than a small one, so each counts once.
    for (const i of near) looks.set(i, (looks.get(i) ?? 0) + LANDFORMS[w.kind].looks);
  }
  const now = { rev: s.rev, wild: s.wild, left, at, looks };
  maps.set(s, now);
  return now;
}
/** The lake or mountain on a block, if there is one. */
export const wildAt = (s: GameState, c: number, r: number): Landform | undefined => (inMap(s, c, r) ? wildOf(s).at.get(cell(c, r)) : undefined);
/** What the lakes and mountains beside a block add to its looks. */
export const viewAt = (s: GameState, c: number, r: number) => wildOf(s).looks.get(cell(c, r)) ?? 0;
/** What to call the thing a building goes beside. Where the only mountain is a volcano, that. */
export const besideWhat = (s: GameState, d: StructureDef) => (d.beside === 'mountain' && s.wild.length && s.wild.every((w) => w.kind === 'volcano') ? 'volcano' : d.beside);
/** Whether a block has a mountain or a dune beside it, corners included. A volcano will do for a mountain. `but` leaves one block of it out. */
export const isBeside = (s: GameState, kind: 'mountain' | 'volcano' | 'dune', c: number, r: number, but = -1) => around(s, cell(c, r), true).some((i) => { const k = i === but ? undefined : wildOf(s).at.get(i)?.kind; return k === kind || (k === 'volcano' && kind === 'mountain'); });
/** What would be left with nothing to dig under if a block of mountain went. */
export const stranded = (s: GameState, c: number, r: number): Structure | undefined => index(s).structures.find((x) => { const b = defOf(x).beside; return !!b && !isBeside(s, b, x.c, x.r, cell(c, r)); });
/** Drains or levels one block. Returns what it was part of, and whether that was the last of it. */
export function clearWild(s: GameState, c: number, r: number): { was: Landform; gone: boolean } | null {
  const was = wildAt(s, c, r);
  if (!was) return null;
  const cells = was.cells.filter((i) => i !== cell(c, r));
  s.wild = s.wild.flatMap((w) => (w !== was ? [w] : cells.length ? [{ ...w, cells }] : []));
  return { was, gone: !cells.length };
}
