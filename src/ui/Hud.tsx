/** What floats over the town: the sign, what people are saying, money, time and the buttons for everything else. */
import { useEffect, useRef } from 'preact/hooks';
import { islandOf, districtLand, type District, SPEEDS, STRUCTURES, calendar, clockText, districtAt, districtCost, districtState, guideNow, guideShows, guideSteps, index, isBehind, levelProgress, minuteOf, owed, rainbowNow, sunOf, type GameState, type GuidePart } from '../sim';
import { WEATHER, nightness } from './theme';
import { DECKS, answer, deckOf, leadsTo, saying } from './decks';
import { isCalm, isPhone, isShort, send, set, ui, useUi, type Board } from './store';
import { fitTown, lookAt, mapCentre, onScreen, zoomTown } from './Map';
import { paper } from './Paper';
import { pin } from './pins';
import { Icon, type IconName } from './icons';
import { money, openThing, st } from './bits';
import { toChoose } from './Plans';
import { respond } from './Hand';
import { openChart, seesIslands } from './World';

export const residents = (s: GameState) => index(s).people.filter((p) => p.kind === 'resident').length;
/** Going where a tip leads is as good as reading it. */
const follow = (at: string, open: Partial<typeof ui>) => { const s = st(), q = guideNow(s); if (q?.kind === 'tip' && leadsTo(s, null)?.at === at) send({ type: 'heardGuide', id: q.id }); set(open); };
const openBoard = (board: Board) => (ui.board === board ? set({ board: null }) : follow(board, { board }));

/** The town's sign, hanging from the corner of the screen. It leads to the noticeboard. */
export function Sign() {
  const s = useUi().game.state, lv = levelProgress(s);
  return <button class="sign" onClick={() => openBoard('town')} aria-expanded={ui.board === 'town'} title="Town noticeboard"><span class="plank" data-at="town"><b>{s.town}</b><span><span>Pop. {residents(s).toLocaleString('en-US')}</span><span><Icon of="star" size={13} /> {Math.round(s.rating)}</span><span>Level {lv.level}</span></span><span class="bar" role="img" aria-label={`${lv.need - lv.now} XP to level ${lv.level + 1}`}><i style={{ width: `${(lv.now / lv.need) * 100}%` }} /></span></span></button>;
}

/** A pack of cards waiting to be opened, or somebody's plans waiting to be looked at. It hangs from the town sign, and isn't there the rest of the time. */
export function PackBag() {
  const s = useUi().game.state, n = s.offers.length;
  if (!n && s.ideas?.pitch) return <button class="bag idea" onClick={() => set({ dialog: 'pitch' })} title={`${s.ideas.pitch.byName} has an idea for a new place`}><b><Icon of="idea" size={36} /></b><span>Got a minute?</span></button>;
  return n && guideShows(s, 'cards') ? <button class="bag" data-at="cards" onClick={() => follow('cards', { dialog: 'cards' })} title="Open your cards"><b>{n > 1 ? n : '!'}</b><span>{s.offers[0].open ? 'Pick a card' : n > 1 ? 'packs to open' : 'Open me'}</span></button> : null;
}

/** With nothing to do but wait for the builders, the guide teaches speeding up time, and the button to press for it lights up. */
const waiting = () => guideNow(st())?.state === 'wait' && !ui.hand && !ui.board && !ui.dialog;
/** The speed to suggest: play if the town is paused, fast if it is not fast already. */
const nudge = () => (!waiting() || ui.speed >= SPEEDS[1] ? null : ui.speed ? SPEEDS[1] : SPEEDS[0]);
/** The round button the guide is talking about. */
const pointsAt = () => leadsTo(st(), null)?.at;
/** What to do next in a new town, at the top of the screen, or at the foot of a phone. It folds down to a tab. */
export function Guide() {
  const s = useUi().game.state, now = guideNow(s), steps = guideSteps(s);
  // A tip is worth unfolding for. In between, it stays a tab once the player has read what there is to get on with.
  useEffect(() => { if (now && now.kind !== 'step') set({ guideSmall: now.kind === 'rest' && !!s.guide?.told?.includes('grow') }); }, [now?.id]);
  if (!now) return null;
  const def = now.state === 'todo' ? now.def : undefined, step = now.kind === 'step', at = steps.findIndex((k) => k.id === now.id), heard = () => send({ type: 'heardGuide', id: now.id });
  const count = step && <i>{at + 1} of {steps.length}</i>, lead = leadsTo(s, null), wait = now.state === 'wait';
  if (ui.guideSmall && now.kind !== 'tip') return <button class="guide small" aria-label={`${now.title}${step ? `, ${at + 1} of ${steps.length}` : ''}. Open the guide`} onClick={() => set({ guideSmall: false })}><b>{now.title}</b>{count}<Icon of="plus" size={14} /></button>;
  return <div class="guide" role="status">
    <p><b>{now.title}</b>{now.kind !== 'tip' && <>{count}<button class="fold" aria-label="Fold the guide away" title="Fold away" onClick={() => set({ guideSmall: true })}><Icon of="minus" size={16} /></button></>}</p>
    {step && <ol aria-hidden="true">{steps.map((q, i) => <li key={q.id} class={`${q.state} ${i === at ? 'now' : ''}`} />)}</ol>}
    <p>{now.short ? `${STRUCTURES[def!].name} needs $${now.short} more. ${now.loan ? 'The bank can lend it.' : 'The county will help tomorrow.'}` : wait ? `${now.note!.replace(/\.$/, '')}.${nudge() === SPEEDS[1] ? " Can't wait? Speed up time!" : nudge() ? ' Press play to get going!' : ''}` : now.text}</p>
    {!wait && <div class="acts">{lead && <button class="main" onClick={() => set({ lamp: now.id })}>Show me where</button>}
      {step ? <button class="quiet" onClick={() => send({ type: 'endGuide' })}>Skip the guide</button>
        : <button class={lead ? 'quiet' : 'main'} onClick={() => { heard(); if (now.kind === 'rest') set({ guideSmall: true }); }}>Got it</button>}</div>}
  </div>;
}

