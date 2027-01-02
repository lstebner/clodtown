import { useEffect, useState } from 'preact/hooks';
import { cameBackTo, comeBackTo, fillAgain, openBeside } from './app';
import { deckOf, openDecks, wanted, type DeckId } from './decks';
import { backUp, freeSlot, hurry, keepTown, lastTown, loadTown, settled, type Slot } from './saves';
import { Game, cell, TICKS_PER_SECOND, SPEEDS, createState, minuteOf, statusOf, type Command, siteWait, stopWait, type Mood, type Branch, type Opening, type Point, type TransitKind } from '../sim';

/** Screens that open over the map while the town carries on behind them. */
export type Board = 'town' | 'people' | 'trade' | 'bank';
/** What can be done with a building, as the buttons in the ring around it. */
export type Act = 'look' | 'staff' | 'price' | 'crop' | 'dig' | 'ads' | 'grow' | 'paint' | 'name' | 'remove';
/** What can be seen about a person, as the buttons around their porthole. */
export type Side = 'now' | 'mood' | 'life' | 'diary';
export type Selection = { kind: 'structure' | 'person'; id: number } | { kind: 'lot'; c: number; r: number } | { kind: 'district'; id: string } | null;
/** The bus or subway map, while it is open: the line and stop being looked at, whether clicks on corners build, and the corner tapped on a touch screen. */
export interface Layer { kind: TransitKind; line: number | null; stop: number | null; adding: boolean; spot: Point | null; /** Showing what would close the line into a loop, before the player says yes. */ closing?: boolean }
/** The title screen, and the parts of it: the menu, the towns that are kept, setting up a new one, and who made the game. */
export type Title = 'menu' | 'towns' | 'new' | 'studio';
/** Which map to draw: folded card in 3D, or the original ASCII tiles. Kept apart from the save, because it belongs to the device. */
export type Look = 'paper' | 'ascii';
const LOOK = 'modtown-look', PORTS = 'modtown-portholes';
const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

const latest = lastTown(), chance = () => (Math.random() * 2 ** 31) | 0;

/** UI-only state. Nothing here is saved with the town. */
export const ui = {
  /** The town on the map. Behind the title screen it is only a copy, which goes about its day but is never kept. */
  game: (latest && loadTown(latest)) ?? new Game(createState(1, 'Modtown', 'settled')),
  title: 'menu' as Title | null,
  /** The title screen on its way out, for as long as that takes. */
  leaving: null as Title | null,
  /** Whose town is behind the title screen: one that is kept, or the one that comes with the game. */
  behind: (latest ?? 'show') as Slot | 'show',
  /** The map is hidden while the town on it is swapped for another. */
  veil: !latest,
  speed: SPEEDS[0], fastNights: true,
  selection: null as Selection, placing: null as string | null,
  layer: null as Layer | null,
  board: null as Board | null,
  /** The deck of building cards being held, and the card in it that is raised. */
  hand: null as DeckId | null, raised: null as string | null,
  /** The deck to open with. */
  deck: 'homes' as DeckId,
  act: 'look' as Act, side: 'now' as Side,
  /** The signpost with the town's districts on it. */
  places: false,
  /** Folders of blueprints that were left open. */
  folders: [] as Branch[],
  /** The blueprint to show first when the folders open. */
  plan: null as string | null,
  /** On touch screens, the block tapped for building, waiting for a yes. */
  spot: null as { c: number; r: number } | null,
  dialog: null as 'cards' | 'plans' | 'stamps' | 'menu' | 'history' | 'book' | 'pitch' | 'feats' | 'world' | null,
  /** The invention the recipe book is open at. */
  page: null as number | null,
  /** The achievement to show first on their board. */
  feat: null as string | null,
  /** A notable person who has just been picked, whose stamp is about to go on the board. */
  stamped: null as string | null,
  toasts: [] as { id: number; text: string; mood: Mood; /** Achievements it is about. */ feats?: string[] }[],
  look: (stored(LOOK) === 'ascii' ? 'ascii' : 'paper') as Look,
  /** Whether to show live views round the edge. Each one is a second, smaller picture of the town to draw. */
  portholes: stored(PORTS) === 'on',
  /** The guide is folded down to a tab. It opens again by itself for a tip. */
  guideSmall: false,
  /** What the guide is shining its spotlight for, if it is on. */
  lamp: null as string | null,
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
/** A phone on its side. Also in step with style.css. */
const SHORT = matchMedia('(max-height: 500px) and (orientation: landscape) and (min-width: 601px)');
export const isShort = () => SHORT.matches;
const COARSE = matchMedia('(pointer: coarse)');
export const isTouch = () => COARSE.matches;
export const tap = () => (isTouch() ? 'Tap' : 'Click');

/** Only one of these has the player's attention at a time. */
const FOCUS = { selection: null, placing: null, layer: null, board: null, hand: null } satisfies Partial<typeof ui>;
export function set(patch: Partial<typeof ui>) {
  if (patch.placing !== undefined) ui.spot = null;
  const focus = (Object.keys(FOCUS) as (keyof typeof FOCUS)[]).some((k) => patch[k]);
  if (focus) patch = { ...FOCUS, raised: null, places: false, ...patch };
  if (patch.hand) ui.deck = patch.hand;
  Object.assign(ui, patch);
  refresh();
}
/** How much of each edge of the map is covered, so that whatever was picked can be moved clear of it. */
export function clearing(): { t: number; r: number; b: number; l: number } {
  const ring = ui.selection?.kind === 'structure';
  if (isPhone()) return ui.hand ? { t: 150, r: 50, b: 430, l: 50 } : ui.selection ? { t: ring ? 200 : 210, r: ring ? 130 : 60, b: innerHeight * 0.44 + (ring ? 140 : 20), l: ring ? 130 : 60 } : { t: 170, r: 40, b: 130, l: 40 };
  if (isShort()) return { t: ring ? 125 : 80, r: ring ? 130 : 190, b: ring ? 125 : 90, l: ring ? 130 : 60 };
  return ring ? { t: 190, r: ui.portholes ? 260 : 180, b: 180, l: 180 } : { t: 130, r: ui.selection?.kind === 'person' ? 380 : ui.portholes ? 240 : 80, b: ui.hand ? 400 : 140, l: 80 };
}
/** Nothing is open, so the town has the screen to itself. */
export const isCalm = () => !ui.selection && !ui.placing && !ui.layer && !ui.board && !ui.hand;
export function useUi() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return ui;
}

