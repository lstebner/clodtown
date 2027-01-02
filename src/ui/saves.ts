/** Where towns are kept: three places in the browser, and files that players can take with them. */
import { Game, SAVE_VERSION, calendar, index } from '../sim';
import { openBox, type Box } from './box';

export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
/** The first has the name saves had when there was only room for one, so those towns are simply in slot 1. */
const keyOf = (n: Slot) => (n === 1 ? 'modtown-save' : `modtown-save-${n}`);
const backupOf = (n: Slot) => (n === 1 ? 'modtown-backup' : `modtown-backup-${n}`);
/** Which town was played last, and when each one was. */
const NOTES = 'modtown-slots';
interface Notes { last?: Slot; played: Partial<Record<Slot, number>> }

// ---- where they are kept
/**
 * Towns used to be in `localStorage`, which is simple but only holds about 5 MB. Now they are in a `Box`, which answers later rather than at once. So
 * everything in it is read before the game starts (`openSaves`), and from then on `shelf` is what is in it, or soon will be. Without a box, all of this
 * falls back to the old place.
 */
const old = {
  get: (key: string) => { try { return localStorage.getItem(key); } catch { return null; } },
  put: (key: string, text: string) => { try { localStorage.setItem(key, text); return true; } catch { return false; } },
  drop: (key: string) => { try { localStorage.removeItem(key); } catch { /* there was nowhere to keep it either */ } },
};
/** A town that was still on its way into the box when the page was hidden, as it may never have got there: its place, when that was, and the town. */
const LATE = 'modtown-late';
let box: Box | null = null, failed = false, edits = 0, writing: Promise<void> | null = null;
const shelf = new Map<string, string>(), waiting = new Map<string, string | null>();
/** What the notes should say once what they are about is safely in the box. */
let noted: Notes | null = null;

const get = (key: string) => (box ? shelf.get(key) ?? null : old.get(key));
function put(key: string, text: string) {
  if (!box) return old.put(key, text);
  shelf.set(key, text); waiting.set(key, text); edits++; write();
  // It can't be known yet whether this one will fit, only whether the last one did.
  return !failed;
}
function drop(key: string) { if (!box) return old.drop(key); shelf.delete(key); waiting.set(key, null); edits++; write(); }
/** Puts away whatever is waiting, one at a time. A town that is saved again before its turn only goes in once. */
function write() {
  writing ??= (async () => {
    for (let next; (next = waiting.entries().next().value); ) {
      const [key, text] = next;
      try {
        await (text === null ? box!.drop(key) : box!.put(key, text)); failed = false;
        if (waiting.get(key) === text) { waiting.delete(key); if (lateTown()?.key === key) old.drop(LATE); }
      } catch {
        if (waiting.get(key) === text) waiting.delete(key);
        // There may still be room for one town in the old place.
        const n = SLOTS.find((k) => keyOf(k) === key); failed = text !== null && !(n && old.put(LATE, `${n} ${Date.now()} ${text}`));
      }
      if (noted && !waiting.size) { old.put(NOTES, JSON.stringify(noted)); noted = null; }
    }
    writing = null;
  })();
}
/** Waits until everything is safely away. False if the browser wouldn't have it. */
export async function settled() { while (writing) await writing; return !failed; }
/** The page may be about to close, and the old place is the only one that can be written to on the spot. */
export function hurry() { for (const n of SLOTS) { const t = waiting.get(keyOf(n)); if (t) old.put(LATE, `${n} ${Date.now()} ${t}`); } }
function lateTown() {
  const [, n, at, json] = /^(\d) (\d+) ([^]*)$/.exec(old.get(LATE) ?? '') ?? [], slot = SLOTS.find((k) => k === Number(n));
  return slot ? { slot, key: keyOf(slot), at: Number(at), json } : null;
}
async function fill() { const was = edits, all = await box!.all(); if (edits !== was) return; shelf.clear(); for (const [k, t] of all) shelf.set(k, t); }
/** Another tab may have played or deleted something since. */
export async function refreshSaves() { if (!box) return; await settled(); await fill().catch(() => { /* what it had will do */ }); }

/**
 * Reads every town, before anything asks for one. Those in the old place move to the new one, and are only taken away once they have been read back.
 * With `looking`, for the manual, they are read but nothing is moved.
 */
