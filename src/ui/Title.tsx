/** The title screen: carry on with a town, start one, or look after the ones that are kept. A copy of a town plays behind it. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { seedFrom, type Opening } from '../sim';
import { canFill, hasUpdate, isFull, setFull, update } from './app';
import { GAME, STUDIO } from './brand';
import { Cow } from './Cow';
import { Icon, Pawn } from './icons';
import { money, plural } from './bits';
import { forgetTown, freeSlot, keepTown, keptTowns, lastTown, readFile, refreshSaves, saveFile, settled, SLOTS, type Kept, type Slot } from './saves';
import { isTouch, newTown, openTown, refresh, set, showBehind, ui, useUi } from './store';

const FULL = 'Every lot is taken! Bulldoze a town to make room.';
/** One is offered at random, leaving out any that a town already has. */
const NAMES = ['Modtown', 'Foldham', 'Paperton', 'Creaseville', 'Cardiff Cut', 'Snipswich'];
const DAY_MS = 864e5;
/** When a town was last played, in the player's own days. */
function playedText(t: number | undefined) {
  if (!t) return null;
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY_MS);
  return days <= 0 ? 'Played today' : days === 1 ? 'Played yesterday' : days < 60 ? `Played ${days} days ago` : 'Played ages ago';
}

/** A strip of card with something to choose on it. A wooden figure stands beside the one that Enter would press. */
function Strip({ row, col = 0, kind = '', first, go, children, label }: { row: number; col?: number; kind?: string; /** Where the figure starts. */ first?: boolean; go: () => void; children: ComponentChildren; label?: string }) {
  return <button type="button" class={`strip ${kind}`} data-row={row} data-col={col} data-first={first || undefined} aria-label={label} onClick={go}>{!col && kind !== 'small' && <i class="cursor"><Pawn size={34} fill="#c9544a" /></i>}{children}</button>;
}

