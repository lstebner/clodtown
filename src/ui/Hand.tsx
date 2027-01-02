/** Building: a hand of cards fanned out over the map, the decks they come from, and the card being played. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { QUICK_BUILD_TIME, STRUCTURES, addressOf, appealAt, besideWhat, buildWait, cell, cellPos, guideShows, index, quote, siteWait, type GameState, type StructureDef, type TransitKind } from '../sim';
import { ART, RIDES, artFor } from './theme';
import { DECKS, answer, cardsIn, deckOf, openDecks, wanted as wantedIn, type DeckId } from './decks';
import { deal, isPhone, isShort, isTouch, send, set, tap, toast, ui, useUi } from './store';
import { Picture } from './Paper';
import { openLayer } from './Transit';
import { Icon } from './icons';
import { Close, Coin, LumberChoice, crewText, lumberText, money, plural, st, timeText } from './bits';

const FIELD = ' v v v v v\n Y Y Y Y Y\n v v v v v\n Y Y Y Y Y';
/** The one thing to know about a building at a glance. */
const fact = (d: StructureDef) => d.beds ? plural(d.beds, 'bed') : d.rooms ? plural(d.rooms, 'room') : d.jobs ? plural(d.jobs, 'job') : d.aura ? `Looks ${d.aura > 0 ? '+' : ''}${d.aura}` : d.venue?.free ? 'Free to visit' : d.power ? 'Sells power' : 'Runs itself';
const facts = (s: GameState, d: StructureDef) => [d.beds && plural(d.beds, 'bed'), d.rooms && plural(d.rooms, 'room'), d.jobs && plural(d.jobs, 'job'), d.coast && 'by the sea', d.beside && `beside a ${besideWhat(s, d)}`, d.aura && `looks ${d.aura > 0 ? '+' : ''}${d.aura}`, d.lift && `mood +${d.lift.value} after a visit`, d.snowy && 'only open in the snow', d.outdoor && 'shut in winter'].filter(Boolean).join(', ');
const buildTime = (d: StructureDef) => timeText(st().quick ? Math.min(d.build, QUICK_BUILD_TIME) : d.build);
/** The block that was picked before the card, if that is how it went. */
const chosenLot = () => { const q = ui.selection; return q?.kind === 'lot' && st().owned[cell(q.c, q.r)] ? q : null; };
const wanted = () => wantedIn(st());

/** The big yellow button. It gets the cards out, and puts them away. */
export function Hammer() {
  const out = !!useUi().hand;
  const go = () => {
    if (out) return set({ hand: null, selection: null, raised: null });
    set(deal());
  };
  return <button data-at="build" class={`hammer ${out ? 'out' : ''} ${wanted() && !out ? 'call' : ''}`} aria-expanded={out} aria-label={out ? 'Put the cards away' : 'Build'} title={out ? 'Put the cards away' : 'Build (B)'} onClick={go}><Icon of={out ? 'close' : 'hammer'} size={isPhone() || isShort() ? 38 : 48} /></button>;
}

function What({ def, lot }: { def: string | null; lot: ReturnType<typeof chosenLot> }) {
  const s = st(), d = def ? STRUCTURES[def] : null, next = wanted();
  if (!d && next && deckOf(next) !== ui.hand) return <div class="what idle"><p class="do">The {STRUCTURES[next].name} card is under {DECKS[deckOf(next)].label}.</p></div>;
  if (!d) return <div class="what idle"><p>{lot ? `What should go on ${addressOf(s, lot)}?` : 'Pick a card, any card!'} {crewText()}</p></div>;
  const q = quote(s, d.id), only = buildWait(s, d.id) ?? (lot && siteWait(s, d.id, lot.c, lot.r)), short = Math.ceil(q.cost - s.cash);
  const asked = next === d.id && !only && short <= 0;
  // The rest is on the next card, while choosing a block. One thing at a time.
  return <div class="what" role="status">{asked && <p class="do">{lot ? `${tap()} the card to build it here!` : `${tap()} this card to pick it up!`}</p>}<p><b>{d.name}.</b> {d.blurb}</p>{(!asked || lot) && <p class="hint">{facts(s, d)}{facts(s, d) ? '. ' : ''}{only ?? `${lumberText(q)}, ${buildTime(d)} to build.`}</p>}{!only && short > 0 && <p class="short">Just {money(short)} short!</p>}</div>;
}

