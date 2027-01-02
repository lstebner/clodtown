import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import './style.css';
import './title.css';
import { GAME } from './brand';
import { startOffline } from './app';
import { SPEEDS, cell, districtState, guideShows } from '../sim';
import { isPhone, isTouch, pickUp, refresh, send, set, startLoop, ui, useUi } from './store';
import { Stage, drawFrame } from './Map';
import { placePins } from './pins';
import { Bubbles, Compass, Guide, Knobs, PackBag, Puck, Sign, Speeds, Ticker } from './Hud';
import { Hammer, Hand, Placing } from './Hand';
import { Lamp } from './Lamp';
import { Ring } from './Ring';
import { PersonCard } from './Person';
import { District, Forest } from './Land';
import { Portholes } from './Portholes';
import { BoardPanel } from './Boards';
import { Laying, LayerSwitch, TransitPanel } from './Transit';
import { Dialog } from './Dialogs';
import { FeatToast } from './Achievements';
import { TitleScreen } from './Title';
import { paper } from './Paper';
import { toChoose } from './Plans';

/** The card for whatever is selected on the map. */
function Selected() {
  const { selection: sel, hand } = useUi(), s = ui.game.state;
  if (!sel || hand) return null;
  if (sel.kind === 'structure') { const x = s.structures[sel.id]; return x ? <Ring key={x.id} x={x} /> : null; }
  if (sel.kind === 'person') return <PersonCard key={sel.id} id={sel.id} />;
  if (sel.kind === 'district') return districtState(s, sel.id) === 'open' ? null : <District id={sel.id} />;
  if (sel.kind !== 'lot') return null;
  return s.owned[cell(sel.c, sel.r)] ? null : <Forest c={sel.c} r={sel.r} />;
}
function App() {
  const u = useUi(), s = u.game.state, phone = isPhone(), busy = !!(u.placing || u.layer || (u.selection && !u.hand)), laying = u.layer?.adding && isTouch(), ringed = u.selection?.kind === 'structure' && !u.hand;
  const [, again] = useState(0);
  // Turning a phone changes which layout is in use.
  useEffect(() => { const f = () => again((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  // The camera comes in from wherever the title screen left it.
  useEffect(() => { if (!u.title) paper.open(); }, [u.title]);
  const title = u.title ?? u.leaving;
  if (u.title) return <div class="game"><Stage key="map" /><TitleScreen key="title" /></div>;
  return <div class={`game ${title ? 'arriving' : ''} ${u.hand ? 'dealing' : ''} ${busy ? 'busy' : ''} ${u.board ? 'reading' : ''} ${u.placing ? 'laying' : ''} ${ringed ? 'ringed' : ''}`}>
    <Stage key="map" />
    {title && <TitleScreen key="title" />}
    <Bubbles />
    <div class="hud">
      <Sign />
      {!u.hand && !u.board && !(busy && phone) && <PackBag />}
      {!u.hand && !busy && !u.board && <Guide />}
      {!(u.layer && !phone) && !u.board && !(phone && (u.hand || ringed)) && <Portholes />}
      <div class="corner-l"><Ticker /><div class="toasts" role="status">{u.toasts.map((t) => (t.feats ? <FeatToast key={t.id} ids={t.feats} /> : <div key={t.id} class={t.mood}>{t.text}</div>))}</div><Puck />{!(u.hand && !phone) && <Knobs />}</div>
      <div class="corner-r">{guideShows(s, 'people') && <Compass />}<LayerSwitch />{guideShows(s, 'speed') && <Speeds />}</div>
    </div>
    <Selected />
    {u.layer && !laying && <TransitPanel />}
    {u.hand && <Hand />}
    {u.placing ? <Placing /> : laying ? <Laying /> : !u.board && <Hammer />}
    {u.board && <BoardPanel key={u.board} />}
    {u.banner > 0 && <div class="banner" key={u.banner} role="status"><b>Level {u.banner}</b>{guideShows(s, 'cards') && <span>{toChoose() && guideShows(s, 'plans') ? 'Pick a card and a blueprint' : 'Pick a card'}</span>}</div>}
    {u.lamp && <Lamp />}
    {u.dialog && <Dialog key={u.dialog} />}
  </div>;
}

addEventListener('keydown', (e) => {
  if (ui.title || ui.dialog || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
  if (e.key === 'Escape') {
    const l = ui.layer;
    if (ui.lamp) set({ lamp: null });
    else if (ui.places) set({ places: false });
    else if (l) set({ layer: l.adding ? { ...l, adding: false, spot: null } : l.closing ? { ...l, closing: false } : l.stop ? { ...l, stop: null } : l.line ? { ...l, line: null } : null });
    else set({ placing: null, selection: null, hand: null, board: null, raised: null });
  }
  else if (e.key === ' ') { if ((e.target as HTMLElement).matches?.('button, summary')) return; e.preventDefault(); set({ speed: ui.speed ? 0 : SPEEDS[0] }); }
  else if (e.key === 'b' || e.key === 'B') document.querySelector<HTMLElement>('.hammer')?.click();
  else if ('123'.includes(e.key)) set({ speed: SPEEDS[Number(e.key) - 1] });
});
// Lettering that arrives late changes how big the floating cards are.
document.fonts.ready.then(refresh);
pickUp();
render(<App />, document.getElementById('app')!);
startLoop(() => { drawFrame(); placePins(); });
document.title = GAME.name;
document.addEventListener('fullscreenchange', refresh);
startOffline(refresh);
if (import.meta.env.DEV) Object.assign(window, { modtown: ui, modtownSet: set, modtownSend: send });
