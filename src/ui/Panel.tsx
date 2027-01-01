import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  repairCost, DAY, SPEEDS,
  addressOf, auraOf, LEVEL_SIZE, BRANCHES, PAINTS, PLANS, CAMPAIGNS, bookedAt, buildWait, campaignCost, lineWait, nextFair, ridersOf, roomRate, roomsOf, timesOf, visitorNews, clockText, sunOf, guideNow, guideSteps, isCamp, ALL_GOODS, COMBOS, CARD, GOODS, MAX_LEVEL, STRUCTURES, STRUCTURE_LIST, TAG_NAMES, CROPS, activeGoals, activityOf, appealAt, bedsAt, bedsOf, rentOf, topLevel, calendar, comboOf, dayOf, defOf,
  expectedVisitors, exportPrice, happinessTarget, index, isBuilt, landCost, maxJobs, priceAt, quote, ratingParts, refundOf, salvage, statusOf, upgradeQuote, campOptions, homesAndJobs, crews, lumberGap, upgradeNews, upgradeTime, isUsable, CREWS_PER_COMPANY, QUICK_BUILD_TIME, TICKS_PER_SECOND, perkTotals, modText, trucksOf, MOD_NAMES, wageOf, DISTRICTS, cell, districtCost, districtState, districtWait, canBuyLand, DEVELOP, isDepot, outputOf, XP, levelProgress, xpParts, canBorrow, creditLimit, isBehind, lumberPrice, lumberRoom, owed, repayment, LOAN_DAYS, LEVEL_RENT, LEVEL_PRICE, isTop, specialtyOf,
  type Category, type Good, type Person, type Quote, type Structure,
} from '../sim';
import { ART, RIDES, CATEGORY, PAINT, colorOf, paintable, tileColor, withTrim, GOOD_COLOR, artOf, shirt } from './theme';
import { isTouch, send, set, tap, ui, useUi, type Tab } from './store';
import { lakePicture, lookAt } from './Map';
import { Picture } from './Paper';
import { moreToCome, plansButton } from './Plans';
import { stampsButton } from './Stamps';
import { Portrait, notableColour } from './notables';
import { TransitPanel, openLayer } from './Transit';

export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const signed = (n: number) => `${n >= 0 ? '+' : '-'}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const st = () => ui.game.state;
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
function openThing(kind: 'structure' | 'person', id: number) {
  set({ selection: { kind, id } });
  const x = st().structures[kind === 'structure' ? id : st().people[id]?.at ?? 0];
  const at = x ? { x: x.c + 0.6, y: x.r + 0.6 } : st().people[id]?.pos;
  if (at) lookAt(at);
}

const Bar = ({ v, max = 100, tone = '' }: { v: number; max?: number; tone?: string }) =>
  <span class={`bar ${tone}`}><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` }} /></span>;
export const Section = ({ title, children }: { title: string; children: ComponentChildren }) => <section><h3>{title}</h3>{children}</section>;
const Link = ({ kind, id }: { kind: 'structure' | 'person'; id: number | null }) => {
  const name = id && (kind === 'structure' ? st().structures[id]?.name : st().people[id]?.name);
  return name ? <button class="link" onClick={() => openThing(kind, id!)}>{name}</button> : <>None</>;
};
/** Asks once more before doing something that can't be undone. */
export function Confirm({ label, ask, go }: { label: string; ask: string; go: () => void }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <span class="confirm">{ask} <button class="danger" onClick={() => { setSure(false); go(); }}>Yes</button> <button onClick={() => setSure(false)}>No</button></span>
    : <button class="quiet" onClick={() => setSure(true)}>{label}</button>;
}
export function NameField({ value, save, label }: { value: string; save: (v: string) => void; label: string }) {
  return <input class="name" key={value} defaultValue={value} maxLength={24} aria-label={label}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    onBlur={(e) => { if (e.currentTarget.value !== value) save(e.currentTarget.value); }} />;
}

const lumberText = (q: Quote) => q.wait ? `${q.own ? `Uses ${q.own} of your lumber, then waits` : 'Waits'} for ${q.wait} more` : !q.buy ? `Uses ${q.lumber} of your lumber` : q.own ? `Uses ${q.own} of your lumber, buys ${q.buy} for ${money(q.buyCost)}` : `Includes ${money(q.buyCost)} for ${q.buy} lumber`;

/** Whether a site short of lumber buys it or waits. One choice for the whole town. */
function LumberChoice() {
  const wait = !!st().waitLumber, pick = (v: boolean) => send({ type: 'setWaitLumber', wait: v });
  return <div class="choice"><span>If short of lumber</span><div class="seg" role="group" aria-label="If short of lumber">
    <button aria-pressed={!wait} onClick={() => pick(false)}>Import</button><button aria-pressed={wait} onClick={() => pick(true)}>Wait</button></div></div>;
}
/** Real minutes at normal speed, as things stand. */
const timeText = (min: number) => { const real = min / (TICKS_PER_SECOND * SPEEDS[0]) / 60; return real < 0.75 ? 'under a minute' : `about ${Math.round(real)} min`; };
/** Buttons for a site that is held up. */
function SiteButtons({ x }: { x: Structure }) {
  const s = st(), gap = lumberGap(s, x), held = crews(s).waiting.includes(x);
  return <>{gap.qty > 0 && <button aria-disabled={s.cash < gap.cost} onClick={() => send({ type: 'importLumber', id: x.id })}>Import {gap.qty} lumber for {money(gap.cost)}</button>}
    {held && <button onClick={() => send({ type: 'buildFirst', id: x.id })}>Put it first in line</button>}</>;
}
function Crews() {
  const { limit, active, waiting } = crews(st());
  return active.length ? <p class="hint">{active.length} of {limit} building crews busy{waiting.length ? `, ${plural(waiting.length, 'site')} waiting` : ''}.</p> : null;
}

