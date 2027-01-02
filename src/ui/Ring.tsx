/** The ring of things to do around a building, and the card beside it with whichever one is chosen. */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import {
  CAMPAIGNS, COMBOS, CROPS, DAY, GOODS, LEVEL_PRICE, LEVEL_RENT, LEVEL_SIZE, MAX_LEVEL, PAINTS,
  addressOf, appealAt, auraOf, bedsAt, bedsOf, bookedAt, campOptions, campaignCost, clockText, comboOf, defOf, index, isBuilt, isCamp, isDepot, isTop, isUsable, cropsFor, digsFor, huntOf, shipSize, lineWait, maxJobs, nextFair, priceAt, refundOf, rentOf, repairCost, ridersOf, roomRate, roomsOf, salvage, specialtyOf, statusOf, timesOf, topLevel, upgradeNews, upgradeQuote, upgradeTime,
  type Good, type LineKind, type Structure,
} from '../sim';
import { PAINT, paintable, shirt } from './theme';
import { GoodPic } from './goods';
import { isPhone, isShort, send, set, tap, ui, useUi, type Act } from './store';
import { onScreen } from './Map';
import { Specials } from './Inventions';
import { pin } from './pins';
import { Icon, Pawn, type IconName } from './icons';
import { Bar, Close, Confirm, LumberChoice, NameField, Pay, Row, Section, SiteButtons, Token, cap, lumberText, money, plural, signed, st, timeText } from './bits';

const net = (l: Structure['today']) => l.in - l.out + l.goods;
const canGrow = (x: Structure) => isBuilt(x) && !x.ruined && !x.upgrading && x.level < topLevel(x);
const isPriced = (x: Structure) => { const d = defOf(x); return (!!d.beds && !isCamp(x)) || (!!d.venue && !d.venue.free) || !!d.rooms; };
/** What can be done with a building now, going clockwise from the top. */
function actsOf(x: Structure): [Act, string, IconName][] {
  const d = defOf(x), open = isBuilt(x), out: [Act, string, IconName][] = [['look', open ? 'Inside' : 'Progress', 'look']];
  if (open && d.jobs) out.push(['staff', 'Staff', 'staff']);
  if (open && x.farm) out.push(['crop', 'Crop', 'crop']);
  if (open && digsFor(st(), d).length > 1) out.push(['dig', 'Dig for', 'dig']);
  if (open && d.campaigns) out.push(['ads', 'Adverts', 'ads']);
  if (open && isPriced(x)) out.push(['price', d.beds ? 'Rent' : 'Price', 'price']);
  if (canGrow(x) || (isCamp(x) && !x.upgrading)) out.push(['grow', isCamp(x) ? 'Homes' : 'Upgrade', 'grow']);
  if (open && paintable(x).length) out.push(['paint', 'Paint', 'paint']);
  out.push(['name', 'Name', 'name'], ['remove', isCamp(x) ? 'Move on' : 'Demolish', 'remove']);
  return out;
}

