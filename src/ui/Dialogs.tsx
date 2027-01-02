/** Screens that stop the clock: packs of cards and the town menu. The blueprints, stamps, achievements and history open in here too. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD, MOD_NAMES, cashText, mod, modText, modWith, type CardDef, type ModKey, type Offer } from '../sim';
import { canFill, isFull, setFull } from './app';
import { isTouch, quitToTitle, readManual, send, set, setPortholes, toast, ui } from './store';
import { LookChoice } from './Paper';
import { History } from './History';
import { Plans } from './Plans';
import { Stamps } from './Stamps';
import { Achievements } from './Achievements';
import { Book, Pitched } from './Inventions';
import { World } from './World';
import { Close } from './bits';
import { Icon, type IconName } from './icons';
import { Portrait, notableColour } from './notables';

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
  const wrap = <><i class="strip" /><i class="sleeve"><b>{offer.reason}</b><em><Icon of="star" size={64} /></em><small>{offer.cards.length} cards inside</small></i></>;
  return <>
    <h2>{offer.reason}! {offer.open ? 'Pick a card' : 'A pack of cards'}</h2>
    <p>{offer.open ? 'You can only keep one!' : 'Rip it open and keep your favourite!'}</p>
    <div class="table">
      {!offer.open && <button class="pack" onClick={() => { if (send({ type: 'unwrap', offer: offer.id }).ok) setTorn(performance.now()); }} aria-label="Unwrap the cards">{wrap}<span>Unwrap</span></button>}
      {!!offer.open && <div class={`hand ${torn ? 'dealt' : ''}`} ref={hand} tabIndex={-1} role="group" aria-label="Cards to choose from">{offer.cards.map((id, i) => <div class={CARD[id].kind} style={{ '--i': String(i) }} key={id}><CardFace c={CARD[id]} cash={offer.cash ?? 0} go={() => pick(id)} /></div>)}</div>}
      {!!torn && !gone && <div class="pack torn" aria-hidden="true" onAnimationEnd={(e) => { if (e.animationName === 'slip') setGone(true); }}>{wrap}</div>}
    </div>
  </>;
}
const Emblem = ({ id }: { id: string }) => <span class="emblem" aria-hidden="true">{id === 'm-envelope' ? '?' : id === 'm-sponsor' ? <>$<i>$</i><i>$</i></> : CARD[id].cash ? '$' : <Icon of="star" size={74} />}</span>;
function CardFace({ c, cash, go }: { c: CardDef; cash: number; go: () => void }) {
  const s = ui.game.state, perks = Object.entries(c.mods) as [ModKey, number][], held = s.taken.filter((id) => id === c.id).length;
  return <button class={`card ${c.kind}`} onClick={go}><small>{c.cash ? 'Money' : c.kind === 'notable' ? 'Notable person' : held ? `Perk, you have ${held}` : 'Perk'}</small>{c.person ? <span class="who-pic" style={{ '--k': notableColour(c.id) }}><Portrait id={c.id} /></span> : <Emblem id={c.id} />}<b>{c.name}</b><span>{c.cash ? cashText(c, cash) : c.text}{perks.filter(([k]) => mod(s, k) !== (k === 'happy' ? 0 : 1)).map(([k]) => <small key={k} class="total">{MOD_NAMES[k]}: {modText(k, mod(s, k))} now, {modText(k, modWith(s, k, c.id))} with this</small>)}</span></button>;
}

/** The same wooden board as the bank and the others, for screens that stop the clock. */
const Wood = ({ icon, title, close, children }: { icon: IconName; title: string; close: () => void; children: ComponentChildren }) => <><header><Icon of={icon} size={28} /><h2>{title}</h2><Close go={close} /></header><div class="board-body">{children}</div></>;
const WOODEN = ['menu', 'history', 'stamps', 'book', 'feats', 'world'];
const Flick = ({ on, flip, children }: { on: boolean; flip: (on: boolean) => void; children: string }) => <button type="button" class="auto" role="switch" aria-checked={on} onClick={() => flip(!on)}>{children}<i /></button>;

