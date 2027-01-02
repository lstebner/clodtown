/**
 * What is still to come in the game is a surprise, so pages about it start out sealed. They open by themselves once one of the player's
 * towns knows about it, or when the reader breaks the seal. This only ever reads the saves.
 */
import { useEffect, useState } from 'preact/hooks';
import { PLANS, START_CROPS, START_UNLOCKED, STRUCTURES, partsOf, type Good, type TransitKind } from '../sim';
import { SLOTS, loadTown, refreshSaves } from '../ui/saves';

export interface Known { defs: Set<string>; crops: Set<Good>; transit: Set<TransitKind>; combos: Set<string>; people: Set<string>; /** A resident has pitched a two-in-one place. */ mixes: boolean }

/** Every town has these within its first few levels, without choosing them, so there is no secret to keep. What comes with an island takes a good deal longer. */
const SOON = PLANS.filter((p) => p.free && !p.isle).flatMap((p) => p.unlock ?? []);
export function learn(): Known {
  const k: Known = { defs: new Set([...START_UNLOCKED, ...SOON]), crops: new Set(START_CROPS), transit: new Set(), combos: new Set(), people: new Set(), mixes: false };
  for (const n of SLOTS) {
    const s = loadTown(n)?.state;
    if (!s) continue;
    s.unlocked.forEach((d) => { k.defs.add(d); if (STRUCTURES[d]?.parts) k.mixes = true; });
    if (s.ideas?.pitch || s.ideas?.pitched.length) k.mixes = true;
    s.crops.forEach((g) => k.crops.add(g)); s.transit?.open.forEach((t) => k.transit.add(t)); s.combos.forEach((c) => k.combos.add(c)); s.taken.forEach((c) => k.people.add(c));
  }
  return k;
}
/** Seeds are no use without somewhere to sow them, so those stay secret too. */
export const knowsCrop = (k: Known, g: Good) => k.crops.has(g) && [...k.defs].some((d) => STRUCTURES[d]?.crops?.includes(g));
export const knowsPlace = (k: Known, def: string) => partsOf(def).every((d) => k.defs.has(d));

// ---- seals the reader has broken, kept in this browser
const KEY = 'modtown-seals', ALL = 'all';
const read = () => { try { const a: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return new Set(Array.isArray(a) ? a.filter((q): q is string => typeof q === 'string') : []); } catch { return new Set<string>(); } };
const broken = read();
let known = learn();
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((f) => f());
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify([...broken])); } catch { /* they will be sealed again next time */ } tell(); };
export const breakSeal = (id: string) => { broken.add(id); keep(); };
export const breakAll = () => breakSeal(ALL);
export const sealAll = () => { broken.clear(); keep(); };
export const isBroken = (id: string) => broken.has(ALL) || broken.has(id);
export const allBroken = () => broken.has(ALL);
export const knowledge = () => known;

/** Redraws whatever uses it when a seal breaks, or when the reader comes back from playing. */
export function useSeals() {
  const [, again] = useState(0);
  useEffect(() => {
    const f = () => again((n) => n + 1), back = () => { if (!document.hidden) void refreshSaves().then(() => { known = learn(); tell(); }); };
    watchers.add(f); document.addEventListener('visibilitychange', back);
    return () => { watchers.delete(f); document.removeEventListener('visibilitychange', back); };
  }, []);
  return { known, isBroken };
}