/** Sky, sun or moon, and weather, in a round window. */
function Dial() {
  const s = st(), day = sunOf(s.time), m = minuteOf(s.time), up = m >= day.rise && m < day.set, f = up ? (m - day.rise) / (day.set - day.rise) : ((m - day.set + 1440) % 1440) / (1440 - day.set + day.rise), n = nightness(s.time), w = s.weather, bow = rainbowNow(s);
  return <svg class="dial" aria-hidden="true" viewBox="0 0 60 60"><circle cx="30" cy="30" r="30" fill={`color-mix(in srgb, ${w === 'clear' || w === 'snow' ? '#58b4dc' : w === 'fog' ? '#b9c6cd' : '#8fa6b5'}, #26356b ${Math.round(n * 100)}%)`} />
    <circle cx={(8 + f * 44).toFixed(1)} cy={(36 - Math.sin(f * Math.PI) * 22).toFixed(1)} r="9" fill={up ? '#ffc629' : '#fff3c4'} />
    {bow && ['#d9534a', '#f6cf4f', '#4a86cf'].map((c, i) => <circle key={c} cx="30" cy="50" r={25 - i * 3.5} fill="none" stroke={c} stroke-width="3.500" />)}
    {w === 'fog' && <path d="M10 25h28M18 33h34M8 41h30" stroke="#fffdf5" stroke-width="5" stroke-linecap="round" />}
    {w !== 'clear' && w !== 'fog' && <path d="M14 34a8 8 0 0 1 3-15 11 11 0 0 1 21-1 8 8 0 0 1 4 16z" fill={w === 'storm' ? '#5d6878' : '#fffdf5'} />}
    {(w === 'rain' || w === 'storm') && <path d="M20 37l-3 7M29 37l-3 7M38 37l-3 7" stroke="#cfe8ff" stroke-width="3" stroke-linecap="round" />}{w === 'storm' && <path d="M31 30l-6 9h5l-2 8 8-11h-5l3-6z" fill="#ffd24a" />}{w === 'snow' && <path d="M19 41h.1M28 45h.1M37 41h.1M33 38h.1" stroke="#fff" stroke-width="5" stroke-linecap="round" />}
    <ellipse cx="30" cy="60" rx="34" ry="14" fill={`color-mix(in srgb, ${calendar(s.time).season === 'winter' ? '#e8f1f3' : '#62a846'}, #16264a ${Math.round(n * 45)}%)`} /></svg>;
}
/** Money and the time. */
export function Puck() {
  const s = useUi().game.state, c = calendar(s.time);
  return <div class="puck glass" title={`${WEATHER[s.weather]}${rainbowNow(s) ? ', with a rainbow' : ''}. Sunrise ${clockText(sunOf(s.time).rise)}, sunset ${clockText(sunOf(s.time).set)}. ${c.season}, year ${c.year}.`}><Dial /><span><b class={s.cash < 0 ? 'neg' : ''}>{money(s.cash)}</b><small>{String(c.hour).padStart(2, '0')}:{String(c.minute - (c.minute % 5)).padStart(2, '0')}, {c.day} {isPhone() || isShort() ? c.month.slice(0, 3) : c.month}</small>{owed(s) > 0 && <small class="owes">owes {money(owed(s))}</small>}</span></div>;
}

