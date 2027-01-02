import { GOODS, PLAN, PLANS, STRUCTURES, type Branch, type PlanDef } from './data';
import type { GameState } from './types';
import { transitOf } from './transit';
import { log } from './util';

/** Read from what the town can build, so a blueprint counts however it was come by. */
export const isKnown = (s: GameState, p: PlanDef) => (p.unlock ?? []).every((u) => s.unlocked.includes(u)) && (p.crop ?? []).every((g) => s.crops.includes(g)) && (!p.transit || !!s.transit?.open.includes(p.transit));

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const join = (a: string[]) => (a.length < 2 ? a.join() : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** What a blueprint brings: its structures, or else its crops. */
export const planTitle = (p: PlanDef) => (p.transit ? { bus: 'Buses', subway: 'Subway' }[p.transit] : p.unlock ? join(p.unlock.map((u) => STRUCTURES[u].name)) : cap(join(p.crop!.map((g) => GOODS[g].name))));

/** Why a blueprint can't be chosen yet, leaving aside whether the town has one to choose. Null if it can. */
export function planWait(s: GameState, id: string): string | null {
  const p = PLAN[id];
  if (p.isle) return 'Comes with an island in the tropics.';
  if (p.free) return `Comes with level ${p.level}.`;
  const before = p.after ? PLAN[p.after] : undefined, early = s.level < (p.level ?? 0);
  if (before && !isKnown(s, before)) return `Needs ${planTitle(before)} first${early ? `, and level ${p.level}` : ''}.`;
  return early ? `Opens at level ${p.level}.` : null;
}
/** known: the town has it. open: next in line. later: something else comes first. */
export const planState = (s: GameState, id: string): 'known' | 'open' | 'later' => (isKnown(s, PLAN[id]) ? 'known' : planWait(s, id) ? 'later' : 'open');
/** Blueprints the town could choose right now. Empty if it has none left to spend. */
export const openPlans = (s: GameState) => (s.blueprints > 0 ? PLANS.filter((p) => planState(s, p.id) === 'open') : []);

/** Blueprints that are still a secret, and what it takes to find out. */
export interface Mystery { need: PlanDef | null; level: number | null; plans: string[] }
/** What is next in a branch but not open yet, soonest first. Anything further on is left out, as its hint would name another secret. */
export function mysteries(s: GameState, branch: Branch): Mystery[] {
  const found: Mystery[] = [];
  for (const p of PLANS) {
    if (p.isle || p.branch !== branch || planState(s, p.id) !== 'later' || nearestPlan(s, p.id) !== p) continue;
    const need = p.after && !isKnown(s, PLAN[p.after]) ? PLAN[p.after] : null, level = (p.level ?? 0) > s.level ? p.level! : null;
    const same = found.find((m) => m.need === need && m.level === level);
    if (same) same.plans.push(p.id); else found.push({ need, level, plans: [p.id] });
  }
  return found.sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
}
/** The blueprint itself if the player can see it or a question mark for it, or else the nearest one before it that they can. */
export function nearestPlan(s: GameState, id: string): PlanDef {
  const p = PLAN[id];
  return p.after && planState(s, p.after) === 'later' ? nearestPlan(s, p.after) : p;
}

/** Blueprints the town has yet to choose, whatever its level. */
export const plansLeft = (s: GameState) => PLANS.filter((p) => !p.free && !isKnown(s, p)).length;
/** How many the town could choose one after another right now. Older towns can have more saved than there are left. */
export function plansToChoose(s: GameState): number {
  const got = new Set<string>();
  let n = 0;
  // Each is listed after the one it grows out of, so once through is enough.
  for (const p of PLANS) {
    if (isKnown(s, p)) got.add(p.id);
    else if (!p.free && s.level >= (p.level ?? 0) && (!p.after || got.has(p.after))) { got.add(p.id); n++; }
  }
  return Math.min(n, s.blueprints);
}

/** Returns what is wrong, or null once it is done. */
export function choosePlan(s: GameState, id: string): string | null {
  const p = PLAN[id];
  if (!p) return 'There is no such blueprint.';
  if (isKnown(s, p)) return 'The town already has that blueprint.';
  const wait = planWait(s, id);
  if (wait) return wait;
  if (s.blueprints < 1) return 'You get a blueprint each time the town levels up.';
  s.blueprints--;
  for (const u of p.unlock ?? []) if (!s.unlocked.includes(u)) s.unlocked.push(u);
  for (const g of p.crop ?? []) if (!s.crops.includes(g)) s.crops.push(g);
  if (p.transit) transitOf(s).open.push(p.transit);
  log(s, `New blueprint: ${p.name}. You can now ${p.crop && !p.unlock ? 'grow' : 'build'}: ${planTitle(p)}.`, 'good');
  return null;
}
