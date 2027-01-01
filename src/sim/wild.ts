/** Lakes and mountains that were here before the town: where they lie, what they do for the blocks beside them, and getting rid of them. */
import { COLS, LANDFORMS, LANDFORM_SIZE, ROWS, START_LAND } from './config';
import { DISTRICTS, LAKE_NAMES, MOUNTAIN_NAMES, type District } from './data';
import type { GameState, Landform, LandformKind } from './types';
import { cell, cellPos, inMap, pick, randInt, sample } from './util';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const blocksOf = (d: District) => Array.from({ length: COLS * ROWS }, (_, i) => cell(d.dc * COLS + (i % COLS), d.dr * ROWS + Math.floor(i / COLS)));
const around = (i: number, wide = false) => {
  const { c, r } = cellPos(i), out: number[] = [];
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && (wide || !x || !y) && inMap(c + x, r + y)) out.push(cell(c + x, r + y));
  return out;
};
/** The town can always build round them: what is left of a district stays in one piece, with at least this many ways across to each district beside it. */
const WAYS_OVER = 3;
function passable(d: District, taken: Set<number>) {
  const free = blocksOf(d).filter((i) => !taken.has(i)), left = new Set(free), todo = [free[0]];
  left.delete(free[0]);
  while (todo.length) for (const n of around(todo.pop()!)) if (left.delete(n)) todo.push(n);
  if (left.size) return false;
  return SIDES.every(([x, y]) => {
    if (!DISTRICTS.some((q) => q.dc === d.dc + x && q.dr === d.dr + y)) return true;
    return free.filter((i) => { const { c, r } = cellPos(i), c2 = c + x, r2 = r + y; return (Math.floor(c2 / COLS) !== d.dc || Math.floor(r2 / ROWS) !== d.dr) && !taken.has(cell(c2, r2)); }).length >= WAYS_OVER;
  });
}

/**
 * Scatters lakes and mountains over the districts given, never on land that is already developed. They follow from the town's seed
 * alone, and have their own dice, so nothing else about a town depends on them.
 */
export function layLand(s: GameState, districts = DISTRICTS.map((d) => d.id)): Landform[] {
  const dice = { rng: (s.seed ^ 0x3ad0f21b) | 0 }, out: Landform[] = [], taken = new Set<number>();
  const names = { lake: sample(dice, LAKE_NAMES, LAKE_NAMES.length), mountain: sample(dice, MOUNTAIN_NAMES, MOUNTAIN_NAMES.length) };
  for (const d of DISTRICTS) {
    const home = d.id === 'home', kinds: LandformKind[] = ['lake', 'mountain'];
    if (!home) kinds.push(pick(dice, kinds));
    for (const kind of kinds) {
      const [least, most] = LANDFORM_SIZE[home ? 'home' : 'away'], size = randInt(dice, least, most), name = names[kind].pop()!;
      for (let go = 0; go < 30; go++) {
        // Two of them never touch, so each is clearly one thing.
        const start = (c: number, r: number) => c >= START_LAND.c0 && c <= START_LAND.c1 && r >= START_LAND.r0 && r <= START_LAND.r1;
        const spare = new Set(blocksOf(d).filter((i) => { const { c, r } = cellPos(i); return !start(c, r) && !taken.has(i) && !around(i, true).some((n) => taken.has(n)); }));
        if (!spare.size) break;
        const cells = [pick(dice, [...spare])];
        while (cells.length < size) {
          // Blocks that touch more of it are likelier, which keeps it from straggling.
          const next = cells.flatMap((i) => around(i).filter((n) => spare.has(n) && !cells.includes(n)));
          if (!next.length) break;
          cells.push(pick(dice, next));
        }
        if (cells.length < size || !passable(d, new Set([...taken, ...cells]))) continue;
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
function mapOf(s: GameState) {
  const hit = maps.get(s);
  if (hit && hit.rev === s.rev && hit.wild === s.wild) return hit;
  let left = 0;
  for (const w of s.wild) for (const i of w.cells) if (!s.owned[i]) left++;
  if (hit && hit.wild === s.wild && hit.left === left) { hit.rev = s.rev; return hit; }
  const at = new Map<number, Landform>(), looks = new Map<number, number>();
  for (const w of s.wild) {
    const near = new Set<number>();
    for (const i of w.cells) if (!s.owned[i]) { at.set(i, w); for (const n of around(i, true)) near.add(n); }
    // A big lake is no better to live by than a small one, so each counts once.
    for (const i of near) looks.set(i, (looks.get(i) ?? 0) + LANDFORMS[w.kind].looks);
  }
  const now = { rev: s.rev, wild: s.wild, left, at, looks };
  maps.set(s, now);
  return now;
}
/** The lake or mountain on a block, if there is one. */
export const wildAt = (s: GameState, c: number, r: number): Landform | undefined => (inMap(c, r) ? mapOf(s).at.get(cell(c, r)) : undefined);
/** What the lakes and mountains beside a block add to its looks. */
export const viewAt = (s: GameState, c: number, r: number) => mapOf(s).looks.get(cell(c, r)) ?? 0;
/** Drains or levels one block. Returns what it was part of, and whether that was the last of it. */
export function clearWild(s: GameState, c: number, r: number): { was: Landform; gone: boolean } | null {
  const was = wildAt(s, c, r);
  if (!was) return null;
  const cells = was.cells.filter((i) => i !== cell(c, r));
  s.wild = s.wild.flatMap((w) => (w !== was ? [w] : cells.length ? [{ ...w, cells }] : []));
  return { was, gone: !cells.length };
}
