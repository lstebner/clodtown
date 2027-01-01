/** The bus and subway maps: switching between them, and the panel for laying lines. */
import { RIDE, TRANSIT, cornerName, crowds, footfall, headway, joinPrice, lineOf, lineRefund, lineStatus, linesAt, loopPath, loopPrice, loopRefund, stopPrice, stopRefund, transitOpen, transitWord, type Line, type Stop, type TransitKind } from '../sim';
import { LINE_COLOURS, RIDES } from './theme';
import { isPhone, isTouch, pickCorner, send, set, tap, ui, useUi, type Layer } from './store';
import { lookAt } from './Map';
import { Close, Coin, Confirm, NameField, Section, money, plural } from './bits';
import { Icon } from './icons';

const KINDS: TransitKind[] = ['bus', 'subway'];
const st = () => ui.game.state;
const go = (patch: Partial<Layer>) => set({ layer: { ...ui.layer!, spot: null, closing: false, ...patch } });
export const openLayer = (kind: TransitKind, adding = false) => set({ layer: { kind, line: null, stop: null, adding, spot: null }, dialog: null });
const Chip = ({ l }: { l: Line }) => <i class="chip" style={{ '--c': LINE_COLOURS[l.kind][l.colour] }} aria-hidden="true">{l.kind === 'bus' ? l.colour + 1 : 'ABCD'[l.colour]}</i>;
const lineWord = (k: TransitKind) => transitWord[k].line.toLowerCase();

/** Switches the map between the town, the buses and the subway, once there are any. */
export function LayerSwitch() {
  const s = useUi().game.state, now = ui.layer?.kind ?? null;
  if (!s.transit?.open.length) return null;
  return <div class="layers glass" role="group" aria-label="What the map shows">
    <button aria-pressed={!now} onClick={() => set({ layer: null })}><Icon of="town" size={20} />Town</button>
    {KINDS.filter((k) => transitOpen(s, k)).map((k) => <button key={k} aria-pressed={now === k} onClick={() => (now === k ? set({ layer: null }) : openLayer(k))}><Icon of={k} size={20} />{RIDES[k]}</button>)}
  </div>;
}

/** On touch screens: the corner that has been tapped, and a yes or no. */
export function Laying() {
  const s = st(), { kind, line, spot } = ui.layer!, l = line ? lineOf(s, line) : undefined, here = spot && Object.values(s.transit!.stops).find((q) => q.kind === kind && q.x === spot.x && q.y === spot.y);
  const cost = !spot ? 0 : here ? (l ? joinPrice(s, here, l) : 0) : stopPrice(s, kind, line, spot);
  return <div class="playing plain" role="status"><div>
    <p><b>{l?.name ?? `New ${lineWord(kind)}`}</b><button onClick={() => go({ adding: false })}>{l ? 'Done' : 'Cancel'}</button></p>
    <p class="do">{spot ? `${cornerName(s, spot)}, ${footfall(s).get(`${spot.x},${spot.y}`) ?? 0} trips nearby` : `${tap()} a street corner. The greener, the busier.`}</p>
    {spot && <button class="pay" aria-disabled={s.cash < cost} onClick={() => pickCorner(spot.x, spot.y)}><span>{here ? 'Stop here' : `Build a ${transitWord[kind].stop}`}</span>{cost > 0 && <Coin poor={s.cash < cost}>{money(cost)}</Coin>}</button>}
  </div></div>;
}