export function setLook(look: Look) {
  try { localStorage.setItem(LOOK, look); } catch { /* it will be asked for again next time */ }
  set({ look });
}
export function setPortholes(on: boolean) {
  try { localStorage.setItem(PORTS, on ? 'on' : 'off'); } catch { /* it lasts until the page closes */ }
  set({ portholes: on });
}
/** Gets out the cards. The one the guide is asking for is raised if it is in that deck. If it isn't, finding the deck is up to the player. */
export function deal(deck: DeckId = ui.deck) {
  const s = ui.game.state, next = wanted(s), open = openDecks(s), hand = open.includes(deck) ? deck : open[0];
  return { hand, raised: next && deckOf(next) === hand ? next : null };
}
/** A click on an empty block: builds there, offers to develop it, or gets out the cards. */
export function pickLot(c: number, r: number) {
  const s = ui.game.state;
  if (!s.owned[cell(c, r)]) return set({ selection: { kind: 'lot', c, r }, placing: null });
  if (!ui.placing) return set({ selection: { kind: 'lot', c, r }, ...(ui.hand ? { hand: ui.hand, raised: ui.raised } : deal()) });
  const wrong = siteWait(s, ui.placing, c, r);
  if (wrong) return toast(wrong, 'bad');
  // A finger is easy to misplace, so the first tap only marks the block.
  if (isTouch() && !(ui.spot?.c === c && ui.spot.r === r)) return set({ spot: { c, r } });
  if (send({ type: 'build', def: ui.placing, c, r }).ok) set({ placing: null, selection: null });
}

/** A click on a building. A second one puts its ring away again. */
export function pickPlace(id: number) {
  const s = ui.game.state, same = ui.selection?.kind === 'structure' && ui.selection.id === id;
  // Anything wrong is explained first. Otherwise the ring stays on whatever was last being done, so several can be painted in a row.
  set({ selection: same ? null : { kind: 'structure', id }, placing: null, act: ['good', 'idle'].includes(statusOf(s, s.structures[id]).tone) ? ui.act : 'look' });
}
/** Gets out the deck a building is in, with its card raised. */
export const showCard = (def: string) => set({ hand: deckOf(def), raised: def });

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
export function toast(text: string, mood: Mood = 'meh', feats?: string[]) {
  const t = { id: ++toastId, text, mood, feats };
  ui.toasts = [...ui.toasts, t].slice(-4);
  setTimeout(() => { ui.toasts = ui.toasts.filter((q) => q !== t); refresh(); }, feats ? 8000 : 4500);
  refresh();
}
export function send(cmd: Command) {
  const r = ui.game.dispatch(cmd);
  if (!r.ok) toast(r.error, 'bad');
  save(); refresh();
  return r;
}
export function save() {
  // Behind the title screen is only a copy, and the real one must stay as the player left it.
  if (ui.title || !slot) return true;
  const ok = keepTown(slot, ui.game.save());
  if (!ok && !warned) { warned = true; toast("This browser has no room to save your town! It'll be gone when you close the page.", 'bad'); }
  return ok;
}
/** Which of the kept towns is being played. */
let slot: Slot | null = null, warned = false;