// ---- tabs
/** Listed together in the Build tab, as in the blueprint tree, rather than under the categories they work in. */
const TOURISM = PLANS.filter((p) => p.branch === 'tourism').flatMap((p) => p.unlock ?? []);
function Build() {
  const next = guideNow(st()), wanted = next?.state === 'todo' ? next.def : undefined;
  const s = st(), lot = ui.selection?.kind === 'lot' && s.owned[cell(ui.selection.c, ui.selection.r)] ? ui.selection : null;
  const locked = STRUCTURE_LIST.filter((d) => !s.unlocked.includes(d.id)).length;
  const choose = (def: string) => {
    if (!lot) return set({ placing: ui.placing === def ? null : def });
    if (send({ type: 'build', def, c: lot.c, r: lot.r }).ok) set({ selection: null, sheet: 'closed' });
  };
  return <>
    <p class="hint">{ui.placing ? `${tap()} an empty block to build: ${STRUCTURES[ui.placing].name}.${isTouch() ? '' : ' Press Esc to cancel.'}` : lot ? 'Pick what to build on this block.' : `Pick a structure, then ${tap().toLowerCase()} an empty block.`}</p>
    {!ui.placing && plansButton()}
    <Crews /><LumberChoice />
    {[...(Object.keys(CATEGORY) as Category[]), 'tourism' as const].map((group) => {
      const defs = STRUCTURE_LIST.filter((d) => (TOURISM.includes(d.id) ? 'tourism' : d.category) === group && s.unlocked.includes(d.id));
      return defs.length > 0 && <Section key={group} title={group === 'tourism' ? BRANCHES.tourism : CATEGORY[group].label}>
        {defs.map((d) => {
          const cat = d.category;
          const q = quote(s, d.id), only = buildWait(s, d.id);
          return <button key={d.id} class={`option ${ui.placing === d.id ? 'on' : ''} ${wanted === d.id ? 'wanted' : ''}`} style={{ '--c': colorOf(d.id, cat) }} aria-disabled={s.cash < q.cost || !!only} onClick={() => choose(d.id)}>
            <Picture def={d.id}><pre aria-hidden="true">{ART[d.id] ?? ' v v v v v\n Y Y Y Y Y\n v v v v v\n Y Y Y Y Y'}</pre></Picture>
            <span><b>{d.name}{wanted === d.id && <i class="next">Next</i>}</b><em>{money(q.cost)}</em><small>{d.blurb}</small>
              <small class="facts">{[d.beds && plural(d.beds, 'bed'), d.rooms && plural(d.rooms, 'room'), d.jobs && plural(d.jobs, 'job'), d.aura && `looks ${d.aura > 0 ? '+' : ''}${d.aura}`, d.lift && `mood +${d.lift.value} after a visit`, d.outdoor && `shut in winter until level ${MAX_LEVEL}`].filter(Boolean).join(', ')}</small>
              <small class="facts">{only ?? `${lumberText(q)}, ${timeText(s.quick ? Math.min(d.build, QUICK_BUILD_TIME) : d.build)} to build`}</small></span>
          </button>;
        })}
      </Section>;
    })}
    {!!s.transit?.open.length && <Section title="Getting around">{s.transit.open.map((k) => <button key={k} class="option" style={{ '--c': '#f3c553' }} onClick={() => openLayer(k)}>
      <Picture def={k}><pre aria-hidden="true">{ART[k]}</pre></Picture><span><b>{RIDES[k]}</b><em>{plural(s.transit!.lines.filter((l) => l.kind === k).length, 'line')}</em><small>{k === 'bus' ? 'Lay out stops and routes on the bus map.' : 'Dig stations and tunnels on the subway map.'}</small></span></button>)}</Section>}
    {locked > 0 && <p class="hint">{plural(locked, 'more structure')} to unlock from the blueprints.</p>}
  </>;
}

function Visitors() {
  const s = st(), v = visitorNews(s), full = v.now >= v.limit;
  return <Section title={`Visitors: ${v.now} of ${v.limit}`}>
    <Bar v={v.now} max={v.limit} tone={full ? 'bad' : ''} />
    <p class="hint gap">{full ? 'The town is full. Hotels, stations and airports make room for more.' : 'About how many come each day, at this rating and weather:'}</p>
    <div class="row"><span>By road</span><em>{Math.round(expectedVisitors(s))}</em></div>
    {v.trains > 0 && <div class="row"><span>By train</span><em>{v.trains}</em></div>}
    {v.flights > 0 && <div class="row"><span>By plane</span><em>{v.flights}</em></div>}
    {v.rooms > 0 && <div class="row"><span>Hotel rooms taken</span><em>{v.booked} of {v.rooms}</em></div>}
    {v.ads.map((c) => <div class="row" key={c.id}><span>{c.name}</span><em>+{Math.round((c.draw - 1) * 100)}%</em></div>)}
    {v.fair && <div class="row"><span>{nextFair(s.time).fair.name}</span><em>+{Math.round((nextFair(s.time).fair.draw - 1) * 100)}%</em></div>}
  </Section>;
}

