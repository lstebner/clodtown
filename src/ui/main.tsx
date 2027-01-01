import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import '@fontsource/overpass/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import { CARD, cashText, clockText, sunOf, calendar, index, levelProgress, mod, modText, modWith, owed, MOD_NAMES, SPEEDS, type CardDef, type ModKey, type Offer } from '../sim';
import { WEATHER } from './theme';
import { isTouch, newTown, send, set, startLoop, toast, ui, useUi } from './store';
import { Speeds, Stage, drawFrame } from './Map';
import { LookChoice } from './Paper';
import { Panel, money } from './Panel';
import { History } from './History';
import { Plans, toChoose } from './Plans';
import { Stamps } from './Stamps';
import { Portrait, notableColour } from './notables';

function TopBar() {
  const s = ui.game.state, c = calendar(s.time), w = WEATHER[s.weather], lv = levelProgress(s), pop = index(s).people.filter((p) => p.kind === 'resident').length;
  return <header>
    <button class="sign" onClick={() => set({ dialog: 'menu' })} title="Town menu"><b>{s.town}</b><small>Pop. {pop}</small></button>
    <button class="level" onClick={() => set({ tab: 'town', selection: null, placing: null })} title={`${lv.need - lv.now} XP to level ${lv.level + 1}. Every level lets you pick a card.`}>
      <b>Level {lv.level}</b><span class="bar"><i style={{ width: `${(lv.now / lv.need) * 100}%` }} /></span><small>{lv.need - lv.now} XP to go</small>
    </button>
    <div class="stat cash"><b class={s.cash < 0 ? 'neg' : ''}>{money(s.cash)}</b><small>{s.loans.length ? `owes ${money(owed(s))}` : 'treasury'}</small></div>
    <div class="stat rate"><b>{Math.round(s.rating)}</b><small>rating</small></div>
    <div class="stat clock" title={`Sunrise ${clockText(sunOf(s.time).rise)}, sunset ${clockText(sunOf(s.time).set)}`}><b>{String(c.hour).padStart(2, '0')}:{String(c.minute - (c.minute % 5)).padStart(2, '0')}</b><small>{c.month} {c.day}, year {c.year}</small></div>
    <div class="stat sky-now"><b class="mono">{w.icon}</b><small>{w.label}, {c.season}</small></div>
    {s.offers.length > 0 && <button class="cardbtn" onClick={() => set({ dialog: 'cards' })}>{s.offers[0].reason}! {s.offers[0].open ? 'Pick a card' : 'Unwrap your cards'}{s.offers.length > 1 ? ` (${s.offers.length})` : ''}</button>}
    {!s.offers.length && toChoose() > ui.putOff && <button class="cardbtn draft" onClick={() => set({ dialog: 'plans' })}>Choose a blueprint</button>}
    <Speeds />
  </header>;
}