export function Dialog() {
  const s = ui.game.state, ref = useRef<HTMLDialogElement>(null), name = useRef<HTMLInputElement>(null), [news, setNews] = useState('');
  useEffect(() => {
    ref.current?.showModal();
    // Focusing the name field would throw up a keyboard over the menu.
    if (isTouch()) ref.current?.querySelector<HTMLElement>('.main, .card, .pack')?.focus({ preventScroll: true });
  }, []);
  // Blueprints never open by themselves. The number on their button is enough.
  const next = () => { if (s.offers.length) set({ dialog: 'cards' }); else close(); };
  // There is nothing to press to keep a new name. Escape leaves before the field has noticed the change.
  const rename = () => { const to = name.current?.value; if (to !== undefined && to !== s.town) send({ type: 'renameTown', name: to }); };
  const leave = (then: () => void) => { rename(); then(); };
  const close = () => leave(() => set({ dialog: null, stamped: null, plan: null, page: null, feat: null }));
  /** There may be another pack to open after a stamp. */
  const carryOn = () => { if (!ui.stamped) return close(); set({ stamped: null }); next(); };
  const offer = s.offers[0];
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); close(); }} class={`${ui.dialog} ${WOODEN.includes(ui.dialog!) ? 'wood' : ''}`}>
    {/* An open dialog covers the toasts. */}
    {!!news && ui.dialog === 'cards' && <p class="won" role="status">{news}</p>}
    {ui.dialog === 'cards' && offer && <>
      <Cards key={offer.id} offer={offer} done={(text, card) => { setNews(text); if (CARD[card].person) set({ dialog: 'stamps', stamped: card }); else if (!s.offers.length) next(); }} />
      <button class="quiet" onClick={close}>Decide later</button>
    </>}
    {ui.dialog === 'stamps' && <Wood icon="star" title="Notable people" close={carryOn}><Stamps fresh={ui.stamped} close={carryOn} /></Wood>}
    {ui.dialog === 'plans' && <Plans close={close} />}
    {ui.dialog === 'book' && <Wood icon="idea" title={`Invented in ${s.town}`} close={close}><Book close={close} /></Wood>}
    {ui.dialog === 'pitch' && <Pitched close={close} />}
    {ui.dialog === 'history' && <Wood icon="chart" title={`${s.town} so far`} close={close}><History /></Wood>}
    {ui.dialog === 'feats' && <Wood icon="trophy" title="Achievements" close={close}><Achievements /></Wood>}
    {ui.dialog === 'world' && <World close={close} />}
    {ui.dialog === 'menu' && <Wood icon="menu" title="Town menu" close={close}>
      <div class="ways"><button onClick={() => leave(() => set({ dialog: 'feats' }))}><Icon of="trophy" size={26} />Achievements</button><button onClick={() => leave(() => set({ dialog: 'history' }))}><Icon of="chart" size={26} />Stats and charts</button>
        <a href="./manual.html" onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); leave(readManual); }}><Icon of="book" size={26} />Read the manual</a></div>
      <label>Town name<input ref={name} defaultValue={s.town} maxLength={24} onChange={rename} /></label>
      <div class="switches">
        <Flick on={ui.fastNights} flip={(on) => set({ fastNights: on })}>Speed through quiet nights</Flick>
        {canFill() && <Flick on={isFull()} flip={setFull}>Full screen</Flick>}
        <Flick on={ui.portholes} flip={setPortholes}>Live views down the side</Flick>
        <LookChoice />
      </div>
      <p class="hint">{isTouch() ? `Pinch to zoom${ui.look === 'ascii' ? '' : ', twist to turn'}. ` : `${ui.look === 'ascii' ? '' : 'Right-drag turns the map. '}B builds, space pauses, 1 to 3 set the speed. `}Your town saves itself in this browser. Its seed is <b class="seed">{s.seed}</b>.</p>
      <button class="wide-btn quit" onClick={() => leave(quitToTitle)}>Save and quit to title</button>
    </Wood>}
  </dialog>;
}
