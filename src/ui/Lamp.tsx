/** The guide's spotlight. It goes dark round the button the guide is talking about, and leaves pressing it to the player, who then knows where it is. */
import { useEffect, useRef } from 'preact/hooks';
import { guideNow } from '../sim';
import { leadsTo } from './decks';
import { set, ui, useUi } from './store';

/** Room round the button, and the least room between the words and the side of the screen. */
const PAD = 7, EDGE = 12;
/** How many frames the button can be missing for, such as while the cards come out. */
const PATIENCE = 30;

export function Lamp() {
  const s = useUi().game.state, lead = !ui.dialog && !ui.board && !ui.placing && guideNow(s)?.id === ui.lamp ? leadsTo(s, ui.hand) : null, at = lead?.at;
  const dark = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), words = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!at) return set({ lamp: null });
    let frame = 0, missing = 0, was = '', lit: HTMLElement | null = null;
    const shine = () => {
      frame = requestAnimationFrame(shine);
      const el = document.querySelector<HTMLElement>(`[data-at="${at}"]`), b = el?.getBoundingClientRect();
      if (!dark.current) return;
      if (!el || !b?.width) { if (++missing > PATIENCE) set({ lamp: null }); return; }
      missing = 0;
      if (el !== lit) { lit?.removeAttribute('data-lit'); lit = el; el.setAttribute('data-lit', ''); el.closest('button')?.focus({ preventScroll: true }); }
      const x = b.left - PAD, y = b.top - PAD, w = b.width + 2 * PAD, h = b.height + 2 * PAD, now = [x, y, w, h, innerWidth, innerHeight].map(Math.round).join();
      if (now === was) return;
      was = now;
      const round = getComputedStyle(el).borderTopRightRadius, r = Math.min(w / 2, h / 2, round.endsWith('%') ? Infinity : Math.max(parseFloat(round) || 0, parseFloat(getComputedStyle(el).borderBottomRightRadius) || 0) + PAD);
      // Cutting the hole out, rather than painting round it, also lets the press through.
      dark.current!.style.clipPath = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z")`;
      Object.assign(ring.current!.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${r}px` });
      const say = words.current!, mid = x + w / 2, left = Math.max(EDGE, Math.min(innerWidth - EDGE - say.offsetWidth, mid - say.offsetWidth / 2)), over = y + h / 2 > innerHeight / 2;
      say.classList.toggle('over', over);
      Object.assign(say.style, { left: `${left}px`, top: `${over ? y - say.offsetHeight - 20 : y + h + 20}px` });
      say.style.setProperty('--tip', `${mid - left}px`);
    };
    shine();
    return () => { cancelAnimationFrame(frame); lit?.removeAttribute('data-lit'); };
  }, [at]);
  return lead && <div class="lamp">
    <div class="dark" ref={dark} onClick={() => set({ lamp: null })} />
    <div class="ring-light" ref={ring} />
    <div class="words" role="status" ref={words} key={at}>{lead.say}</div>
  </div>;
}