export async function openSaves(from: () => Promise<Box> = openBox, looking = false) {
  box = writing = noted = null; failed = false; shelf.clear(); waiting.clear();
  try { box = await from(); await fill(); } catch { box = null; return; }
  const move = async (key: string, text: string) => { shelf.set(key, text); if (looking) return false; try { await box!.put(key, text); return (await box!.get(key)) === text; } catch { return false; } };
  const late = lateTown();
  if (late && late.at >= (notes().played[late.slot] ?? 0) && await move(late.key, late.json)) old.drop(LATE);
  for (const n of SLOTS) {
    const text = old.get(keyOf(n)), spare = old.get(backupOf(n)), taken = shelf.get(keyOf(n));
    if (spare !== null && (shelf.has(backupOf(n)) || await move(backupOf(n), spare)) && !looking) old.drop(backupOf(n));
    if (text === null) continue;
    // Only an older version of the game, or a day when the box wouldn't open, leaves one here later. It never replaces a town, so it needs a place of its own.
    const to = taken === undefined || taken === text ? n : SLOTS.find((k) => !shelf.has(keyOf(k)) && old.get(keyOf(k)) === null);
    if (to && (taken === text || await move(keyOf(to), text)) && !looking) old.drop(keyOf(n));
  }
}
function notes(): Notes {
  if (noted) return noted;
  try { const n = JSON.parse(old.get(NOTES) ?? '{}') as Partial<Notes>; return { last: SLOTS.find((k) => k === n.last), played: n.played ?? {} }; } catch { return { played: {} }; }
}
/** With a box they are written down after the town itself, because that is also what tells other tabs to look. */
function note(n: Notes) { if (box && waiting.size) noted = n; else old.put(NOTES, JSON.stringify(n)); }

// ---- the towns

/** What a sign on the title screen says about a town. */
export interface Kept { slot: Slot; /** Missing if the save can't be opened. */ about?: About; played?: number }
export interface About { /** The first town, which the save is known by. */ town: string; /** In every town together. */ pop: number; isles: number; rating: number; level: number; cash: number; when: string; seed: number }
export function aboutTown({ first: s, towns }: Game): About {
  const c = calendar(s.time);
  return { town: s.town, pop: towns.reduce((n, q) => n + index(q).people.filter((p) => p.kind === 'resident').length, 0), isles: towns.length, rating: Math.round(s.rating), level: s.level, cash: s.cash, when: `${c.month}, year ${c.year}`, seed: s.seed };
}
export const readTown = (n: Slot) => get(keyOf(n));
/** A fresh copy of a town. Changing it changes nothing that is kept. */
export const loadTown = (n: Slot) => { const json = readTown(n); return json === null ? null : Game.load(json); };
export function keptTowns(): (Kept | null)[] {
  const { played } = notes();
  return SLOTS.map((slot) => { if (readTown(slot) === null) return null; const g = loadTown(slot); return { slot, about: g ? aboutTown(g) : undefined, played: played[slot] }; });
}
/** The town to carry on with: the last one played, or failing that any that can be opened. */
export function lastTown(all = keptTowns()): Slot | null {
  const { last } = notes(), open = all.flatMap((k) => (k?.about ? [k] : []));
  return (open.find((k) => k.slot === last) ?? open.sort((a, b) => (b.played ?? 0) - (a.played ?? 0))[0])?.slot ?? null;
}
export const freeSlot = (): Slot | null => SLOTS.find((n) => readTown(n) === null) ?? null;
/** False if the browser has no room, or won't keep anything. For this town rather than the one before it, wait until it has `settled`. */
export function keepTown(n: Slot, json: string) {
  if (!put(keyOf(n), json)) return false;
  note({ last: n, played: { ...notes().played, [n]: Date.now() } });
  return true;
}
/** A save from another version is kept as it was, in case the upgrade goes wrong. */
export function backUp(n: Slot) { const json = readTown(n); if (json && !json.startsWith(`{"version":${SAVE_VERSION},`)) put(backupOf(n), json); }
export function forgetTown(n: Slot) {
  drop(keyOf(n)); drop(backupOf(n)); if (lateTown()?.slot === n) old.drop(LATE);
  const { last, played: { [n]: _, ...played } } = notes();
  note({ last: last === n ? undefined : last, played });
}

// ---- files
const TOO_BIG = 20e6;
export const fileName = (a: About) => `${a.town.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'town'}-level-${a.level}.modtown.json`;
/** Checks that a file really is a town, and that the town works, before it is let in. Returns its text, or what is wrong with it. */
export function checkFile(text: string): { json: string; about: About } | { error: string } {
  const no = { error: "That file isn't a saved town." };
  let version: unknown;
  try { version = (JSON.parse(text) as { version?: unknown } | null)?.version; } catch { return no; }
  if (typeof version === 'number' && version > SAVE_VERSION) return { error: 'That town is from a newer version of the game. Update yours, then try again.' };
  try {
    // An hour of its life, on a copy, finds files that are damaged or were never towns.
    const g = Game.load(text), about = g && aboutTown(g);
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
  a.href = url; a.download = g ? fileName(aboutTown(g)) : `town-${n}.modtown.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