function Fare({ kind }: { kind: TransitKind }) {
  const t = st().transit!, fare = t.fares[kind], usual = TRANSIT[kind].fare, dear = Math.max(t.dear[kind], t.dearLast[kind]), to = (n: number) => send({ type: 'setFare', kind, fare: n });
  return <Section title="Fare">
    <div class="step"><span>{fare ? 'For each ride' : 'Free to ride'}</span><button aria-label="Lower fare" disabled={fare <= 0} onClick={() => to(fare - 1)}>-</button><b>${fare}</b><button aria-label="Higher fare" disabled={fare >= RIDE.most} onClick={() => to(fare + 1)}>+</button></div>
    <p class="hint gap">{dear ? `${plural(dear, 'person', 'people')} decided it was too expensive and went on foot, annoyed.` : fare < usual ? 'A bargain. It cheers people up a little each time they ride.' : fare === usual ? `People think $${usual} is fair.` : `People are used to paying $${usual}. Some won't pay more.`}</p>
  </Section>;
}
function Overview({ kind }: { kind: TransitKind }) {
  const s = st(), t = s.transit!, lines = t.lines.filter((l) => l.kind === kind), w = transitWord[kind], cfg = TRANSIT[kind], sum = (k: 'rides' | 'in' | 'out') => lines.reduce((n, l) => n + l.last[k], 0);
  return <>
    {lines.length ? <div class="figures"><div><b>{sum('rides')}</b><small>rides yesterday</small></div><div><b>{money(sum('in'))}</b><small>fares</small></div><div><b>{money(sum('out'))}</b><small>running costs</small></div></div>
      : <p>{kind === 'bus' ? 'Pick street corners for your stops and the buses will join them up. They keep to the roads.' : 'Pick street corners for your stations. Trains run straight between them, under everything, several times faster than a bus.'} People ride when it saves them enough effort to be worth the fare.</p>}
    {lines.map((l) => { const q = lineStatus(s, l); return <button key={l.id} class="line" onClick={() => { go({ line: l.id }); const q = t.stops[l.stops[l.stops.length >> 1]]; if (q) setTimeout(() => lookAt(q), 60); }}><Chip l={l} /><span><b>{l.name}</b><small>{plural(l.stops.length, w.stop)}, {plural(l.cars, w.car, w.car === 'bus' ? 'buses' : 'trains')}</small></span><em>{q.tone === 'warn' ? 'crowded' : l.stops.length < 2 ? 'not running' : plural(Math.max(l.today.rides, l.last.rides), 'ride')}</em></button>; })}
    {lines.length < cfg.lines ? <p class="gap"><button class="main" onClick={() => go({ adding: true })}>New {lineWord(kind)}</button></p> : <p class="hint">That is as many as the town can have.</p>}
    <p class="hint">A {w.stop} costs {money(cfg.stop)}{cfg.tunnel ? `, plus ${money(cfg.tunnel)} for each block of tunnel` : ''}. Each {w.car} costs {money(cfg.run)} a day to run, and the first on every {lineWord(kind)} is included.</p>
    <Fare kind={kind} />
  </>;
}
/** Whether it goes there and back or round in a loop, with the new stretch shown on the map before it is paid for. */
function Shape({ l }: { l: Line }) {
  const s = st(), w = transitWord[l.kind], them = l.kind === 'bus' ? 'Buses' : 'Trains', cost = loopPrice(s, l), back = loopRefund(s, l), to = (loop: 1 | -1 | 0) => { if (send({ type: 'setLoop', id: l.id, loop }).ok) go({}); };
  const name = (i: number) => cornerName(s, s.transit!.stops[l.stops.at(i)!]), loop = headway(s, l, true), line = headway(s, l, false);
  if (l.stops.length < 3) return null;
  return <Section title={l.loop ? 'Runs in a loop' : 'Runs there and back'}>
    {l.loop ? <><p class="hint">{them} all go round the same way, as the arrows show.</p><div class="acts"><button onClick={() => to(l.loop === 1 ? -1 : 1)}>Reverse direction</button><button onClick={() => to(0)}>Undo the loop{back ? ` for ${money(back)} back` : ''}</button></div></>
      : ui.layer!.closing ? <><p>The dashed stretch joins {name(-1)} to {name(0)}. {them} would all go round the same way, one every {loop} min{loop === line ? ', the same as now' : ` instead of ${line}`}.</p>
        {loop >= line && <p class="status warn">That is no quicker. Loops work best when the ends are close together.</p>}
        <div class="acts"><button class="main" aria-disabled={s.cash < cost} onClick={() => to(1)}>Join them{cost ? ` for ${money(cost)}` : ''}</button><button onClick={() => go({})}>Not now</button></div></>
      : <><p class="hint">Each {w.car} goes to the last {w.stop}, then back the same way.</p><button onClick={() => { go({ closing: true, adding: false }); const p = loopPath(s, l); setTimeout(() => lookAt({ x: (p[0].x + p.at(-1)!.x) / 2, y: (p[0].y + p.at(-1)!.y) / 2 }), 60); }}>Make it a loop</button></>}
  </Section>;
}
function LineView({ l }: { l: Line }) {
  const s = st(), w = transitWord[l.kind], cfg = TRANSIT[l.kind], q = lineStatus(s, l), cars = (n: number) => send({ type: 'setCars', id: l.id, cars: n });
  return <>
    <NameField value={l.name} label="Name" save={(name) => send({ type: 'renameLine', id: l.id, name })} />
    <p class={`status ${q.tone}`}>{q.text}</p>
    {ui.layer!.adding ? <><p>{tap()} a street corner to add a {w.stop}, or another {lineWord(l.kind)}'s {w.stop} to share it. The greener the corner, the more trips start or end nearby.</p><button class="main" onClick={() => go({ adding: false })}>Done adding {w.stop}s</button></>
      : <button class="main" onClick={() => go({ adding: true })}>Add {w.stop}s</button>}
    <div class="figures gap"><div><b>{l.today.rides}</b><small>rides today</small></div><div><b>{l.last.rides}</b><small>yesterday</small></div><div><b>{money(l.last.in - l.last.out)}</b><small>made yesterday</small></div></div>
    <Section title={l.kind === 'bus' ? 'Buses' : 'Trains'}>
      <div class="step"><span>{l.stops.length > 1 ? `One every ${headway(s, l)} min` : 'On this line'}</span><button aria-label={`Fewer ${w.car}s`} disabled={l.cars <= 1} onClick={() => cars(l.cars - 1)}>-</button><b>{l.cars}</b><button aria-label={`More ${w.car}s`} disabled={l.cars >= cfg.most} onClick={() => cars(l.cars + 1)}>+</button></div>
      <p class="hint gap">Running {l.cars > 1 ? 'these' : 'this one'} costs {money(l.cars * cfg.run)} a day. Another {w.car} is {money(cfg.car)} to buy and carries {cfg.seats}. More of them means less waiting, so more people ride.</p>
    </Section>
    <Shape l={l} />
    <Section title={l.kind === 'bus' ? 'Stops' : 'Stations'}>{(l.loop === -1 ? [...l.stops].reverse() : l.stops).map((id) => { const p = s.transit!.stops[id]; return <button key={id} class="line" onClick={() => { go({ stop: id }); lookAt(p); }}><span><b>{cornerName(s, p)}</b></span><em>{plural(Math.max(p.today, p.last), 'rider')}</em></button>; })}
      {!l.stops.length && <p class="hint">None yet.</p>}</Section>
    <p><Confirm label={`Close this ${lineWord(l.kind)} for ${money(lineRefund(s, l))} back`} ask={`Demolish it and its ${w.stop}s?`} go={() => { send({ type: 'closeLine', id: l.id }); go({ line: null, adding: false }); }} /></p>
  </>;
}
function StopView({ q }: { q: Stop }) {
  const s = st(), w = transitWord[q.kind], at = linesAt(s, q.id), others = s.transit!.lines.filter((l) => l.kind === q.kind && !at.includes(l) && l.stops.length), waiting = crowds(s).waiting.get(q.id) ?? 0;
  return <>
    <p class="status good">{waiting ? `${plural(waiting, 'person', 'people')} waiting` : 'Nobody waiting'}</p>
    <div class="figures"><div><b>{q.today}</b><small>got on today</small></div><div><b>{q.last}</b><small>yesterday</small></div></div>
    <Section title={q.kind === 'bus' ? 'Routes' : 'Lines'}>
      {at.map((l) => <div class="row" key={l.id}><span class="who-line"><Chip l={l} /> <button class="link" onClick={() => go({ line: l.id, stop: null })}>{l.name}</button></span>{at.length > 1 && <button onClick={() => send({ type: 'leaveLine', stop: q.id, line: l.id })}>Stop calling here</button>}</div>)}
      {others.map((l) => { const cost = joinPrice(s, q, l); return <div class="row" key={l.id}><span class="who-line"><Chip l={l} /> {l.name}</span><button aria-disabled={s.cash < cost} onClick={() => send({ type: 'joinLine', stop: q.id, line: l.id })}>Call here too{cost ? ` for ${money(cost)}` : ''}</button></div>; })}
      <p class="hint gap">{at.length > 1 ? 'People can change here. They pay a fare for each ride.' : others.length ? `Two that share a ${w.stop} let people change between them.` : null}</p>
    </Section>
    <p><Confirm label={`Demolish for ${money(stopRefund(s, q))} back`} ask="Demolish it for good?" go={() => { send({ type: 'demolishStop', id: q.id }); go({ stop: null }); }} /></p>
  </>;
}