function Town() {
  const s = st(), days = s.history.slice(-14), top = Math.max(1, ...days.flatMap((d) => [d.in, d.out]));
  const buzz = Object.entries(s.buzz).sort((a, b) => b[1].n - a[1].n).slice(0, 7);
  const lv = levelProgress(s), held = [...new Set(s.taken)].filter((id) => !CARD[id].person).map((id) => ({ ...CARD[id], n: s.taken.filter((q) => q === id).length }));
  const touring = guideSteps(s).some((q) => q.state !== 'done');
  return <>
    <Section title={`Level ${lv.level}`}>
      <Bar v={lv.now} max={lv.need} />
      <p class="gap"><b>{lv.need - lv.now} XP to level {lv.level + 1}.</b> Every level brings a card{moreToCome() ? ' and a blueprint' : ''}.{lv.unlocks.length ? ` Level ${lv.level + 1} also unlocks: ${lv.unlocks.map((u) => STRUCTURES[u].name).join(', ')}.` : ''}</p>
      {s.offers.length > 0 && <p><button class="main" onClick={() => set({ dialog: 'cards' })}>Pick {s.offers.length > 1 ? `your ${s.offers.length} cards` : 'your card'}</button></p>}
      <p>{plansButton()}</p>
      <p>{stampsButton()}</p>
      <p class="hint">How the town earns XP:</p>
      {xpParts(s).map((p) => <div class="row" key={p.label}><span>{p.label}<small class="each"> {p.each}</small></span><em>{p.value.toLocaleString('en-US')}</em></div>)}
    </Section>
    <Section title={touring ? 'Getting started' : 'Goals'}>
      {touring ? guideSteps(s).map((q) => <div class={`row step-${q.state}`} key={q.id}><span>{q.title}</span><em>{q.state === 'done' ? 'Done' : q.state === 'wait' ? 'Under way' : 'To do'}</em></div>) : activeGoals(s).map(({ i, goal, now }) => <div class="goal" key={i}>
        <span>{goal.text}</span><em>{money(goal.cash)}, {XP.goal} XP</em><Bar v={now} max={goal.target} />
      </div>)}
    </Section>
    <Section title="Word on the street">
      {buzz.length ? <ul class="buzz">{buzz.map(([k, b]) => <li key={k} class={b.mood}><span>{b.text}</span><em>{Math.round(b.n)}</em></li>)}</ul> : <p class="hint">Nobody has said much yet.</p>}
    </Section>
    <Section title={`Town rating: ${Math.round(s.rating)}`}>
      {ratingParts(s).map((p) => <div class="row" key={p.label}><span>{p.label}</span><em>{Math.round(p.value)}{p.max ? ` of ${p.max}` : ''}</em></div>)}
      <p class="hint">Today the sun rises at {clockText(sunOf(s.time).rise)} and sets at {clockText(sunOf(s.time).set)}.</p>
    </Section>
    <Visitors />
    <Section title="Money in and out, by day">
      {days.length ? <div class="chart" role="img" aria-label={`Yesterday: ${money(days.at(-1)!.in)} in, ${money(days.at(-1)!.out)} out`}>
        {days.map((d) => <span key={d.day} title={`Day ${d.day + 1}: ${money(d.in)} in, ${money(d.out)} out`}><i class="in" style={{ height: `${(d.in / top) * 100}%` }} /><i class="out" style={{ height: `${(d.out / top) * 100}%` }} /></span>)}
      </div> : null}
      <p class="hint">{days.length ? <>Yesterday: <b class="key in">{money(days.at(-1)!.in)} in</b>, <b class="key out">{money(days.at(-1)!.out)} out</b>. Building counts as money out.</> : 'The first full day is still under way.'}</p>
      {s.sponsors?.map((q, i) => <p class="hint" key={i}>A sponsor pays {money(q.daily)} each midnight, {q.days > 1 ? `for ${q.days} more days` : 'one last time tonight'}.</p>)}
      <button onClick={() => set({ dialog: 'history' })}>Town stats and charts</button>
    </Section>
    <Section title={`Combos found: ${s.combos.length} of ${COMBOS.length}`}>
      {s.combos.map((id) => { const c = COMBOS.find((q) => q.id === id)!; return <div class="row" key={id}><span>{c.name}</span><em>{STRUCTURES[c.a].name} + {STRUCTURES[c.b].name}</em></div>; })}
      <p class="hint">Some neighbours bring out the best in each other. Try things.</p>
    </Section>
    {perkTotals(s).length > 0 && <Section title="Perks in total">{perkTotals(s).map((q) => <div class="row" key={q.key}><span>{MOD_NAMES[q.key]}</span><em>{modText(q.key, q.value)}</em></div>)}</Section>}
    {held.length > 0 && <Section title="Perk cards">{held.map((c) => <div class="row" key={c.id}><span>{c.name}{c.n > 1 ? ` x${c.n}` : ''}</span><em>{c.text}</em></div>)}</Section>}
    <Section title="Town news">
      <ul class="news">{s.log.slice(0, 25).map((l, i) => <li key={`${l.t}-${i}`} class={l.mood}><time>{stamp(l.t)}</time>{l.text}</li>)}</ul>
    </Section>
  </>;
}
const stamp = (t: number) => { const c = calendar(t); return `${c.month.slice(0, 3)} ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}`; };

const Face = ({ p }: { p: Person }) => p.star ? <i class="face notable" style={{ '--c': notableColour(p.star) }}><Portrait id={p.star} /></i> : <i class={`face ${p.kind}`} style={{ '--c': shirt(p.id) }} aria-hidden="true">{p.happiness > 70 ? ':)' : p.happiness > 45 ? ':|' : ':('}</i>;
function PersonRow({ p }: { p: Person }) {
  return <button class="who" onClick={() => openThing('person', p.id)}><Face p={p} /><span><b>{p.name}</b><small>{activityOf(st(), p)}</small></span></button>;
}
function People() {
  const s = st(), all = index(s).people, res = all.filter((p) => p.kind === 'resident'), vis = all.filter((p) => p.kind === 'visitor');
  const hj = homesAndJobs(s);
  const follow = () => { const out = all.filter((p) => p.at === null && p.doing !== 'drive'), pool = out.length ? out : all; if (pool.length) openThing('person', pool[Math.floor(Math.random() * pool.length)].id); };
  return <>
    <p>{plural(res.length, 'resident')}, {plural(vis.length, 'visitor')} in town.</p>
    <Section title="Homes and jobs">
      <div class="figures"><div><b>{hj.beds}</b><small>free beds</small></div><div><b>{hj.jobs}</b><small>open jobs</small></div><div><b>{hj.idle}</b><small>out of work</small></div></div>
      <p class={`status ${hj.need ? 'warn' : 'good'}`}>{hj.text}</p>
    </Section>
    <p>{stampsButton()}</p>
    <button class="main" onClick={follow}>Follow someone at random</button>
    <Section title="Residents, least happy first">{[...res].sort((a, b) => a.happiness - b.happiness).slice(0, 60).map((p) => <PersonRow key={p.id} p={p} />)}</Section>
    {vis.length > 0 && <Section title="Visitors">{vis.slice(0, 40).map((p) => <PersonRow key={p.id} p={p} />)}</Section>}
  </>;
}

