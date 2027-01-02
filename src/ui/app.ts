/**
 * The game as an app of its own: filling the screen, playing with no connection, and getting a newer version.
 * The manual uses this too, so it must never import the store.
 */
const FULL = 'modtown-full';
const mode = (m: string) => matchMedia(`(display-mode: ${m})`).matches;
/** iPhones and iPads have their own way of saying that the game was opened from the home screen. */
const apple = () => !!(navigator as { standalone?: boolean }).standalone;
export const isFull = () => !!document.fullscreenElement;
/** In a window of its own, but not filling the screen. Computers open installed games like this, whatever the manifest asks for. */
const windowed = () => !apple() && (mode('standalone') || mode('minimal-ui'));
/** Opened from a home screen or a list of apps, instead of in a browser tab. */
const installed = () => apple() || windowed() || (mode('fullscreen') && !isFull());
/** False where it can't be done, or where the screen is filled already and no button here could change that. */
export const canFill = () => !!document.fullscreenEnabled && !apple() && (isFull() || !mode('fullscreen'));

async function fill(on: boolean) {
  try {
    if (!on) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Escape puts things away in the game. Where the browser allows it, leaving then takes holding it down.
    await (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']);
  } catch { /* the browser said no, and the game plays just as well in a window */ }
}
export function setFull(on: boolean) {
  try { localStorage.setItem(FULL, on ? 'on' : 'off'); } catch { /* it lasts until the page closes */ }
  void fill(on);
}
/** Fills the screen again if that is how the player likes it. An installed game does so until told otherwise. Browsers only allow this straight after a press. */
export function fillAgain() {
  let want: string | null = null;
  try { want = localStorage.getItem(FULL); } catch { /* as if it was never chosen */ }
  if (canFill() && !isFull() && (want ? want === 'on' : windowed())) void fill(true);
}

/** An app on a phone or tablet has one window, so nothing can be put beside the game. */
export const oneWindow = () => installed() && matchMedia('(pointer: coarse)').matches;
const MANUAL = 'modtown-manual', RETURN = 'modtown-return';
/** The manual takes the game's place, unless it has been given a tab of its own. That tab keeps its name through a reload. */
export const inOwnTab = () => window.name === MANUAL;
/** Opens the manual beside the game, at the page the address names. False if the browser wouldn't. */
export function openBeside(hash = '') { const w = window.open(`./manual.html${hash}`, MANUAL); w?.focus(); return !!w; }
/** Notes which town was put down to read the manual, so that coming back carries straight on with it. */
export const comeBackTo = (slot: number) => { try { sessionStorage.setItem(RETURN, String(slot)); } catch { /* the title screen it is, then */ } };
/** That town, once. */
export function cameBackTo() {
  try { const n = Number(sessionStorage.getItem(RETURN)); sessionStorage.removeItem(RETURN); return n || null; } catch { return null; }
}

let fresh: ServiceWorker | null = null;
/** A newer version has been fetched, and is waiting to be used. */
export const hasUpdate = () => !!fresh;
export function update() {
  // Another window may have switched to it already.
  if (fresh?.state !== 'installed') return location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  fresh.postMessage('update');
}
/** Keeps the game for playing with no connection, and looks for newer versions. Browsers only allow it over https or on this computer. */
export function startOffline(changed: () => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = async () => {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const watch = (w: ServiceWorker | null) => {
      // The very first copy isn't news.
      const look = () => { if (w?.state === 'installed' && reg.active) { fresh = w; changed(); } };
      look(); w?.addEventListener('statechange', look);
    };
    watch(reg.waiting); watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // An app on a phone can stay open for weeks.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { /* no connection */ }); });
    // Asks the browser not to clear the towns when it runs short of room. Some ask the player about it, so only for those who installed the game.
    if (installed()) await navigator.storage?.persist?.();
  };
  // The town comes first. Fetching the rest can wait until it is on the screen.
  const go = () => void start().catch(() => { /* it still plays, as long as there is a connection */ });
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