export function TitleScreen() {
  useUi();
  const view = ui.title ?? ui.leaving!, box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), from = useRef('');
  const [kept, setKept] = useState(keptTowns), [note, setNote] = useState(''), [doomed, setDoomed] = useState<Slot | null>(null), [pointed, setPointed] = useState<Slot | null>(null);
  const last = lastTown(kept), latest = kept.find((k) => k?.slot === last)?.about, any = kept.some(Boolean);
  const reread = () => { const all = keptTowns(); setKept(all); return all; };
  const to = (title: NonNullable<typeof ui.title>, say = '') => { from.current = view; setNote(say); setDoomed(null); set({ title }); };
  const back = () => { if (doomed) return setDoomed(null); if (view !== 'menu') to('menu'); };
  const start = () => (freeSlot() ? to('new') : to('towns', FULL));
  const open = (n: Slot) => { if (!openTown(n)) { reread(); to('towns', "That town won't open. Its save might be damaged."); } };
  const erase = (n: Slot) => { forgetTown(n); setDoomed(null); setNote(''); setPointed(null); const all = reread(); if (ui.behind === n) showBehind(lastTown(all) ?? 'show'); };
  const take = async (f: File | undefined) => {
    if (!f) return;
    const got = await readFile(f).catch(() => ({ error: "That file can't be read." })), n = freeSlot();
    if ('error' in got) return setNote(got.error!);
    if (!n) return setNote(FULL);
    if (!keepTown(n, got.json) || !await settled()) { forgetTown(n); return setNote('This browser has no room for another town.'); }
    reread(); setPointed(n); to('towns', `${got.about.town} has moved in!`);
  };

  // Another tab may have played or bulldozed one of these.
  useEffect(() => { const f = () => { if (!document.hidden) void refreshSaves().then(reread); }; addEventListener('storage', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('storage', f); document.removeEventListener('visibilitychange', f); }; }, []);
  // The town being pointed at comes up behind the list. Wait a moment, as the pointer may only be passing over.
  useEffect(() => {
    const want = (view === 'towns' && pointed) || last || 'show';
    if (!ui.title || want === ui.behind) return;
    const t = setTimeout(() => showBehind(want), 280);
    return () => clearTimeout(t);
  }, [view, pointed, last]);
  const choices = () => [...box.current!.querySelectorAll<HTMLElement>('[data-row]')];
  useLayoutEffect(() => {
    if (!ui.title) return;
    const all = choices(), came = view === 'menu' && all.find((q) => q.closest<HTMLElement>('[data-to]')?.dataset.to === from.current), first = came || all.find((q) => q.dataset.first) || all[0];
    // On a touch screen a focused field would bring up the keyboard.
    if (isTouch() && first?.matches('input')) return;
    first?.focus({ preventScroll: true });
    if (first?.matches('input')) (first as HTMLInputElement).select();
  }, [view, doomed, !!kept[0], !!kept[1], !!kept[2]]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!ui.title || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); return back(); }
      const at = document.activeElement as HTMLElement | null, typing = at?.matches('input'), by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (!by || (typing && by[1])) return;
      e.preventDefault();
      const all = choices(), now = all.find((q) => q === at);
      if (!now) return all[0]?.focus();
      const row = +now.dataset.row!, col = +now.dataset.col!, rows = [...new Set(all.map((q) => +q.dataset.row!))].sort((a, b) => a - b), line = (r: number) => all.filter((q) => +q.dataset.row! === r);
      if (by[1]) return line(row).find((q) => +q.dataset.col! === col + by[1])?.focus();
      // Off the end of the list comes round to the other end.
      const next = line(rows[(rows.indexOf(row) + by[0] + rows.length) % rows.length]);
      (next.find((q) => +q.dataset.col! === col) ?? next[0]).focus();
    };
    addEventListener('keydown', keys); return () => removeEventListener('keydown', keys);
  });
  /** The mouse moves the figure too, so there is only ever one thing chosen. A list that opens under a mouse at rest doesn't count. */
  const point = (e: PointerEvent) => { const q = e.pointerType === 'mouse' && !!(e.movementX || e.movementY) && (e.target as HTMLElement).closest<HTMLElement>('button[data-row], a[data-row]'); if (q && q !== document.activeElement && !document.activeElement?.matches('input')) q.focus({ preventScroll: true }); };
  const seen = (e: FocusEvent) => { const n = Number((e.target as HTMLElement).closest<HTMLElement>('[data-slot]')?.dataset.slot); if (n && kept[n - 1]?.about) setPointed(n as Slot); };

  return <main class={`title ${view} ${ui.leaving ? 'leaving' : ''}`} ref={box} inert={!!ui.leaving} onPointerMove={point} onFocusIn={seen}>
    <GAME.Logo />
    <input type="file" ref={file} hidden accept=".json,application/json" onChange={(e) => { const q = e.currentTarget; void take(q.files?.[0]); q.value = ''; }} />
    {view === 'menu' && <nav class="choices" key="menu" aria-label="Main menu">
      {note && <p class="note" role="status">{note}</p>}
      {last && latest && <Strip row={0} first kind="big" go={() => open(last)}><b>Continue</b><small>{latest.town}, level {latest.level}</small></Strip>}
      <span data-to="new" class="wrap"><Strip row={1} first={!latest} kind={latest ? '' : 'big'} go={start}><b>New town</b></Strip></span>
      <span data-to="towns" class="wrap"><Strip row={2} go={() => (any ? to('towns') : file.current!.click())}><b>{any ? 'Load a town' : 'Import a town'}</b></Strip></span>
      {hasUpdate() && <Strip row={2.5} kind="small" go={update}><Icon of="star" size={20} /> New version's here. Grab it!</Strip>}
      <div class="foot"><a class="strip small" href="./manual.html" data-row={3} data-col={0}><Icon of="book" size={22} /> Manual</a>
        <span data-to="studio" class="wrap"><Strip row={3} col={1} kind="small" go={() => to('studio')}><Cow width={42} /> About {STUDIO.name}</Strip></span></div>
    </nav>}
    {view === 'menu' && canFill() && <button type="button" class="full" data-row={3} data-col={2} aria-label="Full screen" title="Full screen" aria-pressed={isFull()} onClick={() => setFull(!isFull())}><Icon of="full" size={22} /></button>}
    {view === 'towns' && <section class="choices" key="towns" aria-label="Your towns">
      <h2>Your towns</h2>
      {note && <p class="note" role="status">{note}</p>}
      {SLOTS.map((n) => { const k = kept[n - 1]; return doomed === n && k ? <Doomed key={n} k={k} yes={() => erase(n)} no={() => setDoomed(null)} /> : <Lot key={n} n={n} k={k} first={last ? n === last : !k} open={() => open(n)} start={start} bulldoze={() => { setNote(''); setDoomed(n); }} />; })}
      <div class="foot"><Strip row={9} kind="small" go={back}>Back</Strip><Strip row={9} col={1} kind="small" go={() => (freeSlot() ? file.current!.click() : setNote(FULL))}><Icon of="import" size={17} /> Import a town</Strip></div>
    </section>}
    {view === 'new' && <Founding key="new" names={kept.flatMap((k) => (k?.about ? [k.about.town] : []))} back={back} full={() => to('towns', FULL)} />}
    {view === 'studio' && <About key="studio" back={back} />}
  </main>;
}