export function Hand() {
  const s = useUi().game.state, deck = ui.hand!, lot = chosenLot(), { cards, locked } = cardsIn(s, deck), decks = openDecks(s), next = wanted(), box = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState<string | null>(null), rides = deck === 'services' ? s.transit?.open ?? [] : [], n = cards.length + rides.length + (locked ? 1 : 0), small = isPhone() || isShort();
  const wide = small ? (isShort() ? 96 : 112) : 142, room = Math.min(innerWidth - (small ? 20 : 140), 1180), snug = (room - wide) / Math.max(1, n - 1), over = snug < wide * (small ? 0.84 : 0.38), step = over ? wide + 8 : Math.min(wide + 8, snug), part = Math.max(0, Math.min(40, wide * 0.84 - step));
  // Cards overlap like a hand until too little of each would show. Phones swipe along a row instead, as there is no pointer to lift them with.
  const pose = (i: number) => { const k = n > 1 ? (i - (n - 1) / 2) / ((n - 1) / 2) : 0; return over ? {} : { '--a': `${(k * Math.min(9, n * 1.5)).toFixed(1)}deg`, '--y': `${(k * k * Math.min(20, n * 3)).toFixed(1)}px` }; };
  // A card that a speech bubble asked for may be off to one side.
  useEffect(() => { setPeek(null); const row = box.current, up = row?.querySelector('.raised')?.getBoundingClientRect();
    // Only the row may move. Asking the card to scroll into view would shift the whole game.
    if (row && up) { const r = row.getBoundingClientRect(); row.scrollLeft += up.left + up.width / 2 - r.left - r.width / 2; } }, [deck, ui.raised]);
  const play = (d: StructureDef) => {
    const only = buildWait(s, d.id) ?? (lot && siteWait(s, d.id, lot.c, lot.r)), short = Math.ceil(quote(s, d.id).cost - s.cash);
    if (only || short > 0) { set({ raised: d.id, hand: deck, selection: lot }); return toast(only ?? `${d.name} is ${money(short)} out of reach.`, 'bad'); }
    if (!lot) return set({ placing: d.id });
    // With no pointer to hover with, the first tap shows the details and the second one builds.
    if (isTouch() && ui.raised !== d.id) return set({ raised: d.id, hand: deck, selection: lot });
    if (send({ type: 'build', def: d.id, c: lot.c, r: lot.r }).ok) set({ selection: null, hand: null, raised: null });
  };
  const turn = (by: number) => box.current?.scrollBy({ left: by * step * 3, behavior: 'smooth' });
  return <div class="dealer" role="region" aria-label="Building cards">
    <What def={peek ?? ui.raised} lot={lot} />
    {over && !isTouch() && <><button class="flip l" aria-label="Earlier cards" onClick={() => turn(-1)}><Icon of="left" size={20} /></button><button class="flip r" aria-label="More cards" onClick={() => turn(1)}><Icon of="right" size={20} /></button></>}
    <div class={`fan ${over ? 'over' : ''}`} ref={box} key={deck} style={{ '--w': `${wide}px`, '--gap': `${(step - wide).toFixed(1)}px`, '--part': `${(over ? 0 : part).toFixed(1)}px`, '--hue': DECKS[deck].color, '--tint': DECKS[deck].tint }}>
      {cards.map((d, i) => { const q = quote(s, d.id), off = s.cash < q.cost || !!buildWait(s, d.id) || !!(lot && siteWait(s, d.id, lot.c, lot.r)), up = ui.raised === d.id;
        return <button key={d.id} class={`bcard ${up ? 'raised' : ''}`} style={{ ...pose(i), '--i': String(i) }} aria-disabled={off} aria-label={`${d.name}, ${money(q.cost)}. ${d.blurb} ${facts(s, d)}`} onClick={() => play(d)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPeek(d.id); }} onPointerLeave={() => setPeek(null)} onFocus={() => setPeek(d.id)} onBlur={() => setPeek(null)}>
          <span class="front"><span class="pic-box"><Picture def={d.id}><pre aria-hidden="true">{artFor(d.id) ?? FIELD}</pre></Picture></span><b>{d.name}</b><small>{fact(d)}</small></span><Coin poor={s.cash < q.cost}>{money(q.cost)}</Coin>{next === d.id && <i class="next">Next</i>}</button>; })}
      {rides.map((k: TransitKind, j) => <button key={k} class="bcard" style={{ ...pose(cards.length + j), '--i': String(cards.length + j) }} onClick={() => openLayer(k)}><span class="front"><span class="pic-box"><Picture def={k}><pre aria-hidden="true">{ART[k]}</pre></Picture></span><b>{RIDES[k]}</b><small>{plural(s.transit!.lines.filter((l) => l.kind === k).length, 'line')}</small></span><Coin>Map</Coin></button>)}
      {locked > 0 && <button class="bcard blue" style={{ ...pose(n - 1), '--i': String(n - 1) }} onClick={() => set({ dialog: 'plans' })}><span class="front"><Icon of="plans" size={40} /><b>{locked} more</b><small>in the blueprints</small></span></button>}
    </div>
    {decks.length > 1 && <div class={`decks n${decks.length}`} role="group" aria-label="Decks">{decks.map((id: DeckId) => <button key={id} data-at={`deck-${id}`} class={next && deckOf(next) === id && deck !== id ? 'call' : ''} aria-pressed={deck === id} style={{ '--hue': DECKS[id].color }} onClick={() => set({ ...deal(id), selection: lot })}>{DECKS[id].label}{next && deckOf(next) === id && <i class="next dot" />}</button>)}</div>}
  </div>;
}

