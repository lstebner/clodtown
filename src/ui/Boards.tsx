/** The noticeboard, the crowd, the loading dock and the bank. They open over the map, and the town carries on behind them. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  ALL_GOODS, CARD, COMBOS, DAY, FAIR_PRICE, GOODS, HIGH_PRICE, MOD_NAMES, STRUCTURES,
  aName, classicPull, inventions, activeGoals, canBorrow, creditLimit, expectedVisitors, exportPrice, guideSteps, homesAndJobs, index, interestDue, interestOn, interestRate, isBehind, isDepot, levelProgress, lumberPrice, lumberRoom, modText, nextFair, outputOf, portOf, owed, perkTotals, ratingParts, saleLeft, saleQuote, visitorNews, xpParts,
  type Good,
} from '../sim';
import { goalLeft } from './theme';
import { GoodPic } from './goods';
import { DECKS, answer, deckOf } from './decks';
import { isPhone, send, set, ui, useUi, type Board } from './store';
import { Icon, Pawn, type IconName } from './icons';
import { Bar, Close, Coin, Count, News, Nudge, Pay, Row, Token, cap, money, openThing, plural, st } from './bits';
import { plansButton, toChoose } from './Plans';
import { stampsButton } from './Stamps';
import { LatestFeats, featsTitle } from './Achievements';
import { Dish } from './dishes';
import { bookButton } from './Inventions';
import { respond } from './Hand';

const Note = ({ title, tone = '', children }: { title: string; tone?: string; children: ComponentChildren }) => <section class={`slip-note ${tone}`}><h3>{title}</h3>{children}</section>;

function Buzz() {
  const s = st(), buzz = Object.entries(s.buzz).sort((a, b) => b[1].n - a[1].n).slice(0, 7);
  const go = (key: string) => { const a = respond(key); if (a) openThing('structure', a.place, { act: a.act }); };
  return buzz.length ? <div class="buzz">{buzz.map(([k, b]) => { const a = answer(s, k), card = a && 'card' in a ? a.card : null; return <button key={k} class={b.mood} onClick={() => go(k)}><span>{b.text}</span><em>{Math.round(b.n)}</em>{card && <i style={{ '--hue': DECKS[deckOf(card)].color }}>{STRUCTURES[card].name}</i>}</button>; })}</div> : <p class="hint">All quiet so far. Give them something to talk about!</p>;
}
function Town() {
  const s = st(), lv = levelProgress(s), days = s.history.slice(-14), top = Math.max(1, ...days.flatMap((d) => [d.in, d.out])), v = visitorNews(s), full = v.now >= v.limit;
  const held = [...new Set(s.taken)].filter((id) => !CARD[id].person).map((id) => ({ ...CARD[id], n: s.taken.filter((q) => q === id).length })), touring = guideSteps(s).some((q) => q.state !== 'done');
  return <div class="notes">
    <Note title={touring ? 'Getting started' : 'Goals'} tone="gold">{touring ? guideSteps(s).map((q) => <Row key={q.id} label={q.title}>{q.state === 'done' ? 'Done' : q.state === 'wait' ? 'Under way' : 'To do'}</Row>)
      : activeGoals(s).map((q) => { const { i, goal, now } = q; return <div class="goal" key={i}><b>{goal.text}</b><Coin>{money(goal.cash)}</Coin><Bar v={now} max={goal.target} /><small>{goalLeft(q)} to go</small></div>; })}</Note>
    {s.ideas?.pitch && <Note title={`${s.ideas.pitch.byName} has an idea`} tone="gold"><p>It's {aName(STRUCTURES[s.ideas.pitch.def].name)}. Want to see the plans?</p><div class="acts"><button class="main" onClick={() => set({ dialog: 'pitch' })}>Show me</button></div></Note>}
    <Note title={featsTitle()} tone="blue"><LatestFeats /></Note>
    <Note title="Word on the street" tone="pink"><Buzz /></Note>
    {!!s.ideas?.made.length && <Note title={`Invented in ${s.town}`} tone="green"><div class="specials">{inventions(s).selling.slice(0, 4).map((d) => <button key={d.id} onClick={() => set({ dialog: 'book', page: d.id })}><Dish d={d} size={38} /><span><b>{d.name}</b><small>{d.classic ? 'Town classic' : `by ${d.byName}`}</small></span><em class="fans"><Icon of="heart" size={15} />{Object.keys(d.fans).length}</em></button>)}</div>{bookButton()}</Note>}
    <Note title={`Level ${lv.level}`} tone="green">
      <Bar v={lv.now} max={lv.need} />
      <p><b>{(lv.need - lv.now).toLocaleString('en-US')} XP to level {lv.level + 1}.</b>{lv.unlocks.length ? ' It brings something new to build!' : ''}</p>
      <div class="acts">{s.offers.length > 0 && <button class="main" onClick={() => set({ dialog: 'cards' })}>Pick {s.offers.length > 1 ? `your ${s.offers.length} cards` : 'your card'}</button>}{toChoose() > 0 && plansButton()}{stampsButton()}</div>
      <details><summary>How the town earns XP</summary>{xpParts(s).map((p) => <Row key={p.label} label={<>{p.label}<small> {p.each}</small></>}>{p.value.toLocaleString('en-US')}</Row>)}</details>
    </Note>
    <Note title={`Town rating: ${Math.round(s.rating)}`} tone="blue">
      <Bar v={s.rating} />
      {ratingParts(s).map((p) => <Row key={p.label} label={p.label}>{Math.round(p.value)}{p.max ? ` of ${p.max}` : ''}</Row>)}
    </Note>
    <Note title={`Visitors: ${v.now} of ${v.limit}`}>
      <Bar v={v.now} max={v.limit} tone={full ? 'bad' : ''} />
      <p class="hint">{full ? 'Packed! Time for a hotel?' : 'Expected each day:'}</p>
      <Row label="By road">{Math.round(expectedVisitors(s))}</Row>
      {v.trains > 0 && <Row label="By train">{v.trains}</Row>}
      {v.flights > 0 && <Row label="By plane">{v.flights}</Row>}
      {v.ships > 0 && <Row label="By ship">{v.ships}</Row>}
      {v.rooms > 0 && <Row label="Hotel rooms taken">{v.booked} of {v.rooms}</Row>}
      {v.ads.map((c) => <Row key={c.id} label={c.name}>+{Math.round((c.draw - 1) * 100)}%</Row>)}
      {classicPull(s) > 1 && <Row label="Town classics">+{Math.round((classicPull(s) - 1) * 100)}%</Row>}
      {v.fair && <Row label={nextFair(s.time).fair.name}>+{Math.round((nextFair(s.time).fair.draw - 1) * 100)}%</Row>}
    </Note>
    <Note title="Money in and out, by day">
      {days.length > 0 && <div class="chart" role="img" aria-label={`Yesterday: ${money(days.at(-1)!.in)} in, ${money(days.at(-1)!.out)} out`}>{days.map((d) => <span key={d.day} title={`Day ${d.day + 1}: ${money(d.in)} in, ${money(d.out)} out`}><i class="in" style={{ height: `${(d.in / top) * 100}%` }} /><i class="out" style={{ height: `${(d.out / top) * 100}%` }} /></span>)}</div>}
      <p class="hint">{days.length ? <>Yesterday: <b class="key in">{money(days.at(-1)!.in)} in</b>, <b class="key out">{money(days.at(-1)!.out)} out</b></> : 'Check back after your first full day.'}</p>
      {s.sponsors?.map((q, i) => <p class="hint" key={i}>A sponsor pays {money(q.daily)} each midnight, {q.days > 1 ? `for ${q.days} more days` : 'one last time tonight'}.</p>)}
      <button onClick={() => set({ dialog: 'history' })}>Town stats and charts</button>
    </Note>
    <Note title={`Combos found: ${s.combos.length} of ${COMBOS.length}`}>
      {s.combos.map((id) => { const c = COMBOS.find((q) => q.id === id)!; return <Row key={id} label={c.name}>{STRUCTURES[c.a].name} + {STRUCTURES[c.b].name}</Row>; })}
      <p class="hint">Some places make great neighbours. Mix and match!</p>
    </Note>
    {held.length > 0 && <Note title="Perk cards" tone="gold">
      <div class="perks">{held.map((c) => <span key={c.id}><b>{c.name}{c.n > 1 ? ` x${c.n}` : ''}</b><small>{c.text}</small></span>)}</div>
      {perkTotals(s).map((q) => <Row key={q.key} label={MOD_NAMES[q.key]}>{modText(q.key, q.value)}</Row>)}
    </Note>}
    {!held.length && perkTotals(s).length > 0 && <Note title="Perks in total" tone="gold">{perkTotals(s).map((q) => <Row key={q.key} label={MOD_NAMES[q.key]}>{modText(q.key, q.value)}</Row>)}</Note>}
    <Note title="Town news" tone="plain"><News items={s.log.slice(0, 20)} /></Note>
  </div>;
}

function People() {
  const s = st(), all = index(s).people, res = all.filter((p) => p.kind === 'resident').sort((a, b) => a.happiness - b.happiness), vis = all.filter((p) => p.kind === 'visitor'), hj = homesAndJobs(s);
  const follow = () => { const out = all.filter((p) => p.at === null && p.doing !== 'drive'), pool = out.length ? out : all; if (pool.length) openThing('person', pool[Math.floor(Math.random() * pool.length)].id); };
  return <>
    <div class="tallies"><div><Icon of="home" size={34} /><b>{hj.beds}</b><small>free beds</small></div><div><Icon of="hammer" size={34} /><b>{hj.jobs}</b><small>open jobs</small></div><div><Pawn size={32} fill="#1b998b" /><b>{hj.idle}</b><small>out of work</small></div></div>
    <p class={`status ${hj.need ? 'warn' : 'good'}`}>{hj.text}</p>
    <div class="acts"><button class="main" onClick={follow}>Follow a random someone</button>{stampsButton()}</div>
    <section><h3>{plural(res.length, 'resident')}, least happy first</h3><div class="tokens big">{res.slice(0, 60).map((p) => <Token key={p.id} p={p} />)}</div></section>
    {vis.length > 0 && <section><h3>{plural(vis.length, 'visitor')}</h3><div class="tokens big">{vis.slice(0, 40).map((p) => <Token key={p.id} p={p} />)}</div></section>}
  </>;
}

/** One kind of good: what it fetches, whether it sells by itself, and how many to sell right now. */
function Crate({ g, held }: { g: Good; held: number }) {
  const s = st(), [want, setWant] = useState(0), m = s.market[g], name = GOODS[g].name, low = m < FAIR_PRICE, each = exportPrice(s, g), q = saleQuote(s, g, want), going = saleLeft(s, g), auto = !s.hold?.includes(g);
  // A tap past either end comes out at the other. Holding stops there, or it would be easy to overshoot.
  const now = useRef(0); now.current = q.qty;
  const tap = (by: number) => setWant(by > 0 ? (q.qty >= q.max ? 0 : q.qty + 1) : q.qty <= 0 ? q.max : q.qty - 1);
  const hold = (by: number) => { const to = Math.max(0, Math.min(q.max, now.current + by)), moved = to !== now.current; now.current = to; setWant(to); return moved && to > 0 && to < q.max; };
  return <div class="crate"><i><GoodPic of={g} size={38} /></i><b>{cap(name)}</b><strong>{held}</strong>
    <span class={m > HIGH_PRICE ? 'up' : low ? 'down' : ''}>${each.toFixed(2)}{m > HIGH_PRICE ? ', high' : low ? ', low' : ''}</span>
    <button class="auto" role="switch" aria-checked={auto} aria-label={`Auto-sell ${name}`} onClick={() => send({ type: 'autoSell', good: g, on: !auto })}>Auto-sell<i /></button>
    <div class="many"><Nudge label={`Sell fewer ${name}`} disabled={!q.max} tap={() => tap(-1)} hold={(n) => hold(-n)}>-</Nudge><output aria-label={`${name} to sell`}>{q.qty}</output><Nudge label={`Sell more ${name}`} disabled={!q.max} tap={() => tap(1)} hold={hold}>+</Nudge></div>
    <button class="sell main" disabled={!q.qty} aria-label={`Sell ${q.qty} ${name} for about ${money(q.pay)}`} onClick={() => { if (send({ type: 'sellGoods', good: g, qty: q.qty }).ok) setWant(0); }}>Sell{q.qty > 0 && <em>{money(q.pay)}</em>}</button>
    {going > 0 ? <button class="stop" aria-label={`${going} ${name} leaving. Stop the sale`} onClick={() => send({ type: 'stopSale', good: g })}>{going} leaving <u>Stop</u></button>
      : <small>{!auto ? 'Saving them up' : held <= s.keep[g] ? 'None to spare yet' : low ? 'Low price, waiting' : 'Selling the extras'}</small>}</div>;
}
/** What the other islands have, and how many of each the ships should keep this town stocked with. */
function Imports() {
  const s = st(), others = ui.game.towns.filter((q) => q !== s);
  if (!others.length) return null;
  const there = (g: Good) => Math.floor(others.reduce((n, q) => n + index(q).structures.reduce((k, x) => k + (isDepot(x) ? x.stock[g] ?? 0 : 0), 0), 0)), makes = new Set(others.flatMap((q) => index(q).structures.map(outputOf)));
  const rows = ALL_GOODS.filter((g) => s.shipIn?.[g] || there(g) > 0 || makes.has(g)), ask = (g: Good, n: number) => send({ type: 'setShipIn', good: g, qty: Math.max(0, n) });
  const bare = [s, ...others].filter((q) => !portOf(q)).map((q) => q.town);
  const asked = Object.keys(s.shipIn ?? {}).length;
  return <section class="imports"><details><summary>Ship in from {others.length > 1 ? 'the other islands' : others[0].town}{asked > 0 && <small>{plural(asked, 'good')} on the list</small>}</summary>
    {bare.length > 0 && <p class="status warn">{bare.length > 1 ? `Build a cargo port on ${others.length > 1 ? 'two' : 'both'} islands and goods can sail between them!` : `${bare[0]} needs a cargo port before anything can sail.`}</p>}
    {rows.length > 0 && <><p class="hint">How many should we keep in stock here?</p>
      <div class="keeps">{rows.map((g) => { const n = s.shipIn?.[g] ?? 0, name = GOODS[g].name; return <div key={g} class={n ? 'on' : ''}><GoodPic of={g} size={26} /><b>{cap(name)}<small>{there(g)} over there</small></b><div class="keep"><Nudge label={`Ship in less ${name}`} disabled={n <= 0} tap={() => ask(g, n - 1)} hold={(by) => { ask(g, (s.shipIn?.[g] ?? 0) - by); return (s.shipIn?.[g] ?? 0) > 0; }}>-</Nudge><Count value={n} label={`Ship in ${name}`} save={(k) => ask(g, k)} /><Nudge label={`Ship in more ${name}`} tap={() => ask(g, n + 1)} hold={(by) => ask(g, (s.shipIn?.[g] ?? 0) + by).ok}>+</Nudge></div></div>; })}</div></>}
  </details></section>;
}
function Trade() {
  const s = st(), ix = index(s), houses = ix.structures.filter(isDepot), makes = new Set(ix.structures.map(outputOf));
  const held = (g: Good) => Math.floor(houses.reduce((n, x) => n + (x.stock[g] ?? 0), 0)), waiting = (g: Good) => Math.floor(ix.structures.reduce((n, x) => n + (outputOf(x) === g ? x.stock[g] ?? 0 : 0), 0));
  const rows = ALL_GOODS.filter((g) => held(g) || makes.has(g)), each = lumberPrice(s), room = lumberRoom(s)?.room ?? 0;
  const keep = (g: Good, n: number) => send({ type: 'setKeep', good: g, keep: Math.max(0, n) });
  return <>
    <section><h3>Orders from other towns</h3>
      <div class="orders">{s.orders.map((o) => <div class="postcard" key={o.id}><GoodPic of={o.good} size={34} />
        <b>{o.town} wants {o.qty} {GOODS[o.good].name}{o.rail ? ', by train' : ''}</b><Coin>+{money(o.reward)}</Coin>
        <p>{plural(Math.max(1, Math.ceil((o.expires - s.time) / 1440)), 'day')} left. You've got {held(o.good)}{waiting(o.good) ? `, and ${waiting(o.good)} more waiting for a truck` : ''}.</p>
        {o.accepted ? <><Bar v={o.got} max={o.qty} /><small>{o.got} of {o.qty} sent</small></> : <div class="acts"><button class="main" onClick={() => send({ type: 'acceptOrder', id: o.id })}>Accept</button><button onClick={() => send({ type: 'declineOrder', id: o.id })}>No thanks</button></div>}
      </div>)}</div>
      {!s.orders.length && <p class="hint">No letters today.</p>}
    </section>
    <Imports />
    <section><h3>Lumber, {money(each)} each today</h3>
      <div class="stacks">{[12, 24, 48].map((n, i) => <button key={n} aria-disabled={room < n || s.cash < n * each} onClick={() => send({ type: 'buyLumber', qty: n })}><span class="logs" aria-hidden="true">{Array.from({ length: i + 2 }, (_, k) => <i key={k} />)}</span><b>{n}</b><Coin poor={s.cash < n * each}>{money(n * each)}</Coin></button>)}</div>
      <p class="hint">You've got {held('lumber')}.{s.market.lumber < 0.92 ? ' Cheap today, so stock up!' : s.market.lumber > 1.08 ? ' Ouch, pricey today.' : ''}{houses.length > 0 && room < 12 ? ' Your warehouses are full, though.' : ''}</p>
    </section>
    {houses.length ? rows.length > 0 && <section><h3>In the warehouse</h3>
      <div class="crates">{rows.map((g) => <Crate key={g} g={g} held={held(g)} />)}</div>
      {room < 24 && rows.some((g) => s.hold?.includes(g) && held(g) > 0) && <p class="status warn">It's getting tight in there. Sell something you're saving, or build another warehouse.</p>}
      <details><summary>How much to keep for the town</summary><div class="keeps">{rows.map((g) => { const n = s.keep[g], name = GOODS[g].name; return <div key={g}><GoodPic of={g} size={26} /><b>{cap(name)}</b><div class="keep"><Nudge label={`Keep less ${name}`} disabled={n <= 0} tap={() => keep(g, n - 1)} hold={(by) => { keep(g, s.keep[g] - by); return s.keep[g] > 0; }}>-</Nudge><Count value={n} label={`Keep ${name}`} save={(k) => keep(g, k)} /><Nudge label={`Keep more ${name}`} tap={() => keep(g, n + 1)} hold={(by) => { keep(g, s.keep[g] + by); return s.keep[g] < 9999; }}>+</Nudge></div></div>; })}</div></details>
    </section> : <p class="status warn">Build a warehouse and you can start trading with other towns.</p>}
  </>;
}

