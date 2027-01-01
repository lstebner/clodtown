/** Keeps things on the screen next to the places in town they belong to, every frame and outside Preact. */
interface Spot { x: number; y: number }
type Put = (el: HTMLElement, at: Spot) => void;
const pins = new Map<HTMLElement, { at: () => Spot | null; put: Put }>();
const move: Put = (el, at) => { el.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; };
/** A ref for an element that should follow a spot. It hides while there is nowhere for it to be. */
export const pin = (at: () => Spot | null, put: Put = move) => (el: HTMLElement | null) => { if (el) { pins.set(el, { at, put }); place(el); } };
function place(el: HTMLElement) {
  const p = pins.get(el)!, at = p.at();
  el.style.visibility = at ? '' : 'hidden';
  if (at) p.put(el, at);
}
export function placePins() { for (const el of pins.keys()) if (el.isConnected) place(el); else pins.delete(el); }
