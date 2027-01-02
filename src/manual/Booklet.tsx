/** The booklet itself: two pages side by side that turn, or on a small screen, one long strip of pages to scroll. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inOwnTab, oneWindow, openBeside } from '../ui/app';
import { Icon } from '../ui/icons';
import { PAGES } from './book';
import { PARTS, Seal, type PageDef, type PartId } from './kit';
import { useSeals } from './seals';

/** Wide enough to lie open. Zooming in far enough leaves this behind, which makes the writing bigger. Matches the layout in manual.css. */
const WIDE = matchMedia('(min-width: 980px) and (min-height: 560px)');
/** In the game's place, so it needs a way back, and a little room above the booklet for it. */
const VISITING = !inOwnTab(), ABOVE = VISITING ? 48 : 0;
const LAST = PAGES.length >> 1, TURN = 560;
/** Page 1 is on the right by itself, then 2 and 3, 4 and 5... The first page in the list is page 1. */
const spreadOf = (i: number) => (i + 1) >> 1;
const named = () => Math.max(0, PAGES.findIndex((p) => `#${p.id}` === location.hash));

function Page({ p, n, cls, shown }: { p: PageDef; n: number; cls: string; shown: boolean }) {
  const { known, isBroken } = useSeals(), open = !p.when || p.when(known) || isBroken(p.id), Body = p.body as () => preact.JSX.Element;
  return <section id={p.id} class={`page ${n % 2 ? 'right' : 'left'} ${p.bare ? 'bare' : ''} ${cls}`} style={{ '--c': p.color ?? PARTS[p.part].color }} aria-label={p.bare ? p.title : undefined} aria-labelledby={p.bare ? undefined : `${p.id}-title`}
    hidden={(shown ? undefined : 'until-found') as unknown as boolean}>
    {p.bare ? <Body /> : <>
      <header><h2 id={`${p.id}-title`} tabIndex={-1}>{open ? p.title : 'Sealed'}</h2></header>
      <div class={`body p-${p.id}`}>{open ? <Body /> : <Seal id={p.id}>None of your towns has found out about this yet. It opens by itself when one does.</Seal>}</div>
      <footer aria-label={`Page ${n}`}>{n}</footer></>}
  </section>;
}