function Trade() {
  const s = st(), houses = index(s).structures.filter(isDepot);
  const held = (g: Good) => Math.floor(houses.reduce((n, x) => n + (x.stock[g] ?? 0), 0));
  const waiting = (g: Good) => Math.floor(index(s).structures.reduce((n, x) => n + (outputOf(x) === g ? x.stock[g] ?? 0 : 0), 0));
  const makes = new Set(index(s).structures.map(outputOf));
  const rows = ALL_GOODS.filter((g) => held(g) || makes.has(g));
  const each = lumberPrice(s), room = lumberRoom(s)?.room ?? 0;
  return <>
    <Section title={`Buy lumber: ${money(each)} each`}>
      <p class="hint">Building and upgrading use your lumber first, then buy the rest at this price. {s.market.lumber < 0.92 ? 'It is cheap right now.' : s.market.lumber > 1.08 ? 'It is expensive right now.' : 'The price drifts from day to day.'} You have {held('lumber')} stored.</p>
      <div class="seg">{[12, 24, 48].map((n) => <button key={n} aria-disabled={room < n || s.cash < n * each} onClick={() => send({ type: 'buyLumber', qty: n })}>{n} for {money(n * each)}</button>)}</div>
      {houses.length > 0 && room < 12 && <p class="hint">Your warehouses are too full to take more.</p>}
    </Section>
    {!houses.length && <p class="hint">Build a warehouse to store goods and trade with other towns.</p>}
    <Section title="Orders from other towns">
      {s.orders.map((o) => <div class="order" key={o.id}>
        <b>{o.town} wants {o.qty} {GOODS[o.good].name}{o.rail ? ', by train' : ''}</b>
        <p>{money(o.reward)} bonus on top of the market price. {plural(Math.max(1, Math.ceil((o.expires - s.time) / 1440)), 'day')} left.</p>
        <p>You have {held(o.good)} stored{waiting(o.good) ? `, and ${waiting(o.good)} more waiting for a truck` : ''}.</p>
        {o.accepted ? <><Bar v={o.got} max={o.qty} /><small>{o.got} of {o.qty} sent</small></> : <><button class="main" onClick={() => send({ type: 'acceptOrder', id: o.id })}>Accept</button> <button onClick={() => send({ type: 'declineOrder', id: o.id })}>Decline</button></>}
      </div>)}
      {!s.orders.length && <p class="hint">None right now. Towns write in the mornings, once you have goods to sell.</p>}
    </Section>
    {rows.length > 0 && <Section title="Warehouse goods">
      <p class="hint">Selling a lot of one good abroad lowers its price for a few days, so variety pays.</p>
      <table><thead><tr><th>Goods</th><th>Stored</th><th>Price</th><th>Keep</th></tr></thead><tbody>
        {rows.map((g) => { const m = s.market[g]; return <tr key={g}><td><i class="dot" style={{ background: GOOD_COLOR[g] }} />{cap(GOODS[g].name)}</td><td>{held(g)}</td>
          <td class={m > 1.08 ? 'up' : m < 0.92 ? 'down' : ''}>${exportPrice(s, g).toFixed(2)}{m > 1.08 ? ' high' : m < 0.92 ? ' low' : ''}</td>
          <td><input type="number" min={0} step={12} value={s.keep[g]} aria-label={`Keep ${GOODS[g].name}`} onChange={(e) => send({ type: 'setKeep', good: g, keep: Number(e.currentTarget.value) || 0 })} /></td></tr>; })}
      </tbody></table>
      <p class="hint">Trucks export anything above the keep number. An accepted order can use what you keep, but no more than it needs.</p>
    </Section>}
  </>;
}