/** Five even bands, from worst to best. */
const BANDS = [['Bad', '#c9402f'], ['Poor', '#e5853a'], ['Fair', '#f0c244'], ['Good', '#9cc255'], ['Excellent', '#3f9a58']];
/** A half circle with a needle, like the ones real credit scores come on. */
function CreditDial({ credit }: { credit: number }) {
  const word = BANDS[Math.min(4, Math.floor(credit / 20))][0];
  const at = (v: number) => { const t = Math.PI * (1 - v / 100); return `${(125 + 94 * Math.cos(t)).toFixed(1)} ${(112 - 94 * Math.sin(t)).toFixed(1)}`; };
  return <div class="credit" role="img" aria-label={`Credit score: ${word}, ${credit} of 100`}>
    <svg viewBox="0 0 250 142" width="250" height="142" aria-hidden="true">
      {BANDS.map(([name, colour], i) => <path key={name} d={`M${at(i * 20 + (i ? 0.7 : 0))}A94 94 0 0 1 ${at(i * 20 + (i < 4 ? 19.3 : 20))}`} fill="none" stroke={colour} stroke-width={name === word ? 30 : 20} />)}
      <g class="needle" style={{ transform: `rotate(${credit * 1.8 - 90}deg)` }}><path d="M119 112L123.5 34h3L131 112z" /><circle cx="125" cy="112" r="11" /></g>
      <text x="31" y="138" text-anchor="middle">{BANDS[0][0]}</text><text x="219" y="138" text-anchor="middle">{BANDS[4][0]}</text>
    </svg>
    <b>{word}</b><small>Credit score, {credit} of 100</small>
  </div>;
}
const percent = (v: number) => `${+(v * 100).toFixed(1)}%`;
function Bank() {
  const s = st(), { credit, due } = s.bank, debt = owed(s), most = canBorrow(s), late = isBehind(s), days = Math.ceil((due - s.time) / DAY);
  // Everything it would lend, as a round number, next to the usual sizes.
  const top = Math.floor(most / 100) * 100, sizes = [...new Set([500, 1000, 2500, 5000, 10000, top])].filter((n) => n && n <= Math.max(top, 1000)).sort((a, b) => a - b);
  return <>
    <div class="standing"><CreditDial credit={credit} />
      <div class="tallies"><div><b>{money(debt)}</b><small>owed</small></div><div><b>{percent(interestRate(s))}</b><small>interest</small></div><div><b>{money(creditLimit(s))}</b><small>most you can owe</small></div></div></div>
    <p class="hint">Paying off loans early boosts your credit score and gets you better interest rates. Interest accrues daily at midnight.</p>
    {debt > 0 && <section><h3>Pay it back</h3>
      {late ? <p class="status warn">Your loan is overdue. Your credit score drops every day until it's paid.</p> : <p><b>Due in {plural(days, 'day')}.</b> Tonight's interest: {money(interestDue(s))}.</p>}
      <div class="acts">{[500, 1000, 2500, 5000, 10000].filter((n) => n < debt && n <= s.cash).slice(-2).map((n) => <Pay key={n} cost={n} go={() => send({ type: 'repay', amount: n })}>Pay</Pay>)}<Pay cost={debt} go={() => send({ type: 'repay', amount: debt })}>Pay it all</Pay></div></section>}
    {!late && <section><h3>Borrow{debt > 0 ? ' more' : ''}</h3><div class="bills">{sizes.map((n) => <button key={n} aria-disabled={n > most} onClick={() => send({ type: 'borrow', amount: n })}><b>+{money(n)}</b><span>{n > most ? 'Over your limit for now' : `Adds ${money(interestOn(s, debt + n) - interestOn(s, debt))} a day in interest`}</span></button>)}</div></section>}
  </>;
}

const BOARDS: Record<Board, [() => ComponentChildren, string, IconName]> = { town: [Town, 'Noticeboard', 'town'], people: [People, 'People', 'people'], trade: [Trade, 'Trade', 'trade'], bank: [Bank, 'The bank', 'bank'] };
export function BoardPanel() {
  const s = useUi().game.state, id = ui.board!, [Body, title, icon] = BOARDS[id], box = useRef<HTMLDivElement>(null);
  // The button that opened it gets the focus back.
  useEffect(() => { const from = document.activeElement as HTMLElement | null; box.current?.focus({ preventScroll: true }); return () => { if (!ui.dialog && from?.isConnected) from.focus({ preventScroll: true }); }; }, []);
  return <div class={`board ${id}`} role="region" aria-label={title} tabIndex={-1} ref={box}>
    <header><Icon of={icon} size={28} /><h2>{id === 'town' ? s.town : title}</h2>{id === 'town' && isPhone() && <button class="x" aria-label="Town menu" onClick={() => set({ dialog: 'menu' })}><Icon of="menu" size={18} /></button>}<Close go={() => set({ board: null })} /></header>
    <div class="board-body"><Body /></div>
  </div>;
}