export function Booklet() {
  const [wide, setWide] = useState(WIDE.matches), [at, setAt] = useState(() => spreadOf(named())), [from, setFrom] = useState<number | null>(null), book = useRef<HTMLDivElement>(null), now = useRef(at), ending = useRef(0);
  now.current = at;
  const go = (to: number) => {
    const n = Math.max(0, Math.min(LAST, to)), was = now.current;
    if (n === was) return;
    clearTimeout(ending.current); setFrom(was); setAt(n); now.current = n;
    ending.current = window.setTimeout(() => setFrom(null), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TURN);
  };
  /** Turning by hand changes the address too, so a reload opens at the same place. */
  const turn = (by: number) => { go(now.current + by); history.replaceState(null, '', `#${PAGES[Math.max(0, now.current * 2 - 1)].id}`); };
  const jump = (id: string) => { const i = PAGES.findIndex((p) => p.id === id); if (i < 0) return; go(spreadOf(i)); requestAnimationFrame(() => document.getElementById(`${id}-title`)?.focus({ preventScroll: true })); };

  useEffect(() => {
    // Printing changes the width for a moment too, and that isn't a change of screen.
    const f = () => { if (WIDE.matches === wide || matchMedia('print').matches) return; if (WIDE.matches) setAt(spreadOf(nearest())); setWide(WIDE.matches); };
    WIDE.addEventListener('change', f); return () => WIDE.removeEventListener('change', f);
  }, [wide]);
  // The address may name a page, which isn't there until now.
  useLayoutEffect(() => { if (!wide && location.hash) document.getElementById(PAGES[named()].id)?.scrollIntoView(); }, [wide]);
  useLayoutEffect(() => {
    const f = () => book.current?.style.setProperty('--k', String(Math.min((innerWidth - 176) / 1120, (innerHeight - 56 - ABOVE) / 800, 1.7)));
    f(); addEventListener('resize', f); return () => removeEventListener('resize', f);
  }, [wide]);
  useEffect(() => {
    if (!wide) return;
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).matches?.('textarea')) return;
      const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1, Home: -99, End: 99 }[e.key];
      if (by) { e.preventDefault(); turn(by); }
    };
    const back = () => go(spreadOf(named()));
    // Searching the page finds writing on closed pages as well, and this turns to it.
    const found = (e: Event) => { const i = PAGES.findIndex((p) => p.id === (e.target as HTMLElement).id); if (i >= 0) go(spreadOf(i)); };
    let x = 0; const down = (e: TouchEvent) => { x = e.touches.length === 1 ? e.touches[0].clientX : 0; }, up = (e: TouchEvent) => { const d = x && e.changedTouches[0].clientX - x; if (Math.abs(d) > 60) turn(d < 0 ? 1 : -1); };
    addEventListener('keydown', keys); addEventListener('popstate', back); document.addEventListener('beforematch', found); addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up);
    return () => { removeEventListener('keydown', keys); removeEventListener('popstate', back); document.removeEventListener('beforematch', found); removeEventListener('touchstart', down); removeEventListener('touchend', up); };
  }, [wide]);
  /** Links go to a page by turning to it. Left to the browser, they would scroll the table it lies on. */
  const click = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || !wide || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); history.pushState(null, '', a.hash); jump(a.hash.slice(1));
  };

  const forth = from !== null && at > from, pageClass = (i: number) => {
    if (!wide) return '';
    const s = spreadOf(i), right = i % 2 === 0;
    if (from === null || (s !== at && s !== from)) return '';
    return s === from ? (right === forth ? `going ${forth ? 'forth' : 'backward'}` : 'under') : right === forth ? 'under' : `coming ${forth ? 'forth' : 'backward'}`;
  };
  const firsts = (Object.keys(PARTS) as PartId[]).map((k) => ({ k, i: PAGES.findIndex((p) => p.part === k && !p.bare) })), here = PAGES[Math.min(PAGES.length - 1, at * 2)].part;
  /** The game comes back here, so that both are open side by side. The page being read comes along. */
  const split = () => { if (openBeside(`#${PAGES[wide ? Math.max(0, at * 2 - 1) : nearest()].id}`)) location.href = './'; };
  return <main class={`${wide ? 'desk' : 'strip-mode'} ${VISITING ? 'visiting' : ''}`} onClick={click}>
    {VISITING && !oneWindow() && <button type="button" class="to-tab" onClick={split}><Icon of="tab" size={16} />Open in separate tab</button>}
    <div class={`book ${wide && at === 0 ? 'shut' : wide && at === LAST ? 'done' : ''}`} ref={book}>
      {wide && <nav class="tabs" aria-label="Parts of the booklet">{firsts.map(({ k, i }, j) => <a key={k} href={`#${PAGES[i].id}`} class={`${spreadOf(i) < at || (spreadOf(i) === at && i % 2) ? 'past' : ''} ${here === k ? 'here' : ''}`} style={{ '--c': PARTS[k].color, '--j': String(j) }} title={PARTS[k].name} aria-label={PARTS[k].name} aria-current={here === k || undefined}><Icon of={PARTS[k].icon} size={20} /></a>)}</nav>}
      {PAGES.map((p, i) => <Page key={p.id} p={p} n={i + 1} cls={pageClass(i)} shown={!wide || spreadOf(i) === at || spreadOf(i) === from} />)}
      {wide && at > 0 && <div class="edge l" onClick={() => turn(-1)} />}
      {wide && at < LAST && <div class="edge r" onClick={() => turn(1)} />}
    </div>
    {wide ? <>
      <button type="button" class="turn l" aria-label="Previous page" disabled={at === 0} onClick={() => turn(-1)}><Icon of="left" size={24} /></button>
      <button type="button" class="turn r" aria-label="Next page" disabled={at === LAST} onClick={() => turn(1)}><Icon of="right" size={24} /></button>
      <p class="sr" role="status">{at === 0 ? 'Cover' : at === LAST ? 'Back cover' : `Pages ${at * 2} and ${at * 2 + 1}`}</p>
    </> : <a class="to-contents" href="#contents"><Icon of="menu" size={18} />Contents</a>}
    {VISITING && <a class="to-game" href="./"><Icon of="left" size={18} />Back to the game</a>}
  </main>;
}
/** The page at the top of the screen, when they are one long strip. */
function nearest() {
  const all = PAGES.map((p) => document.getElementById(p.id)!.getBoundingClientRect()), i = all.findIndex((r) => r.bottom > innerHeight * 0.4);
  return Math.max(0, i);
}