/** A wrapped pack, which the player tears open to find the cards to choose from. Once it is open it stays open. */
function Cards({ offer, done }: { offer: Offer; done: (news: string, card: string) => void }) {
  const [torn, setTorn] = useState(0), [gone, setGone] = useState(false), hand = useRef<HTMLDivElement>(null);
  // The pack had the focus and is gone now. Focus the cards rather than one of them, so that neither looks chosen.
  useEffect(() => { if (torn) hand.current?.focus({ preventScroll: true }); }, [torn]);
  const pick = (card: string) => {
    // A second tap on the pack would land on whichever card comes out under it.
    if (performance.now() - torn < 1100) return;
    send({ type: 'pickCard', offer: offer.id, card });
    // The log says how much it came to, which for an envelope nobody knew until now.
    const news = CARD[card].cash ? ui.game.state.log[0].text : '';
    if (news) toast(news, 'good');
    done(news, card);
  };
  const wrap = <><i class="strip" /><i class="sleeve"><b>{offer.reason}</b><em>*</em><small>{offer.cards.length} cards inside</small></i></>;
  return <>
    <h2>{offer.reason}! {offer.open ? 'Pick a card' : 'A pack of cards'}</h2>
    <p>{offer.open ? `Keep one. The other may come round again.` : 'You get one every time the town levels up. Unwrap it, then keep one card.'}</p>
    <div class="table">
      {!offer.open && <button class="pack" onClick={() => { if (send({ type: 'unwrap', offer: offer.id }).ok) setTorn(performance.now()); }} aria-label="Unwrap the cards">{wrap}<span>Unwrap</span></button>}
      {!!offer.open && <div class={`hand ${torn ? 'dealt' : ''}`} ref={hand} tabIndex={-1} role="group" aria-label="Cards to choose from">{offer.cards.map((id, i) => <div class={CARD[id].kind} style={{ '--i': String(i) }} key={id}><CardFace c={CARD[id]} cash={offer.cash ?? 0} go={() => pick(id)} /></div>)}</div>}
      {!!torn && !gone && <div class="pack torn" aria-hidden="true" onAnimationEnd={(e) => { if (e.animationName === 'slip') setGone(true); }}>{wrap}</div>}
    </div>
  </>;
}
const FACES: Record<string, string> = {
  perk: '     *\n   * | *\n  -- + --\n   * | *\n     *',
  'm-grant': ' ___________\n|$    _    $|\n|    (_)    |\n|$_________$|', 'm-sponsor': '  ___   ___\n / $ \\ / $ \\\n \\___/ \\___/\n   / $ \\\n   \\___/', 'm-envelope': ' ___________\n|\\         /|\n|  \\  ?  /  |\n|____\\_/____|',
};
function CardFace({ c, cash, go }: { c: CardDef; cash: number; go: () => void }) {
  const s = ui.game.state, perks = Object.entries(c.mods) as [ModKey, number][], held = s.taken.filter((id) => id === c.id).length;
  return <button class={`card ${c.kind}`} onClick={go}><small>{c.cash ? 'Money' : c.kind === 'notable' ? 'Notable person' : held ? `Perk, you have ${held}` : 'Perk'}</small>{c.person ? <span class="who-pic" style={{ '--k': notableColour(c.id) }}><Portrait id={c.id} /></span> : <pre aria-hidden="true">{FACES[c.id] ?? FACES[c.kind]}</pre>}<b>{c.name}</b><span>{c.cash ? cashText(c, cash) : c.text}{perks.map(([k]) => <small key={k} class="total">{MOD_NAMES[k]}: {mod(s, k) === (k === 'happy' ? 0 : 1) ? 'no bonus yet' : `${modText(k, mod(s, k))} now`}, {modText(k, modWith(s, k, c.id))} with this</small>)}</span></button>;
}

