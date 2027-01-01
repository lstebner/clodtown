/** What residents have come up with: the recipe book, what a shop sells that nobody else thought of, and the plans they bring to the player. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { GOODS, STRUCTURES, calendar, inStock, ingredientsOf, inventions, quote, specialsAt, type Invention, type Structure } from '../sim';
import { Picture } from './Paper';
import { artFor } from './theme';
import { Dish } from './dishes';
import { send, set, showCard, toast, ui } from './store';
import { Icon } from './icons';
import { Coin, Face, Link, NameField, cap, money, openThing, plural, st } from './bits';

const fans = (d: Invention) => Object.keys(d.fans).length;
const openBook = (page: number | null = null) => set({ dialog: 'book', page });
const day = (t: number) => { const c = calendar(t); return `${c.month.slice(0, 3)} ${c.day}`; };
export const bookButton = () => { const n = st().ideas?.made.length ?? 0; return n > 0 && <button onClick={() => openBook()}>The recipe book</button>; };

/** The story of one invention, and a place to give it a better name. */
function Story({ d }: { d: Invention }) {
  const s = st(), at = Object.keys(d.menus).map(Number).filter((id) => s.structures[id]), from = s.ideas!.made.find((q) => q.id === d.from), to = s.ideas!.made.filter((q) => q.from === d.id);
  const open = (id: number) => { set({ dialog: null }); openThing('structure', id, { act: 'look' }); }, page = (q: Invention) => <button class="link" key={q.id} onClick={() => set({ page: q.id })}>{q.name}</button>;
  return <div class="story">
    {!d.flop && <NameField value={d.name} max={34} label="Name" save={(name) => send({ type: 'renameInvention', id: d.id, name })} />}
    <p>{s.people[d.by] ? <button class="link" onClick={() => { set({ dialog: null }); openThing('person', d.by); }}>{d.byName}</button> : <b>{d.byName} </b>}{d.why}. {d.flop ? `The tasting was on ${day(d.born)}. Nobody talks about it.` : `That was on ${day(d.born)}.`}</p>
    <p class="hint">{cap(ingredientsOf(d).map((g) => GOODS[g].name).join(', '))}</p>
    {at.length > 0 && <p>Sold at {at.map((id) => <button class="link" key={id} onClick={() => open(id)}>{s.structures[id].name}</button>)}</p>}
    {from && !from.flop && <p>Inspired by {page(from)}</p>}
    {to.length > 0 && <p>Led to {to.map(page)}</p>}
  </div>;
}
function Entry({ d }: { d: Invention }) {
  const on = ui.page === d.id, ref = useRef<HTMLLIElement>(null), n = fans(d);
  useEffect(() => { if (on) ref.current?.scrollIntoView({ block: 'nearest' }); }, [on]);
  return <li ref={ref} class={`${on ? 'on' : ''} ${d.classic ? 'classic' : ''}`}>
    <button aria-expanded={on} onClick={() => set({ page: on ? null : d.id })}><Dish d={d} size={44} /><span><b>{d.name}</b><small>{d.byName}{d.classic ? ', town classic' : ''}</small></span>
      {d.flop ? null : d.gone ? <em>{plural(d.orders, 'sold', 'sold')}</em> : <em class="fans"><Icon of="heart" size={15} />{n}</em>}</button>
    {on && <Story d={d} />}
  </li>;
}
export function Book({ close }: { close: () => void }) {
  const s = st(), { selling, past, flops } = inventions(s), places = (s.ideas?.pitched ?? []).filter((q) => q.yes), shelf = (title: string, all: Invention[]) => all.length > 0 && <section><h3>{title}</h3><ul class="recipes">{all.map((d) => <Entry key={d.id} d={d} />)}</ul></section>;
  return <>
    <h2>Invented in {s.town}</h2>
    {shelf('On sale now', selling)}
    {places.length > 0 && <section><h3>Places</h3><ul class="recipes places">{places.map((q) => <li key={q.def}><button onClick={() => { close(); showCard(q.def); }}><Picture def={q.def}><pre aria-hidden="true">{artFor(q.def)}</pre></Picture><span><b>{STRUCTURES[q.def].name}</b><small>{q.by}</small></span></button></li>)}</ul></section>}
    {shelf('Gone, but not forgotten', past)}
    {shelf('Best forgotten', flops)}
    <div class="foot"><button class="main" autofocus onClick={close}>Done</button></div>
  </>;
}

/** What a shop sells that somebody in town thought up, and whether anyone is busy thinking up another. */
export function Specials({ x }: { x: Structure }) {
  const s = st(), all = specialsAt(s, x), q = s.ideas?.project, who = q?.at === x.id ? s.people[q.by] : undefined;
  return <>
    {who && <p class="idea-line"><Icon of="idea" size={20} /><span><Link kind="person" id={who.id} />is working on an idea here</span></p>}
    {all.length > 0 && <div class="specials">{all.map((d) => { const out = ingredientsOf(d).find((g) => (x.stock[g] ?? 0) < 1); return <button key={d.id} onClick={() => openBook(d.id)}><Dish d={d} size={38} /><span><b>{d.name}</b><small>{!inStock(x, d) && out ? `Waiting for ${GOODS[out].name}` : d.classic ? 'Town classic' : `by ${d.byName}`}</small></span><em class="fans"><Icon of="heart" size={15} />{fans(d)}</em></button>; })}</div>}
  </>;
}

/** What one person has invented, and what they can't get enough of. */
export function Claims({ id }: { id: number }) {
  const all = st().ideas?.made ?? [], own = all.filter((d) => d.by === id && !d.flop), best = all.filter((d) => d.fans[id]).sort((a, b) => b.fans[id] - a.fans[id])[0], link = (d: Invention) => <button class="link" key={d.id} onClick={() => openBook(d.id)}>{d.name}</button>;
  return <>{own.length > 0 && <div class="row tall"><span>Invented</span><em>{own.map(link)}</em></div>}{best && <div class="row tall"><span>Favourite</span><em>{link(best)}</em></div>}</>;
}

/** Somebody with plans for a place nobody has seen before. The player can say yes or no. */
export function Pitched({ close }: { close: () => void }) {
  const s = st(), q = s.ideas?.pitch, [asked] = useState(q), p = asked && s.people[asked.by];
  useEffect(() => { if (!q) close(); }, [!q]);
  if (!q) return null;
  const d = STRUCTURES[q.def], { cost } = quote(s, d.id), yes = () => { if (!send({ type: 'answerPitch', yes: true }).ok) return; close(); if (cost <= s.cash) set({ placing: d.id }); else { showCard(d.id); toast(`The ${d.name} is all yours, once you have ${money(cost)}.`, 'good'); } };
  return <>
    <h2>{q.byName} has an idea</h2>
    <div class="sketch"><Picture def={d.id}><pre aria-hidden="true">{artFor(d.id)}</pre></Picture><b>{d.name}</b><Coin poor={cost > s.cash}>{money(cost)}</Coin></div>
    <p class="says">{p && <Face p={p} />}<span>{q.why}</span></p>
    <div class="acts"><button class="main" onClick={yes}>Love it. Let's build one!</button><button onClick={() => { send({ type: 'answerPitch', yes: false }); close(); }}>Not for us</button></div>
    <button class="quiet" onClick={close}>Let me think about it</button>
  </>;
}
