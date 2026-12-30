import { LEVEL_BASE, LEVEL_STEP, XP } from './config';
import { LEVEL_UNLOCKS } from './data';
import type { GameState } from './types';
import { index } from './util';

/** Total XP needed to reach a level. Each level takes a little more than the last. */
export const xpFor = (level: number) => { const n = level - 1; return n * LEVEL_BASE + (n * (n - 1) / 2) * LEVEL_STEP; };

/** XP is worked out from what the town has achieved, so there is no hidden running total. */
export function xpParts(s: GameState): { label: string; each: string; value: number }[] {
  return [
    { label: 'Growing to new population highs', each: `${XP.resident} each`, value: Math.max(0, s.peakPop - 4) * XP.resident },
    { label: 'Finishing buildings', each: `${XP.building} each`, value: s.stats.built * XP.building },
    { label: 'Upgrades', each: `${XP.upgrade} each`, value: s.stats.upgrades * XP.upgrade },
    { label: 'Buying districts', each: `${XP.district} each`, value: (s.districts.length - 1) * XP.district },
    { label: 'Goals', each: `${XP.goal} each`, value: s.goalsDone.length * XP.goal },
    { label: 'Sales and exports', each: `1 per $${XP.dollars}`, value: Math.floor((s.stats.sales + s.stats.exports) / XP.dollars) },
  ];
}
export const xpOf = (s: GameState) => xpParts(s).reduce((n, p) => n + p.value, 0);
export function levelProgress(s: GameState) {
  const from = xpFor(s.level), to = xpFor(s.level + 1);
  return { level: s.level, now: Math.max(0, Math.min(to - from, xpOf(s) - from)), need: to - from, unlocks: LEVEL_UNLOCKS[s.level + 1] ?? [] };
}
export function trackPeak(s: GameState) {
  s.peakPop = Math.max(s.peakPop, index(s).people.filter((p) => p.kind === 'resident').length);
}