type Listener = Parameters<Game['on']>[0];
const listeners: Listener[] = [(e) => { 
  if (e.type === 'toast') toast(e.from ? `${e.from}: ${e.text}` : e.text, e.mood);
  if (e.type === 'achievement') toast('', 'good', e.ids);
  if (e.type === 'level') { ui.banner = e.level; setTimeout(() => { if (ui.banner === e.level) set({ banner: 0 }); }, 4000); }
}];
/** The town behind the title screen gets none of these, or its news would pop up over the menu. */
const attach = () => { for (const l of listeners) ui.game.on(l); };
export function onSim(l: Listener) { listeners.push(l); }

/** Everything put away, as it should be when a town opens. */
const tidy = () => ({ selection: null, placing: null, dialog: null, layer: null, board: null, hand: null, raised: null, deck: 'homes', act: 'look', side: 'now', places: false, plan: null, folders: [], speed: SPEEDS[0], spot: null, stamped: null, guideSmall: false, lamp: null, page: null, feat: null });
/** How long the map takes to hide, and the title screen to leave. In step with title.css. */
const VEIL = 260, LEAVE = 750;
let veiling = 0, starting = false;
// The browser's own back button may bring back the page just as it was, with the town still open.
addEventListener('pageshow', (e) => { if (e.persisted) cameBackTo(); });
/** Swaps the town on the map, out of sight. */
function swap(then: () => void) {
  clearTimeout(veiling); set({ veil: true });
  veiling = window.setTimeout(() => { then(); set({ veil: false }); }, VEIL);
}
/** Puts a town behind the title screen. */
export function showBehind(n: Slot | 'show') {
  if (n === ui.behind || starting) return;
  ui.behind = n;
  if (n === 'show') void showcase(); else swap(() => { const g = loadTown(n); if (g) ui.game = g; });
}
/** Goes to another island. The clock keeps the speed it had. */
export function sailTo(town: number) {
  if (town === ui.game.at) return set({ dialog: null });
  set({ dialog: null }); swap(() => arrive({ type: 'goTo', town }));
}
/** Buys an island and goes straight there, as there is a town to start. */
export function buyIsland(island: string, name: string) { set({ dialog: null }); swap(() => arrive({ type: 'buyIsland', island, name })); }
function arrive(cmd: Command) { if (send(cmd).ok) Object.assign(ui, tidy(), { speed: ui.speed }); }
/** The busy little town that comes with the game, for players who have none of their own yet. */
async function showcase() {
  set({ veil: true });
  const json = await import('./showcase.json?raw').then((m) => m.default, () => null);
  if (ui.title && ui.behind === 'show' && !starting) swap(() => { const g = json && Game.load(json); if (g) ui.game = g; });
}
if (!latest) void showcase();

function play(game: Game, n: Slot) {
  clearTimeout(veiling); starting = false;
  slot = n; ui.game = game; attach();
  Object.assign(ui, tidy(), { leaving: ui.title, title: null, behind: n, veil: false });
  save(); refresh();
  setTimeout(() => set({ leaving: null }), LEAVE);
}
/** Carries on with a town, exactly as it was left. */
export function openTown(n: Slot) {
  const g = loadTown(n);
  if (!g || starting) return false;
  backUp(n); starting = true; fillAgain();
  // Its copy is usually behind the menu already, and then the change can't be seen.
  if (ui.behind === n && !ui.veil) play(g, n); else swap(() => play(g, n));
  return true;
}
/** Starts a town in the first free slot. The same seed always makes the same town. */
export function newTown(name: string, opening: Opening = 'fresh', seed: number | null = null) {
  const n = freeSlot();
  if (!n || starting) return false;
  starting = true; fillAgain();
  swap(() => play(new Game(createState(seed ?? chance(), name.trim().slice(0, 24) || 'Modtown', opening)), n));
  return true;
}
/** Puts the town down and opens the manual in its place. */
export async function readManual() {
  set({ dialog: null });
  // A town that can't be saved would be lost, so that one stays where it is.
  if (!save() || !await settled()) return void openBeside();
  comeBackTo(slot!); location.href = './manual.html';
}
/** Coming back from the manual skips the title screen. */
export function pickUp() {
  const n = cameBackTo() as Slot | null;
  if (!n || !openTown(n)) return;
  ui.leaving = null;
  // Browsers leave full screen for another page, and only go back to it after a press.
  addEventListener('click', fillAgain, { once: true, capture: true });
}
/** Saves, and goes back to the title screen with a copy of the town behind it. */
export async function quitToTitle() {
  warned = true;
  // An open menu would cover the message.
  if (!save() || !await settled()) { set({ dialog: null }); return toast("This browser can't save your town, so it would be lost if you left.", 'bad'); }
  const n = slot; slot = null;
  // Pressed twice.
  if (!n) return;
  Object.assign(ui, tidy(), { title: 'menu', leaving: null, behind: n, game: loadTown(n)!, toasts: [], banner: 0 });
  refresh();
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); hurry(); } });
}
