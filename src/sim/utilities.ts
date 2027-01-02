import { DAY, LEVEL_SIZE } from './config';
import type { GameState, Structure, Weather } from './types';
import { defOf, earn, islandOf, index, isTop, isUsable, minuteOf, sunOf, type Index } from './util';

const sizeOf = (x: Structure) => LEVEL_SIZE[x.level - 1];

// ---- power: sold to the county by the hour, so what it earns follows the weather
const SKY: Record<Weather, number> = { clear: 1, cloudy: 0.45, fog: 0.3, rain: 0.2, snow: 0.15, storm: 0.05 };
const WIND: Record<Weather, number> = { clear: 0.45, cloudy: 0.8, fog: 0.25, rain: 1, snow: 1.1, storm: 1.6 };
/** How hard a solar or wind farm is working right now, where 1 is full sun or a good wind. */
export function powerShare(s: GameState, x: Structure): number {
  if (!isUsable(x)) return 0;
  if (defOf(x).power!.from === 'sun') {
    const sun = sunOf(s.time), m = minuteOf(s.time);
    const night = isTop(x) ? defOf(x).power!.night ?? 0 : 0;
    return m <= sun.rise || m >= sun.set ? night : Math.max(night, Math.sin((Math.PI * (m - sun.rise)) / (sun.set - sun.rise)) * Math.max(isTop(x) ? 0.5 : 0, SKY[s.weather]));
  }
  // The wind comes and goes a little on its own.
  return Math.max(isTop(x) ? 0.8 : 0, WIND[s.weather] * (1 + Math.sin(s.time / (DAY * 0.11)) * 0.2));
}
/** What it earns in an hour at this rate, in dollars. */
export const powerPay = (s: GameState, x: Structure) => Math.round(defOf(x).power!.rate * sizeOf(x) * powerShare(s, x));
export function sellPower(s: GameState, x: Structure) {
  if (defOf(x).power && s.time % 60 === 0) earn(s, powerPay(s, x), x);
}

// ---- clean water: lifts the mood of as many residents as the works can serve
/** How many people a works can serve. It needs someone on its books. */
export const waterOf = (s: GameState, x: Structure) => (isUsable(x) && index(s).staff.get(x.id)?.length ? Math.round((defOf(x).water ?? 0) * sizeOf(x)) : 0);
interface Supply { served: number; needed: number; share: number; dry: number }
const known = new WeakMap<Index, Supply>();
/** How fast crops grow in a desert that nobody waters. */
export const PARCHED = 0.6;
/** Who has clean water, and how much faster crops grow without rain: slower in a desert, until it has a water works. If there isn't enough, everyone gets a smaller share. */
export function waterSupply(s: GameState): Supply {
  const ix = index(s), hit = known.get(ix);
  if (hit) return hit;
  let served = 0, dry = islandOf(s).climate === 'desert' ? PARCHED : 1;
  for (const x of ix.structures) if (defOf(x).water) { const n = waterOf(s, x); served += n; if (n) dry = Math.max(dry, isTop(x) ? 1.2 : 1); }
  const needed = served ? ix.people.reduce((n, p) => n + (p.kind === 'resident' ? 1 : 0), 0) : 0;
  const all = { served, needed, share: served ? Math.min(1, served / Math.max(1, needed)) : 0, dry };
  known.set(ix, all);
  return all;
}

/** How much a monument adds to the number of visitors: 1.15 is 15% more. */
export const landmarkDraw = (x: Structure) => (isUsable(x) ? defOf(x).landmark![x.level - 1] : 1);