function Staff({ x }: { x: Structure }) {
  const staff = index(st()).staff.get(x.id) ?? [], most = maxJobs(x), free = Math.max(0, x.slots - staff.length);
  return <>
    <div class={`pawns ${most > 7 ? 'many' : ''}`} role="group" aria-label={`${x.slots} of ${most} positions open`}>{Array.from({ length: most }, (_, i) => { const p = staff[i], open = i < x.slots;
      return <button key={i} class={open ? '' : 'shut'} title={p?.name ?? (open ? 'Help wanted' : 'Closed')} aria-label={`${p ? p.name : open ? 'Open position' : 'Closed position'}. ${open ? 'Close a position' : 'Open a position'}`} onClick={() => send({ type: 'setSlots', id: x.id, slots: x.slots + (open ? -1 : 1) })}>
        <Pawn size={most > 7 ? 24 : 32} fill={p ? shirt(p) : open ? '#fff6df' : '#e4d6b4'} line={p ? '#fff' : open ? '#22304f' : '#a8955f'} dash={!p && open} /></button>; })}</div>
    <p><b>{staff.length ? `${staff.length} on the team` : 'Nobody works here yet'}{free ? `, room for ${free} more` : ''}.</b> {money(defOf(x).wage)} a shift each. {tap()} a figure to add or cut a job.</p>
    {staff.length > 0 && <div class="tokens">{staff.map((p) => <Token key={p.id} p={p} small />)}</div>}
  </>;
}
function Price({ x }: { x: Structure }) {
  const s = st(), d = defOf(x);
  return <>
    <div class="coins" role="group" aria-label={d.beds ? 'Rent' : 'Price'}>{([[0.8, 'Low'], [1, 'Normal'], [1.2, 'High']] as const).map(([v, l]) => <button key={v} aria-pressed={x.price === v} onClick={() => send({ type: 'setPrice', id: x.id, price: v })}>{l}</button>)}</div>
    <p><b>{d.beds ? `${money(rentOf(x))} a night for each resident.` : d.rooms ? `${money(roomRate(s, x))} a night.` : `${money(priceAt(s, x))} a visit.`}</b></p>
  </>;
}
function Crop({ x }: { x: Structure }) {
  const s = st(), farm = x.farm!, mine = cropsFor(s, defOf(x));
  return <>
    <div class={`crops ${mine.length > 6 ? 'many' : ''}`} role="group" aria-label="Crop">{mine.map((g) => <button key={g} aria-pressed={farm.crop === g} onClick={() => { if (farm.crop !== g) send({ type: 'setCrop', id: x.id, crop: g }); }}><GoodPic of={g} size={24} />{cap(GOODS[g].name)}</button>)}</div>
    <p><b>{CROPS[farm.crop]!.note}.</b> {plural(farm.harvests, 'harvest')} so far.</p>
    <p class="hint">Switching clears the field and the barn!</p>
  </>;
}
function Dig({ x }: { x: Structure }) {
  const now = huntOf(x)!.good;
  return <>
    <div class="crops" role="group" aria-label="Dig for">{digsFor(st(), defOf(x)).map(({ good: g }) => <button key={g} aria-pressed={now === g} onClick={() => { if (now !== g) send({ type: 'setDig', id: x.id, good: g }); }}><GoodPic of={g} size={24} />{cap(GOODS[g].name)}</button>)}</div>
    <p class="hint">Switching clears out the shed!</p>
  </>;
}
function Adverts({ x }: { x: Structure }) {
  const s = st();
  return <>{[null, ...CAMPAIGNS].map((c) => { const on = (x.campaign ?? null) === (c?.id ?? null), small = !!c && c.level > x.level;
    return <button key={c?.id ?? 'none'} class="poster" aria-pressed={on} aria-disabled={small} onClick={() => send({ type: 'setCampaign', id: x.id, campaign: c?.id ?? null })}>
      <b>{c?.name ?? 'Nothing for now'}</b>{c && <span>{money(campaignCost(s, c))} a day, +{Math.round((c.draw - 1) * 100)}% visitors. {small ? `Needs a level ${c.level} agency.` : c.text}</span>}</button>; })}</>;
}
function Grow({ x }: { x: Structure }) {
  const s = st(), d = defOf(x);
  if (isCamp(x)) return <><p>Build them homes elsewhere, or right here. The campers will pitch in!</p>
    <LumberChoice />
    {campOptions(s).map((o) => { const q = upgradeQuote(s, x, o.id); return <div class="deal" key={o.id}><Pay cost={q.cost} go={() => send({ type: 'upgrade', id: x.id, to: o.id })}>{o.name}</Pay><p class="hint">{o.beds} beds. {lumberText(q)}, {timeText(upgradeTime(x, o.id))} to build.</p></div>; })}</>;
  const up = upgradeQuote(s, x), special = specialtyOf(d), last = index(s).structures.filter((q) => isDepot(q) && isUsable(q)).length < 2;
  return <>
    <h3>What level {x.level + 1} adds</h3>
    <ul class="gains">
      <li>{d.beds ? `${bedsAt(x, x.level + 1)} beds instead of ${bedsOf(x)}` : d.crops ? 'Bigger harvests and a bigger barn' : d.port ? `A ship that carries ${shipSize({ ...x, level: x.level + 1 })} goods instead of ${shipSize(x)}` : d.boats ? 'Another boat, and bigger catches' : d.digs ? 'Bigger loads, and more room to keep them' : d.recipe ? 'Faster work and more storage' : d.rooms ? `${roomsOf({ ...x, level: x.level + 1 })} rooms instead of ${roomsOf(x)}` : d.campaigns ? 'Bigger campaigns' : d.line ? `More people on every ${LINES[d.line.by].one}` : d.venue ? 'Room for more guests' : d.power ? `${x.level === 1 ? 'Half' : 'A third'} as much power again` : d.water ? `Clean water for ${Math.round(d.water * LEVEL_SIZE[x.level])} residents` : d.landmark ? `${Math.round((d.landmark[x.level] - 1) * 100)}% more visitors, instead of ${Math.round((d.landmark[x.level - 1] - 1) * 100)}%` : d.auraUp ? `Looks +${auraOf({ ...x, level: x.level + 1 })} instead of +${auraOf(x)}` : 'More capacity'}</li>
      {d.beds ? x.level < MAX_LEVEL && <li>{Math.round(LEVEL_RENT * 100)}% more rent</li> : d.venue && !d.venue.free ? <li>Prices up {Math.round(LEVEL_PRICE * 100)}%</li> : d.venue ? <li>Happier guests</li> : d.rooms ? <li>Rooms cost {Math.round(LEVEL_PRICE * 100)}% more a night</li> : null}
      {x.level + 1 === MAX_LEVEL ? <li><b>{special.name}.</b> {special.text}</li> : x.level < MAX_LEVEL && <li>Level {MAX_LEVEL} then adds <b>{special.name.toLowerCase()}</b></li>}
    </ul>
    <LumberChoice />
    <Pay cost={up.cost} go={() => { if (send({ type: 'upgrade', id: x.id }).ok) set({ act: 'look' }); }}>Upgrade</Pay>
    <p class="hint">{lumberText(up)}. Takes {timeText(upgradeTime(x))}. {d.beds ? '' : `Closed while they work.${isDepot(x) && last ? ' This is your only open warehouse, so deliveries will stop!' : ''}`}</p>
  </>;
}
/** Swatches for the walls and the roof. Painting is free, so it happens at a touch. */
function Paints({ x }: { x: Structure }) {
  const same = index(st()).structures.filter((q) => q.def === x.def && q !== x && (q.paint?.wall !== x.paint?.wall || q.paint?.trim !== x.paint?.trim)).length;
  return <>
    {paintable(x).map((part) => { const label = part === 'wall' ? 'Walls' : 'Roof and trim', now = x.paint?.[part];
      return <div class="paints" key={part} role="group" aria-label={label}><span>{label}</span>
        <button class="swatch none" aria-pressed={!now} aria-label="As it came" title="As it came" onClick={() => send({ type: 'paint', id: x.id, part, colour: null })} />
        {PAINTS.map((c) => <button key={c} class="swatch" style={{ '--c': PAINT[c] }} aria-pressed={now === c} aria-label={cap(c)} title={cap(c)} onClick={() => send({ type: 'paint', id: x.id, part, colour: c })} />)}
      </div>; })}
    {same > 0 ? <button onClick={() => send({ type: 'paintAll', id: x.id })}>{same === 1 ? `Paint the other ${defOf(x).name} to match` : `Paint the other ${same} of this type to match`}</button> : <p class="hint">Paint's on the house. Go wild!</p>}
  </>;
}
const LINES: Record<LineKind, { one: string; many: string }> = { train: { one: 'train', many: 'Trains' }, plane: { one: 'flight', many: 'Flights' }, ship: { one: 'ship', many: 'Ships' } };
/** What becomes of anything stored in a place about to be demolished. */
function goodsNews(x: Structure) {
  const { moved, lost } = salvage(st(), x);
  return `${moved ? `${plural(moved, 'good')} will move to your warehouses. ` : ''}${lost ? `${plural(lost, 'good')} won't fit anywhere and will be lost. ` : ''}`;
}
function Remove({ x }: { x: Structure }) {
  const camp = isCamp(x);
  return <>
    <p>{camp ? 'The campers will pack up and hit the road.' : `You get ${money(refundOf(st(), x))} back.`}</p>
    <Confirm label={camp ? 'Ask them to move on' : `Demolish ${x.name}`} ask={camp ? 'Send the campers away?' : `${goodsNews(x)}Knock it down for good?`} go={() => { send({ type: 'demolish', id: x.id }); set({ selection: null }); }} />
  </>;
}
function Look({ x }: { x: Structure }) {
  const s = st(), d = defOf(x), status = statusOf(s, x), homes = index(s).homes.get(x.id) ?? [], special = specialtyOf(d);
  const looks = Math.round(appealAt(s, x.c, x.r)), combo = COMBOS.find((c) => c.id === comboOf(s, x)), chips = (k: typeof x.stock) => Object.entries(k).filter(([, n]) => n >= 1) as [Good, number][], stock = chips(x.stock), crated = chips(x.crates ?? {});
  const [left, total] = isBuilt(x) ? [x.workLeft ?? 0, x.upgrading ? x.workTotal ?? 0 : 0] : [x.buildLeft, x.buildTotal], fair = d.fair ? nextFair(s.time) : null;
  return <>
    <p class={`status ${status.tone}`}>{x.upgrading ? upgradeNews(s, x) : status.long}</p>
    {total > 0 && <Bar v={total - left} max={total} />}
    {(!isBuilt(x) || x.upgrading) && <div class="acts"><SiteButtons x={x} /></div>}
    {x.ruined && <><Pay cost={repairCost(x)} go={() => send({ type: 'repair', id: x.id })}>Repair</Pay><p class="hint">Takes {timeText(DAY)}.</p></>}
    {isBuilt(x) && !isCamp(x) && <div class="figures">
      {d.venue && <div><b>{x.today.visits}</b><small>visits today</small></div>}
      {d.rooms && <div><b>{bookedAt(s, x)} of {roomsOf(x)}</b><small>rooms taken</small></div>}
      {d.line && <div><b>{x.today.visits}</b><small>arrivals today</small></div>}
      {d.beds && <div><b>{homes.length} of {bedsOf(x)}</b><small>beds taken</small></div>}
      <div><b>{signed(net(x.last))}</b><small>yesterday</small></div>
    </div>}
    {d.venue && <Specials x={x} />}
    {homes.length > 0 && <div class="tokens">{homes.map((p) => <Token key={p.id} p={p} small />)}</div>}
    {stock.length > 0 && <div class="goods" aria-label="In stock">{stock.map(([g, n]) => <span key={g}><GoodPic of={g} size={22} />{Math.floor(n)} {GOODS[g].name}</span>)}</div>}
    {crated.length > 0 && <div class="goods"><b>On the quay</b>{crated.map(([g, n]) => <span key={g}><GoodPic of={g} size={22} />{n} {GOODS[g].name}</span>)}</div>}
    {fair && <p><b>{fair.days ? `Next: ${fair.fair.name}.` : `${fair.fair.name}.`}</b> {fair.fair.text}</p>}
    {isBuilt(x) && d.line && <Section title={LINES[d.line.by].many}>
      {timesOf(x).map((t) => <Row key={t} label={clockText(t)}>{lineWait(s, x) ? 'Not running' : `about ${plural(ridersOf(s, x), 'visitor')}`}</Row>)}
    </Section>}
    {isBuilt(x) && isTop(x) && <p><b>{special.name}.</b> {special.text}</p>}
    <p class="hint">{d.name}{isCamp(x) ? '' : `, level ${x.level}`}, on {addressOf(s, x)}. {d.blurb}{isBuilt(x) ? ` Looks ${looks > 0 ? '+' : ''}${looks}.` : ''}{combo ? ` ${combo.name} combo!` : ''}</p>
  </>;
}

const clampTo = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v));
export const radius = () => (isPhone() ? 96 : isShort() ? 92 : 122);
/** Beside the ring, on whichever side has room. */
const beside = (el: HTMLElement, at: { x: number; y: number }) => {
  const w = el.offsetWidth, h = el.offsetHeight, far = radius() + 48, right = at.x + far + w < innerWidth - (ui.portholes && innerWidth >= 1440 ? 200 : 12) || at.x - far - w < 12;
  el.style.transform = `translate(${clampTo(right ? at.x + far : at.x - far - w, 12, innerWidth - w - 12).toFixed(1)}px,${clampTo(at.y - Math.min(h / 2, 110), 12, innerHeight - h - 12).toFixed(1)}px)`;
};
/** Above a spot, but always wholly on the screen. */
const above = (el: HTMLElement, at: { x: number; y: number }) => {
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.transform = `translate(${clampTo(at.x - w / 2, 12, innerWidth - w - 12).toFixed(1)}px,${clampTo(at.y - h - 26, 12, innerHeight - h - 130).toFixed(1)}px)`;
};
/** A card about something on the map. On a phone it sits at the bottom instead of following it. */
export function Card({ at, by = 'above', title, aside, cls = '', children }: { at?: () => { x: number; y: number } | null; by?: 'above' | 'beside'; title: ComponentChildren; aside?: ComponentChildren; cls?: string; children: ComponentChildren }) {
  const docked = isPhone() || !at;
  return <div key={docked ? 'dock' : 'pin'} class={`card-slip ${docked && isPhone() ? 'docked' : docked ? '' : 'pinned'} ${cls}`} role="region" aria-label={typeof title === 'string' ? title : 'Details'} ref={docked ? undefined : pin(at!, by === 'above' ? above : beside)}>
    <header><b>{title}</b>{aside}<Close go={() => set({ selection: null })} /></header>
    <div class="slip-body">{children}</div>
  </div>;
}

