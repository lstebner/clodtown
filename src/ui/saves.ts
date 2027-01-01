/** Where towns are kept: three places in the browser, and files that players can take with them. */
import { Game, SAVE_VERSION, calendar, index, type GameState } from '../sim';

export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
/** The first has the name saves had when there was only room for one, so those towns are simply in slot 1. */
const keyOf = (n: Slot) => (n === 1 ? 'modtown-save' : `modtown-save-${n}`);
const backupOf = (n: Slot) => (n === 1 ? 'modtown-backup' : `modtown-backup-${n}`);
/** Which town was played last, and when each one was. */
const NOTES = 'modtown-slots';
interface Notes { last?: Slot; played: Partial<Record<Slot, number>> }

const get = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const put = (key: string, text: string) => { try { localStorage.setItem(key, text); return true; } catch { return false; } };
const drop = (key: string) => { try { localStorage.removeItem(key); } catch { /* there was nowhere to keep it either */ } };
function notes(): Notes {
  try { const n = JSON.parse(get(NOTES) ?? '{}') as Partial<Notes>; return { last: SLOTS.find((k) => k === n.last), played: n.played ?? {} }; } catch { return { played: {} }; }
}

/** What a sign on the title screen says about a town. */
export interface Kept { slot: Slot; /** Missing if the save can't be opened. */ about?: About; played?: number }
export interface About { town: string; pop: number; rating: number; level: number; cash: number; when: string; seed: number }
export function aboutTown(s: GameState): About {
  const c = calendar(s.time);
  return { town: s.town, pop: index(s).people.filter((p) => p.kind === 'resident').length, rating: Math.round(s.rating), level: s.level, cash: s.cash, when: `${c.month}, year ${c.year}`, seed: s.seed };
}
export const readTown = (n: Slot) => get(keyOf(n));
/** A fresh copy of a town. Changing it changes nothing that is kept. */
export const loadTown = (n: Slot) => { const json = readTown(n); return json === null ? null : Game.load(json); };
export function keptTowns(): (Kept | null)[] {
  const { played } = notes();
  return SLOTS.map((slot) => { if (readTown(slot) === null) return null; const g = loadTown(slot); return { slot, about: g ? aboutTown(g.state) : undefined, played: played[slot] }; });
}
/** The town to carry on with: the last one played, or failing that any that can be opened. */
export function lastTown(all = keptTowns()): Slot | null {
  const { last } = notes(), open = all.flatMap((k) => (k?.about ? [k] : []));
  return (open.find((k) => k.slot === last) ?? open.sort((a, b) => (b.played ?? 0) - (a.played ?? 0))[0])?.slot ?? null;
}
export const freeSlot = (): Slot | null => SLOTS.find((n) => readTown(n) === null) ?? null;
/** False if the browser has no room for it, or won't keep anything. */
export function keepTown(n: Slot, json: string) {
  if (!put(keyOf(n), json)) return false;
  const k = notes(); put(NOTES, JSON.stringify({ last: n, played: { ...k.played, [n]: Date.now() } }));
  return true;
}
/** A save from another version is kept as it was, in case the upgrade goes wrong. */
export function backUp(n: Slot) { const json = readTown(n); if (json && !json.startsWith(`{"version":${SAVE_VERSION},`)) put(backupOf(n), json); }
export function forgetTown(n: Slot) {
  drop(keyOf(n)); drop(backupOf(n));
  const k = notes(); delete k.played[n]; if (k.last === n) delete k.last;
  put(NOTES, JSON.stringify(k));
}

// ---- files
const TOO_BIG = 20e6;
export const fileName = (a: About) => `${a.town.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'town'}-level-${a.level}.modtown.json`;
/** Checks that a file really is a town, and that the town works, before it is let in. Returns its text, or what is wrong with it. */
export function checkFile(text: string): { json: string; about: About } | { error: string } {
  const no = { error: "That file isn't a saved town." };
  let version: unknown;
  try { version = (JSON.parse(text) as { version?: unknown } | null)?.version; } catch { return no; }
  if (typeof version === 'number' && version > SAVE_VERSION) return { error: 'That town is from a newer version of the game. Reload the page and try again.' };
  try {
    // An hour of its life, on a copy, finds files that are damaged or were never towns.
    const g = Game.load(text), about = g && aboutTown(g.state);
    if (!g || !about || typeof about.town !== 'string' || ![about.cash, about.rating, about.level, about.seed, g.state.time].every(Number.isFinite)) return no;
    g.step(60);
    return Number.isFinite(g.state.cash) ? { json: text, about } : no;
  } catch { return { error: "That town is damaged, so it can't be opened." }; }
}
export const readFile = async (file: File) => (file.size > TOO_BIG ? { error: "That file isn't a saved town." } : checkFile(await file.text()));
/** Hands the player a town as a file. */
export function saveFile(n: Slot) {
  const json = readTown(n), g = loadTown(n);
  if (json === null) return;
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.href = url; a.download = g ? fileName(aboutTown(g.state)) : `town-${n}.modtown.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