export function TransitPanel() {
  const s = useUi().game.state, y = ui.layer!, q = y.stop ? s.transit?.stops[y.stop] : undefined, l = y.line ? lineOf(s, y.line) : undefined, inner = q || l || y.adding, w = transitWord[y.kind], chip = l ?? (q && linesAt(s, q.id)[0]);
  const back = () => (inner ? go(q ? { stop: null } : { line: null, adding: false }) : set({ layer: null }));
  return <div class={`card-slip side ${isPhone() ? 'docked' : ''}`} role="region" aria-label={RIDES[y.kind]} key={`${y.kind}${y.line}${y.stop}`}>
    <header style={{ '--c': chip ? LINE_COLOURS[chip.kind][chip.colour] : 'var(--ink)' }} class="livery">{inner && <button class="x" aria-label="Back" onClick={back}><Icon of="left" size={16} /></button>}<b>{q ? cornerName(s, q) : l ? l.name : y.adding ? `New ${lineWord(y.kind)}` : RIDES[y.kind]}</b><Close go={() => set({ layer: null })} /></header>
    <div class="slip-body">{q ? <StopView q={q} /> : l ? <LineView l={l} /> : y.adding ? <><p>{tap()} a street corner for the first {w.stop}, then another. Add the rest in any order: each one joins where it fits best. The greener the corner, the more trips start or end nearby.</p><p class="hint">{isTouch() ? 'Each tap shows the price before you build.' : 'Point at a corner to see its price. Press Esc when you are done.'} Keep {w.stop}s at least {TRANSIT[y.kind].gap} blocks apart.</p></>
      : <Overview kind={y.kind} />}</div>
  </div>;
}
