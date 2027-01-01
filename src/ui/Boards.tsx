/** The noticeboard, the crowd, the loading dock and the bank. They open over the map, and the town carries on behind them. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  ALL_GOODS, CARD, COMBOS, FAIR_PRICE, GOODS, LOAN_DAYS, MOD_NAMES, STRUCTURES, XP,
  activeGoals, canBorrow, creditLimit, expectedVisitors, exportPrice, guideSteps, homesAndJobs, index, isBehind, isDepot, levelProgress, lumberPrice, lumberRoom, modText, nextFair, outputOf, owed, perkTotals, ratingParts, repayment, saleLeft, saleQuote, visitorNews, xpParts,
  type Good,
} from '../sim';
import { goalCount, goalLeft } from './theme';
import { GoodPic } from './goods';
import { DECKS, answer, deckOf } from './decks';
import { isPhone, send, set, ui, useUi, type Board } from './store';
import { Icon, Pawn, type IconName } from './icons';
import { Bar, Close, Coin, News, Nudge, Pay, Row, Token, cap, money, openThing, plural, st } from './bits';
import { moreToCome, plansButton, toChoose } from './Plans';
import { stampsButton } from './Stamps';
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
      : activeGoals(s).map((q) => { const { i, goal, now } = q; return <div class="goal" key={i}><b>{goal.text}</b><Coin>{money(goal.cash)}</Coin><Bar v={now} max={goal.target} /><small>{goalCount(q)} down, {goalLeft(q)} to go. Plus {XP.goal} XP!</small></div>; })}</Note>
    <Note title="Word on the street" tone="pink"><Buzz /></Note>
    <Note title={`Level ${lv.level}`} tone="green">
      <Bar v={lv.now} max={lv.need} />
      <p><b>{(lv.need - lv.now).toLocaleString('en-US')} XP to level {lv.level + 1}.</b> Every level brings a card{moreToCome() ? ' and a blueprint' : ''}.{lv.unlocks.length ? ` Level ${lv.level + 1} also unlocks: ${lv.unlocks.map((u) => STRUCTURES[u].name).join(', ')}.` : ''}</p>
      <div class="acts">{s.offers.length > 0 && <button class="main" onClick={() => set({ dialog: 'cards' })}>Pick {s.offers.length > 1 ? `your ${s.offers.length} cards` : 'your card'}</button>}{toChoose() > 0 && plansButton()}{stampsButton()}</div>
      <details><summary>How the town earns XP</summary>{xpParts(s).map((p) => <Row key={p.label} label={<>{p.label}<small> {p.each}</small></>}>{p.value.toLocaleString('en-US')}</Row>)}</details>
    </Note>
    <Note title={`Town rating: ${Math.round(s.rating)}`} tone="blue">
      <Bar v={s.rating} />
      {ratingParts(s).map((p) => <Row key={p.label} label={p.label}>{Math.round(p.value)}{p.max ? ` of ${p.max}` : ''}</Row>)}
    </Note>
    <Note title={`Visitors: ${v.now} of ${v.limit}`}>
      <Bar v={v.now} max={v.limit} tone={full ? 'bad' : ''} />
      <p class="hint">{full ? 'Packed! Hotels, stations and airports make room for more.' : 'Who to expect each day, with this rating and weather:'}</p>
      <Row label="By road">{Math.round(expectedVisitors(s))}</Row>
      {v.trains > 0 && <Row label="By train">{v.trains}</Row>}
      {v.flights > 0 && <Row label="By plane">{v.flights}</Row>}
      {v.rooms > 0 && <Row label="Hotel rooms taken">{v.booked} of {v.rooms}</Row>}
      {v.ads.map((c) => <Row key={c.id} label={c.name}>+{Math.round((c.draw - 1) * 100)}%</Row>)}
      {v.fair && <Row label={nextFair(s.time).fair.name}>+{Math.round((nextFair(s.time).fair.draw - 1) * 100)}%</Row>}
    </Note>
    <Note title="Money in and out, by day">
      {days.length > 0 && <div class="chart" role="img" aria-label={`Yesterday: ${money(days.at(-1)!.in)} in, ${money(days.at(-1)!.out)} out`}>{days.map((d) => <span key={d.day} title={`Day ${d.day + 1}: ${money(d.in)} in, ${money(d.out)} out`}><i class="in" style={{ height: `${(d.in / top) * 100}%` }} /><i class="out" style={{ height: `${(d.out / top) * 100}%` }} /></span>)}</div>}
      <p class="hint">{days.length ? <>Yesterday: <b class="key in">{money(days.at(-1)!.in)} in</b>, <b class="key out">{money(days.at(-1)!.out)} out</b>. That includes building.</> : 'Check back after your first full day.'}</p>
      {s.sponsors?.map((q, i) => <p class="hint" key={i}>A sponsor pays {money(q.daily)} each midnight, {q.days > 1 ? `for ${q.days} more days` : 'one last time tonight'}.</p>)}
      <button onClick={() => set({ dialog: 'history' })}>Town stats and charts</button>
    </Note>
    <Note title={`Combos found: ${s.combos.length} of ${COMBOS.length}`}>
      {s.combos.map((id) => { const c = COMBOS.find((q) => q.id === id)!; return <Row key={id} label={c.name}>{STRUCTURES[c.a].name} + {STRUCTURES[c.b].name}</Row>; })}
      <p class="hint">Some places are better side by side. Mix and match to find them all!</p>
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
    <span class={m > 1.08 ? 'up' : low ? 'down' : ''}>${each.toFixed(2)}{m > 1.08 ? ', high' : low ? ', low' : ''}</span>
    <button class="auto" role="switch" aria-checked={auto} aria-label={`Auto-sell ${name}`} onClick={() => send({ type: 'autoSell', good: g, on: !auto })}>Auto-sell<i /></button>
    <div class="many"><Nudge label={`Sell fewer ${name}`} disabled={!q.max} tap={() => tap(-1)} hold={(n) => hold(-n)}>-</Nudge><output aria-label={`${name} to sell`}>{q.qty}</output><Nudge label={`Sell more ${name}`} disabled={!q.max} tap={() => tap(1)} hold={hold}>+</Nudge></div>
    <button class="sell main" disabled={!q.qty} aria-label={`Sell ${q.qty} ${name} for about ${money(q.pay)}`} onClick={() => { if (send({ type: 'sellGoods', good: g, qty: q.qty }).ok) setWant(0); }}>Sell{q.qty > 0 && <em>{money(q.pay)}</em>}</button>
    {going > 0 ? <button class="stop" aria-label={`${going} ${name} leaving. Stop the sale`} onClick={() => send({ type: 'stopSale', good: g })}>{going} leaving <u>Stop</u></button>
      : <small>{!auto ? 'Saving them up' : held <= s.keep[g] ? 'None to spare yet' : low ? 'Low price, waiting' : 'Selling the extras'}</small>}</div>;
}
function Trade() {
  const s = st(), ix = index(s), houses = ix.structures.filter(isDepot), makes = new Set(ix.structures.map(outputOf));
  const held = (g: Good) => Math.floor(houses.reduce((n, x) => n + (x.stock[g] ?? 0), 0)), waiting = (g: Good) => Math.floor(ix.structures.reduce((n, x) => n + (outputOf(x) === g ? x.stock[g] ?? 0 : 0), 0));
  const rows = ALL_GOODS.filter((g) => held(g) || makes.has(g)), each = lumberPrice(s), room = lumberRoom(s)?.room ?? 0;
  const keep = (g: Good, n: number) => send({ type: 'setKeep', good: g, keep: Math.max(0, n) });
  return <>
    <section><h3>Orders from other towns</h3>
      <div class="orders">{s.orders.map((o) => <div class="postcard" key={o.id}><GoodPic of={o.good} size={34} />
        <b>{o.town} wants {o.qty} {GOODS[o.good].name}{o.rail ? ', by train' : ''}</b><Coin>{money(o.reward)}</Coin>
        <p>That's a bonus on top of the market price. {plural(Math.max(1, Math.ceil((o.expires - s.time) / 1440)), 'day')} left. You've got {held(o.good)}{waiting(o.good) ? `, and ${waiting(o.good)} more waiting for a truck` : ''}.</p>
        {o.accepted ? <><Bar v={o.got} max={o.qty} /><small>{o.got} of {o.qty} sent</small></> : <div class="acts"><button class="main" onClick={() => send({ type: 'acceptOrder', id: o.id })}>You got it!</button><button onClick={() => send({ type: 'declineOrder', id: o.id })}>No thanks</button></div>}
      </div>)}</div>
      {!s.orders.length && <p class="hint">No letters today. Other towns write in the mornings, once you have goods to sell.</p>}
    </section>
    <section><h3>Lumber, {money(each)} each today</h3>
      <div class="stacks">{[12, 24, 48].map((n, i) => <button key={n} aria-disabled={room < n || s.cash < n * each} onClick={() => send({ type: 'buyLumber', qty: n })}><span class="logs" aria-hidden="true">{Array.from({ length: i + 2 }, (_, k) => <i key={k} />)}</span><b>{n}</b><Coin poor={s.cash < n * each}>{money(n * each)}</Coin></button>)}</div>
      <p class="hint">You've got {held('lumber')}. Building uses that up first, then buys the rest at today's price. {s.market.lumber < 0.92 ? 'Cheap today, so stock up!' : s.market.lumber > 1.08 ? 'Ouch, pricey today.' : 'The price drifts from day to day.'}{houses.length > 0 && room < 12 ? ' No room for more, though. Your warehouses are full.' : ''}</p>
    </section>
    {houses.length ? rows.length > 0 && <section><h3>In the warehouse</h3>
      <div class="crates">{rows.map((g) => <Crate key={g} g={g} held={held(g)} />)}</div>
      <p class="hint">Auto-sell ships your extras when the price is decent and waits when it's low. Want cash now? Pick how many and hit Sell. Dump a huge pile, though, and the price drops for a few days.</p>
      {room < 24 && rows.some((g) => s.hold?.includes(g) && held(g) > 0) && <p class="status warn">It's getting tight in there. Sell something you're saving, or build another warehouse.</p>}
      <details><summary>How much to keep for the town</summary><p class="hint">Auto-sell leaves this many behind for your shops, factories and building sites.</p>
        <div class="keeps">{rows.map((g) => { const n = s.keep[g], name = GOODS[g].name; return <div key={g}><GoodPic of={g} size={26} /><b>{cap(name)}</b><div class="keep"><Nudge label={`Keep less ${name}`} disabled={n <= 0} tap={() => keep(g, n - 1)} hold={(by) => { keep(g, s.keep[g] - by); return s.keep[g] > 0; }}>-</Nudge><input type="number" min={0} value={n} aria-label={`Keep ${name}`} onChange={(e) => keep(g, Number(e.currentTarget.value) || 0)} /><Nudge label={`Keep more ${name}`} tap={() => keep(g, n + 1)} hold={(by) => { keep(g, s.keep[g] + by); return s.keep[g] < 9999; }}>+</Nudge></div></div>; })}</div></details>
    </section> : <p class="status warn">Build a warehouse and you can start trading with other towns.</p>}
  </>;
}

function Bank() {
  const s = st(), debt = owed(s), limit = creditLimit(s), most = canBorrow(s);
  return <>
    <div class="tallies"><div><b>{money(s.cash)}</b><small>in the treasury</small></div><div><b>{money(debt)}</b><small>owed. You can go up to {money(limit)}</small></div></div>
    <Bar v={debt} max={limit} />
    <p class="hint">A bigger, happier town can borrow more. Miss a payment and it just rolls over, no extra fee. The bank never takes your last $100.</p>
    {isBehind(s) && <p class="status warn">You're behind on payments. No more loans until you catch up.</p>}
    <section><h3>Borrow</h3><div class="bills">{[500, 1000, 2500, 5000].map((n) => <button key={n} aria-disabled={n > most} onClick={() => send({ type: 'borrow', amount: n })}><b>{money(n)}</b><span>{money(Math.ceil(repayment(n) / LOAN_DAYS))} a day for {LOAN_DAYS} days, {money(repayment(n))} in all</span></button>)}</div></section>
    {s.loans.length > 0 && <section><h3>Your loans</h3><div class="orders">{s.loans.map((l) => <div class="iou" key={l.id}><b>{money(l.left)} left of {money(repayment(l.amount))}</b><Bar v={repayment(l.amount) - l.left} max={repayment(l.amount)} />
      <p>{money(Math.min(l.left, l.daily))} comes out every midnight.{l.behind > 0 ? ` ${money(l.behind)} overdue.` : ''}</p><Pay cost={l.left} go={() => send({ type: 'repay', id: l.id })}>Pay it off</Pay></div>)}</div></section>}
  </>;
}

const BOARDS: Record<Board, [() => ComponentChildren, string, IconName]> = { town: [Town, 'Noticeboard', 'town'], people: [People, 'People', 'people'], trade: [Trade, 'Trade', 'trade'], bank: [Bank, 'The bank', 'price'] };
export function BoardPanel() {
  const s = useUi().game.state, id = ui.board!, [Body, title, icon] = BOARDS[id], box = useRef<HTMLDivElement>(null);
  // The button that opened it gets the focus back.
  useEffect(() => { const from = document.activeElement as HTMLElement | null; box.current?.focus({ preventScroll: true }); return () => { if (!ui.dialog && from?.isConnected) from.focus({ preventScroll: true }); }; }, []);
  return <div class={`board ${id}`} role="region" aria-label={title} tabIndex={-1} ref={box}>
    <header><Icon of={icon} size={28} /><h2>{id === 'town' ? s.town : title}</h2>{id === 'town' && isPhone() && <button class="x" aria-label="Town menu" onClick={() => set({ dialog: 'menu' })}><Icon of="menu" size={18} /></button>}<Close go={() => set({ board: null })} /></header>
    <div class="board-body"><Body /></div>
  </div>;
}