function Dialog() {
  const s = ui.game.state, ref = useRef<HTMLDialogElement>(null), name = useRef<HTMLInputElement>(null), settled = useRef<HTMLInputElement>(null), [news, setNews] = useState('');
  useEffect(() => {
    ref.current?.showModal();
    // Focusing the name field would throw up a keyboard over the welcome.
    if (isTouch()) ref.current?.querySelector<HTMLElement>('.main, .card, .pack')?.focus({ preventScroll: true });
  }, []);
  // Closing the tree with blueprints left means saving them, so stop asking until there is another.
  const next = () => { if (s.offers.length) set({ dialog: 'cards' }); else if (toChoose()) set({ dialog: 'plans' }); else close(); };
  const close = () => set({ dialog: null, stamped: null, putOff: ui.dialog === 'plans' ? toChoose() : ui.putOff });
  const start = () => { const town = name.current?.value ?? ''; if (settled.current?.checked) return newTown(town, 'settled'); close(); send({ type: 'renameTown', name: town }); };
  const offer = s.offers[0];
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); if (ui.dialog === 'welcome') start(); else close(); }} class={ui.dialog!}>
    {/* An open dialog covers the toasts. */}
    {!!news && (ui.dialog === 'cards' || ui.dialog === 'plans') && <p class="won" role="status">{news}</p>}
    {ui.dialog === 'cards' && offer && <>
      <Cards key={offer.id} offer={offer} done={(text, card) => { setNews(text); if (CARD[card].person) set({ dialog: 'stamps', stamped: card }); else if (!s.offers.length) next(); }} />
      <button class="quiet" onClick={close}>Decide later</button>
    </>}
    {ui.dialog === 'stamps' && <Stamps fresh={ui.stamped} close={() => { if (!ui.stamped) return close(); set({ stamped: null }); next(); }} />}
    {ui.dialog === 'plans' && <Plans close={close} />}
    {ui.dialog === 'welcome' && <form onSubmit={(e) => { e.preventDefault(); start(); }}>
      <h2>Welcome, planner</h2>
      <p>Four founders are walking into town with tents, some savings and nowhere to live. You decide what gets built, and where. They decide everything else.</p>
      <p>A short guide will show you the ropes. As the town grows it levels up. Every level lets you choose a new blueprint to build from, and pick a card.</p>
      <label>Name your town<input ref={name} name="town" defaultValue="Modtown" maxLength={24} /></label>
      <label class="check"><input type="checkbox" ref={settled} /> Skip the guide and start with a farm and apartments</label>
      <button class="main">Open the town</button>
    </form>}
    {ui.dialog === 'history' && <><h2>{s.town}</h2><History /></>}
    {ui.dialog === 'menu' && <>
      <h2>Town menu</h2>
      <button class="wide-btn" onClick={() => set({ dialog: 'history' })}>Town stats and charts</button>
      <label>Town name<input ref={name} defaultValue={s.town} maxLength={24} /></label>
      <label class="check"><input type="checkbox" checked={ui.fastNights} onChange={(e) => set({ fastNights: e.currentTarget.checked })} /> Speed through quiet nights</label>
      <LookChoice />
      <p class="hint">{ui.look === 'ascii' ? '' : isTouch() ? 'Twist two fingers to turn the map. ' : 'Drag with the right mouse button to turn or tilt the map. '}{isTouch() ? 'Pinch the map to zoom, and drag to look around. ' : 'Space pauses, 1 to 3 set the speed, Esc cancels. '}Your town saves itself in this browser.</p>
      <button class="main" onClick={() => { send({ type: 'renameTown', name: name.current!.value }); close(); }}>Done</button>
      <NewTown />
    </>}
  </dialog>;
}
function NewTown() {
  const [sure, setSure] = useState(false);
  return sure ? <p class="confirm">This erases {ui.game.state.town}. <button class="danger" onClick={() => { newTown('Modtown'); set({ dialog: 'welcome' }); }}>Erase and restart</button> <button onClick={() => setSure(false)}>Keep it</button></p>
    : <button class="quiet" onClick={() => setSure(true)}>Start a new town</button>;
}

function App() {
  const u = useUi(), s = u.game.state;
  return <>
    <TopBar />
    <main><Stage /><Panel /></main>
    <footer><b>News</b><span key={s.log[0]?.t + s.log[0]?.text}>{s.log[0]?.text}</span></footer>
    {u.banner > 0 && <div class="banner" key={u.banner} role="status"><b>Level {u.banner}</b><span>{toChoose() ? 'Pick a card and a blueprint' : 'Pick a card'}</span></div>}
    {u.dialog && <Dialog key={u.dialog} />}
  </>;
}

addEventListener('keydown', (e) => {
  if (ui.dialog || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
  if (e.key === 'Escape') {
    const l = ui.layer;
    set(!l ? { placing: null, selection: null } : { layer: l.adding ? { ...l, adding: false, spot: null } : l.closing ? { ...l, closing: false } : l.stop ? { ...l, stop: null } : l.line ? { ...l, line: null } : null });
  }
  else if (e.key === ' ') { e.preventDefault(); set({ speed: ui.speed ? 0 : SPEEDS[0] }); }
  else if ('123'.includes(e.key)) set({ speed: SPEEDS[Number(e.key) - 1] });
});
render(<App />, document.getElementById('app')!);
startLoop(drawFrame);
if (import.meta.env.DEV) Object.assign(window, { modtown: ui });