function Bank() {
  const s = st(), debt = owed(s), limit = creditLimit(s), most = canBorrow(s);
  return <>
    <div class="figures"><div><b>{money(debt)}</b><small>owed</small></div><div><b>{money(limit)}</b><small>limit</small></div></div>
    <Bar v={debt} max={limit} />
    <p class="hint gap">The limit grows with your population and town rating.</p>
    {isBehind(s) && <p class="status warn">Behind on payments. The bank won't lend more until the town catches up.</p>}
    <Section title="Borrow">
      {[500, 1000, 2500, 5000].map((n) => <button key={n} class="loan" aria-disabled={n > most} onClick={() => send({ type: 'borrow', amount: n })}><b>{money(n)}</b><span>{money(Math.ceil(repayment(n) / LOAN_DAYS))} a day for {LOAN_DAYS} days, {money(repayment(n))} in all</span></button>)}
    </Section>
    {s.loans.length > 0 && <Section title="Your loans">
      {s.loans.map((l) => <div class="order" key={l.id}><b>{money(l.left)} left of {money(repayment(l.amount))}</b>
        <p>{money(Math.min(l.left, l.daily))} is taken each midnight.{l.behind > 0 ? ` ${money(l.behind)} overdue.` : ''}</p>
        <button aria-disabled={s.cash < l.left} onClick={() => send({ type: 'repay', id: l.id })}>Pay it off now</button></div>)}
    </Section>}
    <p class="hint">Missed payments carry over with no extra fee, and the bank never takes your last $100.</p>
  </>;
}

// ---- inspectors
/** What each extra pair of hands is good for here. */
function staffAdvice(x: Structure): string {
  const d = defOf(x), pay = `Each costs ${money(d.wage)} a shift.`, one = d.shifts.length < 2;
  if (isDepot(x)) return `${pay} Every truck needs a driver: ${trucksOf(x)} trucks over two shifts need ${maxJobs(x)}.`;
  if (d.venue) { const n = Math.ceil(d.jobs / 2); return `${pay} Every seat is open with ${n} on duty, so ${n * 2} covers both shifts. Fewer means fewer seats or shorter hours.`; }
  if (x.farm) return `${pay} More hands plant and harvest faster. Crops grow by themselves, but everyone is still paid.`;
  if (d.recipe) return `${pay} More hands make goods faster, if there is enough to work with.`;
  if (d.rooms) return `${pay} Guests can only check in while someone is on duty, and more staff can look after more rooms.`;
  if (d.line) return `${pay} The more staff, the more people each ${d.only ? 'flight' : 'train'} can bring.`;
  if (d.campaigns) return `${pay} One is enough to keep a campaign running.`;
  if (x.def === 'builders') return `${pay} Each one on duty speeds up every site. With any staff at all, the town can work on ${CREWS_PER_COMPANY + x.level} more sites at once.`;
  return `${pay} One ${one ? 'is enough to keep it running' : 'keeps it on call day and night'}.`;
}
function FairSection() {
  const { fair, days } = nextFair(st().time);
  return <Section title={days ? `Next: ${fair.name}` : fair.name}>
    <p>{fair.text} {days ? `It opens in ${plural(days, 'day')} and stays for a month.` : 'Open 9:00 to 22:00, except in storms.'}</p>
    <p class="hint">Every season brings a different fair in its middle month. While one is on, {Math.round((fair.draw - 1) * 100)}% more people visit the town.</p>
  </Section>;
}
/** Swatches for the walls and the roof. Painting is free, so it happens at a touch. */
function Colours({ x }: { x: Structure }) {
  const parts = paintable(x), same = index(st()).structures.filter((q) => q.def === x.def && q !== x && (q.paint?.wall !== x.paint?.wall || q.paint?.trim !== x.paint?.trim)).length;
  if (!parts.length) return null;
  return <Section title="Colours">
    {parts.map((part) => { const label = part === 'wall' ? 'Walls' : 'Roof and trim', now = x.paint?.[part];
      return <div class="paints" key={part} role="group" aria-label={label}><span>{label}</span>
        <button class="swatch none" aria-pressed={!now} aria-label="As it came" title="As it came" onClick={() => send({ type: 'paint', id: x.id, part, colour: null })} />
        {PAINTS.map((c) => <button key={c} class="swatch" style={{ '--c': PAINT[c] }} aria-pressed={now === c} aria-label={cap(c)} title={cap(c)} onClick={() => send({ type: 'paint', id: x.id, part, colour: c })} />)}
      </div>; })}
    {same > 0 && <p><button onClick={() => send({ type: 'paintAll', id: x.id })}>{same === 1 ? `Paint the other ${defOf(x).name} to match` : `Paint the other ${same} of this type to match`}</button></p>}
  </Section>;
}
function StructurePanel({ x }: { x: Structure }) {
  const s = st(), d = defOf(x), ix = index(s), status = statusOf(s, x), staff = ix.staff.get(x.id) ?? [], homes = ix.homes.get(x.id) ?? [];
  const looks = Math.round(appealAt(s, x.c, x.r)), combo = COMBOS.find((c) => c.id === comboOf(s, x));
  const up = x.level < topLevel(x) && isBuilt(x) ? upgradeQuote(s, x) : null;
  const special = specialtyOf(d);
  const net = (l: Structure['today']) => l.in - l.out + l.goods;
  const stock = Object.entries(x.stock).filter(([, n]) => n >= 1) as [Good, number][];
  const camp = isCamp(x), priced = (!!d.beds && !camp) || (!!d.venue && !d.venue.free) || !!d.rooms;
  return <>
    <NameField value={x.name} label="Structure name" save={(name) => send({ type: 'rename', id: x.id, name })} />
    <div class="plate" style={{ '--c': tileColor(x) }}><Picture def={x.def} level={x.level} crop={x.farm?.crop} coat={x.paint}><pre aria-hidden="true">{withTrim(x.def === 'lake' && isBuilt(x) ? lakePicture(x) : artOf(x), d.category, x.level)}</pre></Picture></div>
    <p class={`status ${status.tone}`}>{status.long}</p>
    {!isBuilt(x) && <p><SiteButtons x={x} /></p>}
    {x.ruined && <><button class="main" aria-disabled={s.cash < repairCost(x)} onClick={() => send({ type: 'repair', id: x.id })}>Repair for {money(repairCost(x))}</button><p class="hint">Takes {timeText(DAY)}. It comes back just as it was{x.level > 1 ? `, still at level ${x.level}` : ''}.</p></>}
    <p class="hint">{addressOf(s, x)}. {d.name}{isCamp(x) ? '' : `, level ${x.level}`}. {d.blurb}</p>
    {isBuilt(x) && <>
      <div class="figures">
        <div><b>{signed(net(x.today))}</b><small>today</small></div><div><b>{signed(net(x.last))}</b><small>yesterday</small></div>
        {d.venue && <div><b>{x.today.visits}</b><small>visits today</small></div>}
        {d.rooms && <div><b>{bookedAt(s, x)}/{roomsOf(x)}</b><small>rooms taken</small></div>}
        {d.line && <div><b>{x.today.visits}</b><small>arrivals today</small></div>}
      </div>
      {(x.farm || d.recipe) && <p class="hint">Includes the value of goods sent to the rest of town.</p>}
      {x.farm && <Section title="Crop">
        <select value={x.farm.crop} aria-label="Crop" onChange={(e) => send({ type: 'setCrop', id: x.id, crop: e.currentTarget.value as Good })}>
          {d.crops!.filter((g) => s.crops.includes(g)).map((g) => <option key={g} value={g}>{cap(GOODS[g].name)}</option>)}
        </select>
        <p class="hint">{CROPS[x.farm.crop]!.note}. {plural(x.farm.harvests, 'harvest')} so far; each one makes the next a little better. Changing crops clears the field and the barn.</p>
      </Section>}
      {priced && <Section title={d.beds ? 'Rent' : d.rooms ? `A night: ${money(roomRate(s, x))}` : `Price: ${money(priceAt(s, x))}`}>
        <div class="seg">{([[0.8, 'Low'], [1, 'Normal'], [1.2, 'High']] as const).map(([v, l]) => <button key={v} aria-pressed={x.price === v} onClick={() => send({ type: 'setPrice', id: x.id, price: v })}>{l}</button>)}</div>
        {d.beds && <p class="hint">{money(rentOf(x))} a night for each resident.</p>}
      </Section>}
      {d.fair && <FairSection />}
      {d.campaigns && <Section title="Campaign">
        {[null, ...CAMPAIGNS].map((c) => { const on = (x.campaign ?? null) === (c?.id ?? null), small = !!c && c.level > x.level;
          return <button key={c?.id ?? 'none'} class="loan campaign" aria-pressed={on} aria-disabled={small} onClick={() => send({ type: 'setCampaign', id: x.id, campaign: c?.id ?? null })}>
            <b>{c?.name ?? 'Nothing for now'}</b><span>{c ? `${money(campaignCost(s, c))} a day, +${Math.round((c.draw - 1) * 100)}% visitors. ${small ? `Needs a level ${c.level} agency.` : c.text}` : 'No fee, and no extra visitors.'}</span></button>; })}
        <p class="hint">Paid each midnight. The price goes up as the town grows. Different campaigns add up. Running the same one at two agencies does not.</p>
      </Section>}
      {d.line && <Section title={d.only ? 'Flights' : 'Trains'}>
        {timesOf(x).map((t) => <div class="row" key={t}><span>{clockText(t)}</span><em>{lineWait(s, x) ? 'Not running' : `about ${plural(ridersOf(s, x), 'visitor')}`}</em></div>)}
        <p class="hint">{d.only ? 'People who fly in carry far more money. Storms ground every flight.' : 'Exports from nearby warehouses leave from the platform, and some towns order by the trainload.'} A better town rating fills more seats.</p>
      </Section>}
      {stock.length > 0 && <Section title="In stock">{stock.map(([g, n]) => <div class="row" key={g}><span><i class="dot" style={{ background: GOOD_COLOR[g] }} />{cap(GOODS[g].name)}</span><em>{Math.floor(n)}</em></div>)}</Section>}
      {d.jobs > 0 && <Section title={`Staff: ${staff.length} of ${x.slots}`}>
        {staff.map((p) => <PersonRow key={p.id} p={p} />)}
        <div class="step"><span>Open positions</span><button aria-label="Fewer positions" disabled={x.slots <= 0} onClick={() => send({ type: 'setSlots', id: x.id, slots: x.slots - 1 })}>-</button><b>{x.slots}</b><button aria-label="More positions" disabled={x.slots >= maxJobs(x)} onClick={() => send({ type: 'setSlots', id: x.id, slots: x.slots + 1 })}>+</button></div>
        <p class="hint">{staffAdvice(x)}</p>
      </Section>}
      {d.beds && <Section title={`Living here: ${homes.length} of ${bedsOf(x)}`}>{homes.map((p) => <PersonRow key={p.id} p={p} />)}</Section>}
      <Section title="Neighbourhood">
        <p>{looks > 3 ? 'A lovely spot' : looks >= 0 ? 'A decent spot' : 'Not a pretty spot'}, looks {looks > 0 ? '+' : ''}{looks}. {combo ? `${combo.name} combo: 20% better.` : 'No combo here.'}</p>
      </Section>
      <Colours x={x} />
      {isTop(x) && <Section title={special.name}><p>{special.text}</p></Section>}
      {camp && !x.upgrading && <Section title="Turn the camp into homes"><p>Build homes elsewhere and they will move out. Or build here for less than new, because the campers pitch in.</p>
        {campOptions(s).map((o) => { const q = upgradeQuote(s, x, o.id); return <button key={o.id} class="loan" aria-disabled={s.cash < q.cost} onClick={() => send({ type: 'upgrade', id: x.id, to: o.id })}><b>{o.name}</b><span>{o.beds} beds, {money(q.cost)}. {lumberText(q)}, {timeText(upgradeTime(x, o.id))} to build</span></button>; })}
      </Section>}
      {up && !camp && !x.upgrading && !x.ruined && <Section title={`What level ${x.level + 1} would add`}><ul class="gains">
        <li>{d.beds ? `${bedsAt(x, x.level + 1)} beds instead of ${bedsOf(x)}` : d.crops ? 'Bigger harvests and a bigger barn' : d.recipe ? 'Faster work and more storage' : d.rooms ? `${roomsOf({ ...x, level: x.level + 1 })} rooms instead of ${roomsOf(x)}` : d.campaigns ? 'Bigger campaigns' : d.line ? `More people on every ${d.only ? 'flight' : 'train'}` : d.venue ? 'Room for more guests' : d.power ? `${x.level === 1 ? 'Half' : 'A third'} as much power again` : d.water ? `Clean water for ${Math.round(d.water * LEVEL_SIZE[x.level])} residents` : d.landmark ? `${Math.round((d.landmark[x.level] - 1) * 100)}% more visitors, instead of ${Math.round((d.landmark[x.level - 1] - 1) * 100)}%` : d.auraUp ? `Looks +${auraOf({ ...x, level: x.level + 1 })} instead of +${auraOf(x)}` : 'More capacity'}</li>
        {d.beds ? x.level < MAX_LEVEL && <li>{Math.round(LEVEL_RENT * 100)}% more rent, and it lifts the blocks around it</li> : d.venue && !d.venue.free ? <li>Prices up {Math.round(LEVEL_PRICE * 100)}%, and people come from further away</li> : d.venue ? <li>People come from further away and leave happier</li> : d.rooms ? <li>Rooms cost {Math.round(LEVEL_PRICE * 100)}% more a night, and guests sleep better</li> : null}
        {x.level + 1 === MAX_LEVEL ? <li><b>{special.name}.</b> {special.text}</li> : x.level < MAX_LEVEL && <li>Level {MAX_LEVEL} then adds <b>{special.name.toLowerCase()}</b></li>}
        {x.level + 1 < topLevel(x) && topLevel(x) > MAX_LEVEL && <li>It can grow to {bedsAt(x, topLevel(x))} beds at level {topLevel(x)}</li>}
      </ul></Section>}
      {x.ruined ? null : x.upgrading ? <><p class="status warn">{upgradeNews(s, x)}</p>{!!x.workTotal && <Bar v={x.workTotal - (x.workLeft ?? 0)} max={x.workTotal} />}<p class="gap"><SiteButtons x={x} /></p></> : up && !camp && <><LumberChoice /><button class="main" aria-disabled={s.cash < up.cost} onClick={() => send({ type: 'upgrade', id: x.id })}>Upgrade to level {x.level + 1} for {money(up.cost)}</button><p class="hint">{lumberText(up)}. Takes {timeText(upgradeTime(x))}. {d.beds ? 'People stay in their homes meanwhile.' : `It closes once the crew arrives${d.jobs || isDepot(x) ? ", and staff aren't paid until it reopens" : ''}.${isDepot(x) && index(s).structures.filter((q) => isDepot(q) && isUsable(q)).length < 2 ? ' This is your only open warehouse, so deliveries will stop.' : ''}`}</p></>}
    </>}
    <p><Confirm label={camp ? 'Ask them to move on' : `Demolish for ${money(refundOf(s, x))} back`} ask={camp ? 'Send the campers away?' : `${goodsNews(x)}Demolish it for good?`} go={() => { send({ type: 'demolish', id: x.id }); set({ selection: null, sheet: 'closed' }); }} /></p>
  </>;
}

/** What becomes of anything stored in a place about to be demolished. */
function goodsNews(x: Structure) {
  const { moved, lost } = salvage(st(), x);
  return `${moved ? `${plural(moved, 'good')} will move to your warehouses. ` : ''}${lost ? `${plural(lost, 'good')} won't fit anywhere and will be lost. ` : ''}`;
}
function PersonPanel({ p }: { p: Person }) {
  useEffect(() => { if (st().guide?.met === false) send({ type: 'meet', person: p.id }); }, [p.id]);
  const s = st(), res = p.kind === 'resident', job = p.job ? s.structures[p.job] : null;
  const jobs = index(s).structures.filter((x) => isBuilt(x) && !x.ruined && defOf(x).jobs && (x.id === p.job || (index(s).staff.get(x.id)?.length ?? 0) < x.slots));
  return <>
    <h2><Face p={p} /> {p.name}</h2>
    <p class="status good">{activityOf(s, p)}</p>
    {p.critic && <p>A critic, here to judge <Link kind="structure" id={p.critic} /></p>}
    <div class="figures"><div><b>{Math.round(p.happiness)}</b><small>happiness</small></div><div><b>{money(p.wallet)}</b><small>in wallet</small></div><div><b>{res ? dayOf(s.time) - dayOf(p.arrived) : 'Visitor'}</b><small>{res ? 'days in town' : 'here today'}</small></div></div>
    <div class="row"><span>Hunger</span><Bar v={p.hunger} tone={p.hunger > 60 ? 'bad' : ''} /></div>
    <div class="row"><span>Boredom</span><Bar v={p.fun} tone={p.fun > 60 ? 'bad' : ''} /></div>
    <div class="row"><span>Likes</span><em>{p.likes.map((t) => TAG_NAMES[t]).join(', ')}</em></div>
    {p.dislikes.length > 0 && <div class="row"><span>Dislikes</span><em>{p.dislikes.map((t) => TAG_NAMES[t]).join(', ')}</em></div>}
    {!res && p.wants.length > 0 && <div class="row"><span>Looking for</span><em>{p.wants.map((t) => TAG_NAMES[t]).join(', ')}</em></div>}
    {!res && !!p.nights && <div class="row"><span>Hopes to stay</span><em>{plural(p.nights, 'night')}</em></div>}
    {!res && !!p.room && <div class="row"><span>Room at</span><em><Link kind="structure" id={p.room} /></em></div>}
    {!res && !!p.via && s.structures[p.via] && <div class="row"><span>Came through</span><em><Link kind="structure" id={p.via} /></em></div>}
    {res ? <>
      <Section title="Life">
        <div class="row"><span>Home</span><em><Link kind="structure" id={p.home} /></em></div>
        <label class="row"><span>Job</span><select value={String(p.job ?? 0)} onChange={(e) => { const v = Number(e.currentTarget.value); send({ type: 'assignJob', person: p.id, job: v || null }); }}>
          <option value="0">None</option>{jobs.map((x) => <option key={x.id} value={String(x.id)}>{x.name}{defOf(x).category === p.jobLike ? ' (would love it)' : defOf(x).category === p.jobDislike ? ' (would hate it)' : ''}</option>)}
        </select></label>
        {job && <div class="row"><span>Shift</span><em>{p.shift === 'early' ? '8:00 to 16:00' : '14:00 to 22:00'}, {money(wageOf(s, p))} a day</em></div>}
        <div class="row"><span>Dream job</span><em>{CATEGORY[p.jobLike].label}</em></div>
        <div class="row"><span>Friends</span><em>{p.friends.length ? p.friends.map((id) => <Link key={id} kind="person" id={id} />) : 'None yet'}</em></div>
      </Section>
      <Section title="What affects their mood">{happinessTarget(s, p).map((r) => <div class="row" key={r.label}><span>{r.label}</span><em>{r.value > 0 ? '+' : ''}{r.value}</em></div>)}</Section>
    </> : <p><button class="main" onClick={() => send({ type: 'invite', person: p.id })}>Invite to live here</button></p>}
    <Section title="Diary"><ul class="news">{p.thoughts.map((t, i) => <li key={`${t.t}-${i}`} class={t.mood}><time>{stamp(t.t)}</time>{t.text}</li>)}</ul>{!p.thoughts.length && <p class="hint">Nothing on their mind yet.</p>}</Section>
    {res && <p><Confirm label="Evict" ask={`Send ${p.name.split(' ')[0]} away?`} go={() => send({ type: 'evict', person: p.id })} /></p>}
  </>;
}

function DistrictPanel({ id }: { id: string }) {
  const s = st(), d = DISTRICTS.find((q) => q.id === id)!, cost = districtCost(s), wait = districtWait(s, id);
  return <>
    <h2>{d.name} district</h2>
    <p>This buys the rights to sixty blocks of forest. You then develop them one at a time, starting from {money(DEVELOP.district.first)} each, and roads follow as you go.</p>
    {wait ? <p class="status warn">{wait}</p>
      : <button class="main" aria-disabled={s.cash < cost} onClick={() => { if (send({ type: 'buyDistrict', id }).ok) { set({ tab: 'build', selection: null, sheet: 'closed' }); lookAt({ x: d.dc * 10 + 5, y: d.dr * 6 + 3 }, true); } }}>Buy for {money(cost)}</button>}
    <p class="hint gap">Each district costs more than the last. Long trips are made by bike, but a warehouse and a few shops nearby will help it thrive.</p>
  </>;
}

const TABS: [Tab, string, string][] = [['build', 'Build', '[+]'], ['town', 'Town', '/^\\'], ['people', 'People', ':-)'], ['trade', 'Trade', '<=>'], ['bank', 'Bank', '$$$']];
/** The top edge of the sheet on phones. Swipe it up or down, or tap to switch between half and full height. */
function Grip() {
  const from = useRef<number | null>(null);
  const end = (e: PointerEvent) => {
    if (from.current === null) return;
    const dy = e.clientY - from.current;
    from.current = null;
    if (Math.abs(dy) < 12) set({ sheet: ui.sheet === 'full' ? 'half' : 'full' });
    else if (dy < 0) set({ sheet: 'full' });
    else set(ui.sheet === 'full' && dy < 260 ? { sheet: 'half' } : { sheet: 'closed', selection: null });
  };
  return <button class="grip" aria-label={ui.sheet === 'full' ? 'Shrink panel' : 'Expand panel'}
    onPointerDown={(e) => { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={end} onPointerCancel={() => { from.current = null; }}
    onKeyDown={(e) => { if (e.key === 'Enter') set({ sheet: ui.sheet === 'full' ? 'half' : 'full' }); }} />;
}
export function Panel() {
  const { selection: sel, tab } = useUi(), s = st();
  const x = sel?.kind === 'structure' ? s.structures[sel.id] : undefined, p = sel?.kind === 'person' ? s.people[sel.id] : undefined;
  const land = sel?.kind === 'lot' && !s.owned[cell(sel.c, sel.r)] ? sel : null;
  const inspect = x ? <StructurePanel key={x.id} x={x} /> : p ? <PersonPanel key={p.id} p={p} /> : land ? <>
    <h2>Forest and rubble</h2>
    <p>Developing this block clears it and lays roads around it, so you can build here and carry on to the blocks beyond.</p>
    {canBuyLand(s, land.c, land.r) ? <><button class="main" aria-disabled={s.cash < landCost(s, land.c, land.r)} onClick={() => { if (send({ type: 'buyLand', c: land.c, r: land.r }).ok) set({ tab: 'build', selection: { kind: 'lot', c: land.c, r: land.r } }); }}>Develop for {money(landCost(s, land.c, land.r))}</button>
      <p class="hint gap">Each block costs a little more than the last one in the same district.</p></>
      : <p class="status warn">Too far out for now. It has to touch a block that is already developed.</p>}
  </> : sel?.kind === 'district' && districtState(s, sel.id) !== 'open' ? <DistrictPanel id={sel.id} /> : null;
  const layer = ui.layer;
  return <aside class={`panel ${ui.sheet}`}>
    <Grip />
    <nav>{TABS.map(([id, label, icon]) => <button key={id} aria-current={!inspect && !layer && tab === id ? 'page' : undefined} onClick={() => set({ tab: id, selection: null, placing: null, sheet: ui.sheet !== 'closed' && !inspect && !layer && tab === id ? 'closed' : ui.sheet === 'full' ? 'full' : 'half' })}><i class="icon" aria-hidden="true">{icon}</i>{label}{id === 'trade' && s.orders.some((o) => !o.accepted) || id === 'bank' && isBehind(s) ? <i class="badge">!</i> : null}</button>)}</nav>
    <div class="body" key={layer ? `layer${layer.kind}${layer.line}${layer.stop}` : inspect ? `${sel!.kind}` : tab}>
      {layer ? <TransitPanel /> : inspect ? <><button class="link back" onClick={() => set({ selection: null, sheet: 'closed' })}>Close</button>{inspect}</>
        : sel && sel.kind === 'person' ? <><p>They have left town.</p><button onClick={() => set({ selection: null, sheet: 'closed' })}>Close</button></>
        : { build: Build, town: Town, people: People, trade: Trade, bank: Bank }[tab]()}
    </div>
  </aside>;
}