/** When each button turned up, so that it makes an entrance then and at no other time. */
const hidden = new Set<string>(), arrived = new Map<string, number>();
function shown(part: GuidePart) {
  if (!guideShows(st(), part)) { hidden.add(part); return false; }
  if (hidden.delete(part)) arrived.set(part, performance.now());
  return true;
}
const Knob = ({ icon, label, on, badge, go, right }: { icon: IconName; label: string; on?: boolean; badge?: number | string; go: () => void; /** Beyond the hammer, on a phone. */ right?: boolean }) => <button data-at={icon} class={`knob ${right ? 'right' : ''} ${pointsAt() === icon ? 'call' : ''} ${performance.now() - (arrived.get(icon) ?? -9999) < 900 ? 'new' : ''}`} aria-pressed={on} title={label} aria-label={badge === '!' ? `${label}, needs attention` : badge ? `${label}, ${badge} waiting` : label} onClick={go}><Icon of={icon} size={26} /><span>{label}</span>{badge ? <i class="badge">{badge}</i> : null}</button>;
/** Everything that isn't on the map itself. */
export function Knobs() {
  const s = useUi().game.state;
  return <div class="knobs" role="group" aria-label="Town">
    {shown('people') && <Knob icon="people" label="People" on={ui.board === 'people'} go={() => openBoard('people')} />}
    {shown('trade') && <Knob icon="trade" label="Trade" on={ui.board === 'trade'} badge={s.orders.filter((o) => !o.accepted).length} go={() => openBoard('trade')} />}
    {shown('plans') && <Knob right icon="plans" label="Plans" badge={toChoose()} go={() => follow('plans', { dialog: 'plans' })} />}
    {shown('bank') && <Knob right icon="bank" label="Bank" on={ui.board === 'bank'} badge={isBehind(s) ? '!' : 0} go={() => openBoard('bank')} />}
    {!isPhone() && <Knob icon="menu" label="Menu" go={() => set({ dialog: 'menu' })} />}
  </div>;
}

const PLAY: [number, string, string][] = [[0, 'Pause', 'M5 2h5v16H5zM15 2h5v16h-5z'], [SPEEDS[0], 'Normal speed', 'M8 2l12 8-12 8z'], [SPEEDS[1], 'Fast', 'M2 2l11 8-11 8zM13 2l11 8-11 8z'], [SPEEDS[2], 'Very fast', 'M0 3l8 7-8 7zM9 3l8 7-8 7zM18 3l8 7-8 7z']];
const Play = ({ d }: { d: string }) => <svg aria-hidden="true" width="24" height="18" viewBox="0 0 26 20"><path d={d} fill="currentColor" /></svg>;
/** Four buttons, or on a phone one that steps through them. */
export function Speeds() {
  useUi();
  const at = Math.max(0, PLAY.findIndex(([v]) => v === ui.speed)), lit = nudge();
  if (isPhone()) return <button class={`speed1 glass ${lit === null ? '' : 'call'}`} aria-label={`Speed: ${PLAY[at][1]}. Tap to change.`} onClick={() => set({ speed: PLAY[(at + 1) % 4][0] })}><Play d={PLAY[at][2]} /></button>;
  return <div class="speeds glass" role="group" aria-label="Game speed">{PLAY.map(([v, label, d]) => <button key={v} class={lit === v ? 'call' : ''} aria-pressed={ui.speed === v} aria-label={label} title={label} onClick={() => set({ speed: v })}><Play d={d} /></button>)}</div>;
}

/** Zooming, and a signpost to the other districts. */
export function Compass() {
  const s = useUi().game.state, mid = mapCentre(), here = districtAt(s, Math.floor(mid.x), Math.floor(mid.y))?.id, far = guideShows(s, 'land') && islandOf(s).districts.length > 1 && (s.districts.length > 1 || s.cash >= districtCost(s));
  const go = (d: District) => { if (districtState(s, d.id) !== 'open') set({ selection: { kind: 'district', id: d.id } }); set({ places: false }); lookAt(districtLand(s, d), true); };
  return <div class="compass">
    {ui.places && <div class="signpost" role="group" aria-label="Districts">{islandOf(s).districts.map((d) => { const state = districtState(s, d.id);
      return <button key={d.id} class={state} aria-current={here === d.id ? 'true' : undefined} onClick={() => go(d)}>{d.name}{state === 'sale' && <small>{money(districtCost(s))}</small>}{state === 'later' && <small>Not yet</small>}</button>; })}</div>}
    <div class="zoom glass" role="group" aria-label="Map">
      <button aria-label="Zoom in" title="Zoom in" onClick={() => zoomTown(1.3)}><Icon of="plus" size={18} /></button>
      <button aria-label="Whole town" title="Whole town" onClick={fitTown}><Icon of="fit" size={18} /></button>
      <button aria-label="Zoom out" title="Zoom out" onClick={() => zoomTown(1 / 1.3)}><Icon of="minus" size={18} /></button>
      {far && <button aria-label="Districts" title="Districts" aria-expanded={ui.places} onClick={() => set({ places: !ui.places })}><Icon of="map" size={20} /></button>}
      {seesIslands(s) && <button aria-label="Islands" title="Islands" onClick={openChart}><Icon of="boat" size={21} /></button>}
    </div>
  </div>;
}

