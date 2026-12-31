import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import '@fontsource/overpass/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import { CARD, clockText, sunOf, calendar, index, levelProgress, mod, modText, modWith, owed, MOD_NAMES, type CardDef, type ModKey } from '../sim';
import { ART, WEATHER } from './theme';
import { isTouch, newTown, send, set, startLoop, ui, useUi } from './store';
import { Speeds, Stage, drawFrame } from './Map';
import { LookChoice, Picture } from './Paper';
import { Panel, money } from './Panel';
import { History } from './History';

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
    {s.offers.length > 0 && <button class="cardbtn" onClick={() => set({ dialog: 'cards' })}>{s.offers[0].reason}! Pick a card{s.offers.length > 1 ? ` (${s.offers.length})` : ''}</button>}
    <Speeds />
  </header>;
}

function CardFace({ c, go }: { c: CardDef; go: () => void }) {
  const s = ui.game.state, perks = Object.entries(c.mods ?? {}) as [ModKey, number][];
  const pic = c.kind === 'notable' ? '   _____\n  /     \\\n | o   o |\n |   u   |\n  \\_____/' : c.unlock ? ART[c.unlock[c.unlock.length - 1]] ?? ' v v v v v\n Y Y Y Y Y\n v v v v v' : c.crop ? '  O O O O\n O O O O O\n  O O O O' : c.cash ? '  _______\n |  $$$  |\n | $$$$$ |\n |__$$$__|' : '     *\n   * | *\n  -- + --\n   * | *\n     *';
  return <button class={`card ${c.kind}`} onClick={go}><small>{{ blueprint: 'Blueprint', perk: 'Perk', notable: 'Notable person' }[c.kind]}</small>{c.unlock ? <Picture def={c.unlock[c.unlock.length - 1]}><pre aria-hidden="true">{pic}</pre></Picture> : <pre aria-hidden="true">{pic}</pre>}<b>{c.name}</b><span>{c.text}{perks.map(([k, v]) => <small key={k} class="total">{MOD_NAMES[k]}: {mod(s, k) === (k === 'happy' ? 0 : 1) ? 'no bonus yet' : `${modText(k, mod(s, k))} now`}, {modText(k, modWith(s, k, v))} with this</small>)}</span></button>;
}

function Dialog() {
  const s = ui.game.state, ref = useRef<HTMLDialogElement>(null), name = useRef<HTMLInputElement>(null), settled = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    // Focusing the name field would throw up a keyboard over the welcome.
    if (isTouch()) ref.current?.querySelector<HTMLElement>('.main, .card')?.focus({ preventScroll: true });
  }, []);
  const close = () => set({ dialog: null });
  const start = () => { const town = name.current?.value ?? ''; if (settled.current?.checked) return newTown(town, 'settled'); close(); send({ type: 'renameTown', name: town }); };
  const offer = s.offers[0];
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); if (ui.dialog === 'welcome') start(); else close(); }} class={ui.dialog!}>
    {ui.dialog === 'cards' && offer && <>
      <h2>{offer.reason}! Pick a card</h2><p>You get one every time the town levels up. The other two may come round again.</p>
      <div class="hand">{offer.cards.map((id) => <CardFace key={`${offer.id}${id}`} c={CARD[id]} go={() => { send({ type: 'pickCard', offer: offer.id, card: id }); if (!ui.game.state.offers.length) close(); }} />)}</div>
      <button class="quiet" onClick={close}>Decide later</button>
    </>}
    {ui.dialog === 'welcome' && <form onSubmit={(e) => { e.preventDefault(); start(); }}>
      <h2>Welcome, planner</h2>
      <p>Four founders are walking into town with tents, some savings and nowhere to live. You decide what gets built, and where. They decide everything else.</p>
      <p>A short guide will show you the ropes. As the town grows it levels up, and every level lets you pick a card with something new.</p>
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
    {u.banner > 0 && <div class="banner" key={u.banner} role="status"><b>Level {u.banner}</b><span>Pick a card</span></div>}
    {u.dialog && <Dialog key={u.dialog} />}
  </>;
}

addEventListener('keydown', (e) => {
  if (ui.dialog || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
  if (e.key === 'Escape') set({ placing: null, selection: null });
  else if (e.key === ' ') { e.preventDefault(); set({ speed: ui.speed ? 0 : 1 }); }
  else if ('123'.includes(e.key)) set({ speed: [1, 3, 8][Number(e.key) - 1] });
});
render(<App />, document.getElementById('app')!);
startLoop(drawFrame);
if (import.meta.env.DEV) Object.assign(window, { modtown: ui });
