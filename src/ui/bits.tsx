/** Small pieces that every screen is made from: words for money and time, coins, bars, faces and links. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { SPEEDS, TICKS_PER_SECOND, activityOf, calendar, crews, lumberGap, type Mood, type Person, type Quote, type Structure } from '../sim';
import { shirt } from './theme';
import { send, set, ui } from './store';
import { lookAt } from './Map';
import { Icon, Mug } from './icons';
import { Portrait, notableColour } from './notables';

export const st = () => ui.game.state;
export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const signed = (n: number) => `${n >= 0 ? '+' : '-'}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
export const stamp = (t: number) => { const c = calendar(t); return `${c.month.slice(0, 3)} ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}`; };
/** Real minutes at normal speed, as things stand. */
export const timeText = (min: number) => { const real = min / (TICKS_PER_SECOND * SPEEDS[0]) / 60; return real < 0.75 ? 'under a minute' : `about ${Math.round(real)} min`; };
export const lumberText = (q: Quote) => q.wait ? `${q.own ? `Uses ${q.own} of your lumber, then waits` : 'Waits'} for ${q.wait} more` : !q.buy ? `Uses ${q.lumber} of your lumber` : q.own ? `Uses ${q.own} of your lumber, buys ${q.buy} for ${money(q.buyCost)}` : `Includes ${money(q.buyCost)} for ${q.buy} lumber`;

/** Shows a person or a building, bringing it into view. */
export function openThing(kind: 'structure' | 'person', id: number, patch: Partial<typeof ui> = {}) {
  set({ selection: { kind, id }, ...patch });
  const s = st(), x = s.structures[kind === 'structure' ? id : s.people[id]?.at ?? 0];
  const at = x ? { x: x.c + 0.5, y: x.r + 0.5 } : s.people[id]?.pos;
  if (at) lookAt(at);
}

export const Bar = ({ v, max = 100, tone = '' }: { v: number; max?: number; tone?: string }) =>
  <span class={`bar ${tone}`}><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` }} /></span>;
export const Section = ({ title, children }: { title: string; children: ComponentChildren }) => <section><h3>{title}</h3>{children}</section>;
export const Row = ({ label, children }: { label: ComponentChildren; children: ComponentChildren }) => <div class="row"><span>{label}</span><em>{children}</em></div>;
export const Coin = ({ children, poor }: { children: ComponentChildren; poor?: boolean }) => <span class={`coin ${poor ? 'poor' : ''}`}>{children}</span>;
/** A button that spends money, with the price on a coin. It can still be pressed without enough, to hear what is missing. */
export const Pay = ({ cost, children, go, off }: { cost: number; children: ComponentChildren; go: () => void; off?: boolean }) => <button class="pay" aria-disabled={off || st().cash < cost} onClick={go}><span>{children}</span><Coin poor={st().cash < cost}>{money(cost)}</Coin></button>;
/** A number to type over. Boards redraw while the town carries on, so what is being typed is kept here until it is done. */
export function Count({ value, label, save }: { value: number; label: string; save: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input type="number" min={0} value={typed ?? value} aria-label={label} onInput={(e) => setTyped(e.currentTarget.value)} onChange={(e) => { save(Math.max(0, Math.round(Number(e.currentTarget.value)) || 0)); setTyped(null); }} onBlur={() => setTyped(null)} />;
}
export const Close = ({ go, label = 'Close' }: { go: () => void; label?: string }) => <button class="x" aria-label={label} title={label} onClick={go}><Icon of="close" size={16} /></button>;
export const Link = ({ kind, id }: { kind: 'structure' | 'person'; id: number | null }) => {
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
export function NameField({ value, save, label, max = 24 }: { value: string; save: (v: string) => void; label: string; max?: number }) {
  return <input class="name" key={value} defaultValue={value} maxLength={max} aria-label={label}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    onBlur={(e) => { if (e.currentTarget.value !== value) save(e.currentTarget.value); }} />;
}

/** Whether a site short of lumber buys it or waits. One choice for the whole town. */
export function LumberChoice() {
  const wait = !!st().waitLumber, pick = (v: boolean) => send({ type: 'setWaitLumber', wait: v });
  return <div class="choice"><span>If short of lumber</span><div class="seg" role="group" aria-label="If short of lumber">
    <button aria-pressed={!wait} onClick={() => pick(false)}>Import</button><button aria-pressed={wait} onClick={() => pick(true)}>Wait</button></div></div>;
}
/** Buttons for a site that is held up. */
export function SiteButtons({ x }: { x: Structure }) {
  const s = st(), gap = lumberGap(s, x), held = crews(s).waiting.includes(x);
  return <>{gap.qty > 0 && <Pay cost={gap.cost} go={() => send({ type: 'importLumber', id: x.id })}>Import {gap.qty} lumber</Pay>}
    {held && <button onClick={() => send({ type: 'buildFirst', id: x.id })}>Put it first in line</button>}</>;
}
export function crewText() {
  const { limit, active, waiting } = crews(st());
  return active.length ? `${active.length} of ${limit} crews hard at work${waiting.length ? `, ${plural(waiting.length, 'site')} waiting` : ''}.` : '';
}

export const Face = ({ p }: { p: Person }) => <i class="face">{p.star ? <i class="notable" style={{ '--c': notableColour(p.star) }}><Portrait id={p.star} /></i> : <Mug happy={p.happiness} color={shirt(p)} visitor={p.kind === 'visitor'} />}</i>;
export const moodWord = (n: number) => (n > 80 ? 'Overjoyed' : n > 62 ? 'Happy' : n > 45 ? 'Getting by' : n > 28 ? 'Unhappy' : 'Miserable');
/** One person, as a token to press. */
export const Token = ({ p, small }: { p: Person; small?: boolean }) => <button class="token" onClick={() => openThing('person', p.id)} title={activityOf(st(), p)} aria-label={`${p.name}, ${moodWord(p.happiness).toLowerCase()}. ${activityOf(st(), p)}`}><Face p={p} /><span><b>{p.name}</b>{!small && <small>{activityOf(st(), p)}</small>}</span></button>;
export const News = ({ items }: { items: { t: number; text: string; mood: Mood }[] }) => <ul class="news">{items.map((l, i) => <li key={`${l.t}-${i}`} class={l.mood}><time>{stamp(l.t)}</time>{l.text}</li>)}</ul>;

/** A plus or minus button. A tap is one step. Holding it down keeps going, faster and faster, until `hold` says there is no further to go. */
export function Nudge({ label, disabled, tap, hold, children }: { label: string; disabled?: boolean; tap: () => void; hold: (by: number) => boolean; children: ComponentChildren }) {
  const timer = useRef(0), held = useRef(false), latest = useRef(hold); latest.current = hold;
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const start = (e: PointerEvent) => {
    if (e.button) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId); held.current = false; stop();
    // The first step waits for the release, so that scrolling past with a thumb changes nothing.
    let n = 0; const next = () => { held.current = true; if (latest.current(1 + Math.floor((n++ / 10) ** 2))) timer.current = window.setTimeout(next, 60); };
    timer.current = window.setTimeout(next, 350);
  };
  return <button class="nudge" aria-label={label} disabled={disabled} onPointerDown={start} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onContextMenu={(e) => e.preventDefault()}
    onClick={(e) => { stop(); if (!held.current || !e.detail) tap(); held.current = false; }}>{children}</button>;
}
