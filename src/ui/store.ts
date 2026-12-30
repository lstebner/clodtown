import { useEffect, useState } from 'preact/hooks';
import { Game, SAVE_VERSION, TICKS_PER_SECOND, createState, minuteOf, type Command, type Mood, type Opening } from '../sim';

export type Tab = 'build' | 'town' | 'people' | 'trade' | 'bank';
export type Selection = { kind: 'structure' | 'person'; id: number } | { kind: 'lot'; c: number; r: number } | { kind: 'district'; id: string } | null;
const KEY = 'modtown-save';
const BACKUP = 'modtown-backup';

const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const loaded = saved ? Game.load(saved) : null;
// A save from another version is kept as it was, in case the upgrade goes wrong.
try { if (saved && !saved.startsWith(`{"version":${SAVE_VERSION},`)) localStorage.setItem(BACKUP, saved); } catch { /* no room for a backup */ }

/** UI-only state. Nothing here is saved with the town. */
export const ui = {
  game: loaded ?? new Game(createState((Math.random() * 2 ** 31) | 0, 'Modtown', 'fresh')),
  speed: 1, fastNights: true,
  tab: 'build' as Tab, selection: null as Selection, placing: null as string | null,
  dialog: (loaded ? null : 'welcome') as 'welcome' | 'cards' | 'menu' | null,
  toasts: [] as { id: number; text: string; mood: Mood }[],
  /** Level to announce over the map, briefly. */
  banner: 0,
  /** Fraction of the way to the next tick, for smooth movement. */
  alpha: 0,
};
export const isPaused = () => ui.speed === 0 || ui.dialog !== null;

const subs = new Set<() => void>();
export function refresh() { for (const f of subs) f(); }
export function set(patch: Partial<typeof ui>) { Object.assign(ui, patch); refresh(); }
export function useUi() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return ui;
}

let toastId = 0;
export function toast(text: string, mood: Mood = 'meh') {
  const t = { id: ++toastId, text, mood };
  ui.toasts = [...ui.toasts, t].slice(-4);
  setTimeout(() => { ui.toasts = ui.toasts.filter((q) => q !== t); refresh(); }, 4500);
  refresh();
}
export function send(cmd: Command) {
  const r = ui.game.dispatch(cmd);
  if (!r.ok) toast(r.error, 'bad');
  save(); refresh();
  return r;
}
export function save() {
  if (ui.dialog === 'welcome') return; // not started yet, so a refresh should welcome them again
  try { localStorage.setItem(KEY, ui.game.save()); } catch { /* storage is full or blocked: keep playing */ }
}

type Listener = Parameters<Game['on']>[0];
const listeners: Listener[] = [(e) => { 
  if (e.type === 'toast') toast(e.text, e.mood);
  if (e.type === 'level') { ui.banner = e.level; setTimeout(() => { if (ui.banner === e.level) set({ banner: 0 }); }, 4000); }
}];
const attach = () => { for (const l of listeners) ui.game.on(l); };
export function onSim(l: Listener) { listeners.push(l); ui.game.on(l); }
attach();

export function newTown(name: string, opening: Opening = 'fresh') {
  ui.game = new Game(createState((Math.random() * 2 ** 31) | 0, name.trim().slice(0, 24) || 'Modtown', opening));
  attach();
  Object.assign(ui, { selection: null, placing: null, dialog: null, tab: 'build', speed: 1 });
  save(); refresh();
}

/** Runs the clock. `frame` is called every animation frame to draw movement. */
export function startLoop(frame: () => void) {
  let last = performance.now(), carry = 0, drawn = 0, saved = last;
  const loop = (now: number) => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!isPaused()) {
      const m = minuteOf(ui.game.state.time), night = ui.fastNights && (m >= 1380 || m < 350);
      carry += dt * TICKS_PER_SECOND * ui.speed * (night ? 3 : 1);
      const n = Math.floor(carry);
      if (n) { ui.game.step(n); carry -= n; }
      ui.alpha = carry;
    }
    frame();
    if (now - drawn > 200 && !isPaused()) { drawn = now; refresh(); }
    if (now - saved > 10000) { saved = now; save(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