/** Whether any block that will do is ready to build on. */
const hasSpot = (s: GameState, def: string) => s.owned.some((own, i) => { const { c, r } = cellPos(i); return own && !index(s).grid.has(i) && !siteWait(s, def, c, r); });
const wants = (s: GameState, d: StructureDef) => (d.coast ? 'by the sea' : d.beside ? `beside a ${besideWhat(s, d)}` : '');
/** The card that has been picked, until it is on a block. */
export function Placing() {
  const s = useUi().game.state, def = STRUCTURES[ui.placing!], at = ui.spot, q = quote(s, def.id), looks = at ? Math.round(appealAt(s, at.c, at.r)) : 0;
  const build = () => { if (at && send({ type: 'build', def: def.id, ...at }).ok) set({ placing: null, selection: null }); };
  return <div class="playing" role="status" style={{ '--hue': DECKS[deckOf(def.id)].color, '--tint': DECKS[deckOf(def.id)].tint }}>
    <span class="pic-box"><Picture def={def.id}><pre aria-hidden="true">{artFor(def.id) ?? FIELD}</pre></Picture><Coin>{money(q.cost)}</Coin></span>
    <div><p><b>{def.name}</b><Close label="Cancel" go={() => set({ placing: null })} /></p>
      <p class="do">{at ? `${addressOf(s, at)}${guideShows(s, 'extras') ? `, looks ${looks > 0 ? '+' : ''}${looks}` : ''}` : wants(s, def) ? (hasSpot(s, def.id) ? `Where should it go? ${tap()} an empty block ${wants(s, def)}.` : `No room ${wants(s, def)}. Time to clear another block!`) : `Where should it go? ${tap()} an empty block.`}</p>
      <p class="hint">{facts(s, def)}{facts(s, def) ? '. ' : ''}{lumberText(q)}, {buildTime(def)} to build.</p>
      {at ? <button class="main" onClick={build}>Build it! {money(q.cost)}</button> : guideShows(s, 'extras') && <LumberChoice />}</div>
  </div>;
}

/** Follows up on something people are saying: the right card, the blueprint it needs, or the place they mean. */
export function respond(key: string) {
  const a = answer(st(), key);
  if (!a) return set({ board: 'town' });
  if ('card' in a) set({ hand: deckOf(a.card), raised: a.card });
  else if ('plan' in a) set({ dialog: 'plans', plan: a.plan });
  else if ('transit' in a) { openLayer(a.transit); if (a.line) set({ layer: { ...ui.layer!, line: a.line } }); }
  else return a;
}