/** One of the three places for a town: its sign, or an empty lot. */
function Lot({ n, k, first, open, start, bulldoze }: { n: Slot; k: Kept | null; first: boolean; open: () => void; start: () => void; bulldoze: () => void }) {
  const a = k?.about, played = playedText(k?.played);
  if (!k) return <div class="lot-row"><Strip row={n} first={first} kind="empty" go={start}><b>Empty lot</b><small>Start a town here</small></Strip></div>;
  return <div class="lot-row" data-slot={n}>
    {a ? <Strip row={n} first={first} kind="town" go={open}><b>{a.town}</b><span><span>Pop. {a.pop.toLocaleString('en-US')}</span><span><Icon of="star" size={13} /> {a.rating}</span><span>Level {a.level}</span><span>{money(a.cash)}</span>{a.isles > 1 && <span>{a.isles} islands</span>}</span><small><span>{a.when}</span>{played && <span>{played}</span>}</small></Strip>
      : <Strip row={n} first={first} kind="town broken" go={open}><b>Town {n}</b><small>This one won't open. Export it to keep a copy.</small></Strip>}
    <div class="tools"><button type="button" data-row={n} data-col={1} aria-label={`Export ${a?.town ?? `town ${n}`}`} title="Export" onClick={() => saveFile(n)}><Icon of="export" size={20} /></button>
      <button type="button" data-row={n} data-col={2} aria-label={`Delete ${a?.town ?? `town ${n}`}`} title="Delete" onClick={bulldoze}><Icon of="remove" size={20} /></button></div>
  </div>;
}
function Doomed({ k, yes, no }: { k: Kept; yes: () => void; no: () => void }) {
  const pop = k.about?.pop ?? 0;
  return <div class="doomed" role="alertdialog" aria-label={`Delete ${k.about?.town ?? 'this town'}?`}><b>Bulldoze {k.about?.town ?? `town ${k.slot}`}?</b><p>{pop ? `${plural(pop, 'resident')} and every last building, gone for good.` : 'It will be gone for good.'}</p>
    <div><button type="button" data-row={k.slot} data-col={0} data-first onClick={no}>Keep it</button><button type="button" class="danger" data-row={k.slot} data-col={1} onClick={yes}>Delete forever</button></div></div>;
}

/** Who made the game, and where to find their others. */
function About({ back }: { back: () => void }) {
  return <section class="choices credits" aria-label={`About ${STUDIO.name}`}>
    <Cow width={230} />
    <h2>{STUDIO.name}</h2>
    <p>{GAME.name} is a {STUDIO.name} game.</p>
    <h3>More from the herd</h3>
    <div class="games">{STUDIO.games.map((g, i) => <a key={g.url} class="strip" href={g.url} target="_blank" rel="noopener noreferrer" data-row={i} data-col={0}><b>{g.name}</b><small>{g.text}</small></a>)}</div>
    <div class="foot"><Strip row={9} first kind="small" go={back}>Back</Strip><a class="strip small" href={STUDIO.discord} target="_blank" rel="noopener noreferrer" data-row={9} data-col={1}><Icon of="talk" size={20} /> Join our Discord</a></div>
  </section>;
}

const OPENINGS: [Opening, string, string][] = [['fresh', 'From scratch', 'Four founders and their tents'], ['settled', 'Head start', 'A farm and some apartments']];
/** Naming a town, and choosing how it begins. */
function Founding({ names, back, full }: { names: string[]; back: () => void; full: () => void }) {
  const name = useRef<HTMLInputElement>(null), seed = useRef<HTMLInputElement>(null), [opening, setOpening] = useState<Opening>('fresh'), [idea] = useState(() => { const free = NAMES.filter((n) => !names.includes(n)); return free[Math.floor(Math.random() * free.length)]; });
  return <form class="choices founding" onSubmit={(e) => { e.preventDefault(); if (!newTown(name.current!.value, opening, seedFrom(seed.current!.value)) && !freeSlot()) full(); refresh(); }}>
    <h2>New town</h2>
    <label>Name<input ref={name} name="town" data-row={0} data-col={0} data-first defaultValue={idea} maxLength={24} autocomplete="off" /></label>
    <div class="openings" role="group" aria-label="How it begins">{OPENINGS.map(([id, title, text], i) => <button type="button" key={id} data-row={1} data-col={i} aria-pressed={opening === id} onClick={() => setOpening(id)}><b>{title}</b><small>{text}</small></button>)}</div>
    <label>Seed<input ref={seed} name="seed" data-row={2} data-col={0} placeholder="Leave empty for a surprise" maxLength={40} autocomplete="off" spellcheck={false} /></label>
    <div class="foot"><Strip row={3} kind="small" go={back}>Back</Strip><button class="main" data-row={3} data-col={1}>Break ground</button></div>
  </form>;
}