/** Who is saying what, kept until they go indoors or have said it for long enough. */
const talking = new Map<string, { who: number; since: number }>(), said = new Map<string, number>();
const TALK = 14000, REST = 30000;
function chatter(most: number) {
  const s = st(), now = performance.now(), sky = ui.look === 'paper' ? paper.blimpAt() : null, free = index(s).people.filter((p) => p.at === null && p.trip && p.doing !== 'drive' && !p.ride);
  const clear = (id: number) => { const p = s.people[id], at = p?.at === null && p.doing !== 'drive' && !p.ride ? onScreen(p.pos) : null; return !!at && at.x > (isPhone() ? 36 : 150) && at.x < innerWidth - (isPhone() ? 64 : ui.portholes ? 260 : 90) && at.y > (isPhone() ? (ui.portholes ? 330 : 180) : at.x < 290 ? 330 : 110) && at.y < innerHeight - 170 && !(sky !== null && Math.abs(at.y - 40 - sky) < 75); };
  for (const [key, q] of talking) if (now - q.since > TALK || !clear(q.who) || !saying(s, key)) { talking.delete(key); said.set(key, now); }
  if (talking.size < most) for (const [key, b] of Object.entries(s.buzz).sort((a, b) => (b[1].mood === 'good' ? -99 : b[1].n) - (a[1].mood === 'good' ? -99 : a[1].n))) {
    if (talking.size >= most) break;
    if (b.n < 2 || talking.has(key) || now - (said.get(key) ?? -REST) < REST || !saying(s, key)) continue;
    const taken = [...talking.values()].map((q) => q.who), near = (id: number) => { const a = onScreen(s.people[id].pos); return taken.some((t) => { const b = s.people[t] && onScreen(s.people[t].pos); return a && b && Math.abs(a.x - b.x) < 310 && Math.abs(a.y - b.y) < 90; }); };
    const who = free.find((p) => !near(p.id) && clear(p.id));
    if (who) talking.set(key, { who: who.id, since: now });
  }
  return [...talking];
}
/** Over their head, or as near as it can be without going off the side. */
const putBubble = (el: HTMLElement, at: { x: number; y: number }) => {
  el.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
  el.style.setProperty('--shift', `${Math.max(0, at.x - 14 + (el.firstElementChild as HTMLElement).offsetWidth - innerWidth + (!isPhone() && ui.portholes ? 190 : 0)).toFixed(0)}px`);
};
export function Bubbles() {
  const s = useUi().game.state;
  if (!isCalm()) return null;
  const pitch = s.ideas?.pitch, by = pitch && s.people[pitch.by], out = by?.at === null && by.doing !== 'drive' && !by.ride;
  return <div class="bubbles">{pitch && out && <div key="pitch" class="bubble" ref={pin(() => { const p = ui.game.state.people[pitch.by]; return p?.at === null ? onScreen(p.pos, undefined, p.id) : null; }, putBubble)}><button onClick={() => set({ dialog: 'pitch' })}>I've got an idea!<i style={{ '--hue': '#c97a1e' }}><Icon of="idea" size={15} /></i></button></div>}{guideShows(s, 'extras') && chatter(isPhone() ? 1 : 2).map(([key, q]) => { const a = answer(s, key), go = () => { const place = respond(key); if (place) openThing('structure', place.place, { act: place.act }); };
    return <div key={key} class="bubble" ref={pin(() => { const p = ui.game.state.people[q.who]; return p?.at === null ? onScreen(p.pos, undefined, q.who) : null; }, putBubble)}><button onClick={go} title={a && 'card' in a ? `See the card for ${STRUCTURES[a.card].name}` : undefined}>{saying(s, key)}{a && 'card' in a && <i style={{ '--hue': DECKS[deckOf(a.card)].color }}><Icon of="hammer" size={13} /></i>}</button></div>; })}</div>;
}

/** The latest news, for a few seconds after it breaks. */
export function Ticker() {
  const s = useUi().game.state, l = s.log.find((e) => !e.quiet), first = useRef(l?.t);
  useEffect(() => { first.current = -1; }, []);
  return l && first.current !== l.t ? <button class="ticker glass" key={`${l.t}${l.text}`} onClick={() => openBoard('town')}>{l.text}</button> : null;
}