const BODY: Record<Act, (q: { x: Structure }) => ComponentChildren> = { look: Look, staff: Staff, price: Price, crop: Crop, dig: Dig, ads: Adverts, grow: Grow, paint: Paints, remove: Remove,
  name: ({ x }) => <NameField value={x.name} label="Name" save={(name) => send({ type: 'rename', id: x.id, name })} /> };
/** Plays the ring's opening backwards on a copy of it, because the real one goes at once, whatever it was that closed it. */
function leave(ring: HTMLElement, spot: () => { x: number; y: number } | null) {
  const copy = ring.cloneNode(true) as HTMLElement;
  copy.classList.add('leaving'); copy.inert = true;
  ring.parentElement!.append(copy); pin(spot)(copy);
  void Promise.allSettled(copy.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => copy.remove());
}
export function Ring({ x }: { x: Structure }) {
  useUi();
  const acts = actsOf(x), act = acts.some(([id]) => id === ui.act) ? ui.act : 'look', Body = BODY[act], r = radius();
  const spot = () => onScreen({ x: x.c + 0.5, y: x.r + 0.5 }, x), earned = Math.round(net(x.today));
  const ring = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = ring.current!; return () => leave(el, spot); }, []);
  return <>
    <div class="ring" ref={(el) => { ring.current = el; pin(spot)(el); }} style={{ '--r': `${r}px`, '--n': String(acts.length) }} role="group" aria-label={`Things to do with ${x.name}`}>
      <i />{acts.map(([id, label, icon], i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / acts.length;
        return <button key={id} aria-pressed={act === id} style={{ left: `${(Math.cos(t) * r).toFixed(1)}px`, top: `${(Math.sin(t) * r).toFixed(1)}px`, '--i': String(i) }} onClick={() => set({ act: id })}><Icon of={icon} size={isPhone() || isShort() ? 22 : 26} />{label}</button>; })}
    </div>
    <Card at={spot} by="beside" title={x.name} aside={isBuilt(x) && !isCamp(x) ? <span class={`earned ${earned < 0 ? 'down' : ''}`} title="Made today">{signed(earned)}</span> : undefined}>
      <div key={act} class={`act-${act}`}><Body x={x} /></div>
    </Card>
  </>;
}
