import { useEffect, useState } from 'preact/hooks';
import { Game, cell, SAVE_VERSION, TICKS_PER_SECOND, SPEEDS, createState, minuteOf, type Command, stopWait, type Mood, type Opening, type Point, type TransitKind } from '../sim';

export type Tab = 'build' | 'town' | 'people' | 'trade' | 'bank';
export type Selection = { kind: 'structure' | 'person'; id: number } | { kind: 'lot'; c: number; r: number } | { kind: 'district'; id: string } | null;
/** The bus or subway map, while it is open: the line and stop being looked at, whether clicks on corners build, and the corner tapped on a touch screen. */
export interface Layer { kind: TransitKind; line: number | null; stop: number | null; adding: boolean; spot: Point | null; /** Showing what would close the line into a loop, before the player says yes. */ closing?: boolean }
const KEY = 'modtown-save';
const BACKUP = 'modtown-backup';
/** Which map to draw: folded card in 3D, or the original ASCII tiles. Kept apart from the save, because it belongs to the device. */
export type Look = 'paper' | 'ascii';
const LOOK = 'modtown-look';
const storedLook = (() => { try { return localStorage.getItem(LOOK); } catch { return null; } })();

const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const loaded = saved ? Game.load(saved) : null;
// A save from another version is kept as it was, in case the upgrade goes wrong.
try { if (saved && !saved.startsWith(`{"version":${SAVE_VERSION},`)) localStorage.setItem(BACKUP, saved); } catch { /* no room for a backup */ }

/** UI-only state. Nothing here is saved with the town. */
export const ui = {
  game: loaded ?? new Game(createState((Math.random() * 2 ** 31) | 0, 'Modtown', 'fresh')),
  speed: SPEEDS[0], fastNights: true,
  tab: 'build' as Tab, selection: null as Selection, placing: null as string | null,
  layer: null as Layer | null,
  /** How far the panel is pulled up on a phone. Wide screens always show it. */
  sheet: 'closed' as 'closed' | 'half' | 'full',
  /** On touch screens, the block tapped for building, waiting for a yes. */
  spot: null as { c: number; r: number } | null,
  dialog: (loaded ? null : 'welcome') as 'welcome' | 'cards' | 'plans' | 'stamps' | 'menu' | 'history' | null,
  /** A notable person who has just been picked, whose stamp is about to go on the board. */
  stamped: null as string | null,
  toasts: [] as { id: number; text: string; mood: Mood }[],
  look: (storedLook === 'ascii' ? 'ascii' : 'paper') as Look,
  /** Blueprints the player has looked at and decided to save. */
  putOff: 0,
  /** Level to announce over the map, briefly. */
  banner: 0,
  /** Fraction of the way to the next tick, for smooth movement. */
  alpha: 0,
};
export const isPaused = () => ui.speed === 0 || ui.dialog !== null;

const subs = new Set<() => void>();
export function refresh() { for (const f of subs) f(); }
/** The phone layout. Keep in step with the media query in style.css. */
const PHONE = matchMedia('(max-width: 600px), (max-width: 860px) and (orientation: portrait)');
export const isPhone = () => PHONE.matches;
const COARSE = matchMedia('(pointer: coarse)');
export const isTouch = () => COARSE.matches;
export const tap = () => (isTouch() ? 'Tap' : 'Click');

export function set(patch: Partial<typeof ui>) {
  if (patch.placing !== undefined) ui.spot = null;
  if (patch.layer === undefined && (patch.selection || patch.tab || patch.placing)) patch = { ...patch, layer: null };
  // Choosing something opens the sheet, and placing a structure clears it out of the way.
  if (patch.sheet === undefined) {
    if (patch.placing || patch.layer?.adding) ui.sheet = 'closed';
    else if ((patch.selection || patch.tab || patch.layer) && ui.sheet === 'closed') ui.sheet = 'half';
  }
  Object.assign(ui, patch);
  refresh();
}
export function useUi() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return ui;
}

export function setLook(look: Look) {
  try { localStorage.setItem(LOOK, look); } catch { /* it will be asked for again next time */ }
  set({ look });
}
/** A click on an empty block: builds there, offers to develop it, or opens the build list. */
export function pickLot(c: number, r: number) {
  const s = ui.game.state;
  if (!s.owned[cell(c, r)]) return set({ selection: { kind: 'lot', c, r }, placing: null });
  if (!ui.placing) return set({ selection: { kind: 'lot', c, r }, tab: 'build' });
  // A finger is easy to misplace, so the first tap only marks the block.
  if (isTouch() && !(ui.spot?.c === c && ui.spot.r === r)) return set({ spot: { c, r } });
  if (send({ type: 'build', def: ui.placing, c, r }).ok) set({ placing: null, selection: null });
}

/** A click on a street corner while the bus or subway map is open. */
export function pickCorner(x: number, y: number) {
  const s = ui.game.state, l = ui.layer;
  if (!l || !s.transit) return;
  const here = Object.values(s.transit.stops).find((q) => q.kind === l.kind && q.x === x && q.y === y), line = s.transit.lines.find((q) => q.id === l.line);
  if (here && !(l.adding && line && !line.stops.includes(here.id))) return set({ layer: { ...l, stop: here.id, adding: false, spot: null } });
  if (!l.adding) return;
  const wait = here ? null : stopWait(s, l.kind, x, y);
  if (wait) return toast(wait, 'bad');
  if (isTouch() && !(l.spot?.x === x && l.spot.y === y)) return set({ layer: { ...l, spot: { x, y } } });
  if (send(here ? { type: 'joinLine', stop: here.id, line: line!.id } : { type: 'buildStop', kind: l.kind, line: line?.id ?? null, x, y }).ok) set({ layer: { ...l, line: line?.id ?? s.transit.lines.at(-1)!.id, spot: null } });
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
  Object.assign(ui, { selection: null, placing: null, dialog: null, layer: null, tab: 'build', speed: SPEEDS[0], sheet: 'closed', spot: null, putOff: 0, stamped: null });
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
