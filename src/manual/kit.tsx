/** The pieces every page is made from. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ART } from '../ui/theme';
import { Icon, Pawn, type IconName } from '../ui/icons';
import { breakSeal, type Known } from './seals';
import type { Shot } from './pictures';
import marks from './shots/marks.json';

export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const num = (n: number) => n.toLocaleString('en-US');
export const pct = (share: number) => `${Math.round(share * 100)}%`;
/** How much more than 1 a multiplier is. */
export const more = (times: number) => pct(times - 1);
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
export const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const word = (n: number) => WORDS[n] ?? num(n);
/** Minutes in the game, as a clock in the game would count them. */
export const gameTime = (min: number) => (min < 60 ? `${min} min` : min < 1440 * 2 ? `${Math.round(min / 60)} hours` : `${+(min / 1440).toFixed(1)} days`);

export const PARTS = {
  start: { name: 'Getting started', color: '#b8443b', icon: 'town' },
  build: { name: 'Building', color: '#b45513', icon: 'hammer' },
  people: { name: 'People', color: '#177a62', icon: 'people' },
  goods: { name: 'Goods', color: '#3f7c28', icon: 'trade' },
  money: { name: 'Money', color: '#85601a', icon: 'bank' },
  grow: { name: 'Growing', color: '#7049ab', icon: 'star' },
  events: { name: 'Happenings', color: '#37679a', icon: 'mood' },
  guide: { name: 'Building guide', color: '#a8325c', icon: 'home' },
  sealed: { name: 'Sealed section', color: '#45464f', icon: 'look' },
  back: { name: 'At the back', color: '#2c5d94', icon: 'diary' },
} as const satisfies Record<string, { name: string; color: string; icon: IconName }>;
export type PartId = keyof typeof PARTS;

export interface PageDef {
  /** For links to it. */
  id: string; part: PartId; title: string; body: () => ComponentChildren;
  /** No heading or page number: the covers. */
  bare?: boolean;
  /** Carries on from the page before, so the contents leave it out. */
  more?: boolean;
  /** Whether the reader's towns know enough to see it. Without this it is open to everyone. */
  when?: (k: Known) => boolean;
  color?: string;
}
/** Every page, in order. Filled in by book.ts, so that pages can point to each other. */
let pages: PageDef[] = [];
export const bind = (all: PageDef[]) => { pages = all; };
export const allPages = () => pages;
export const pageOf = (id: string) => { const i = pages.findIndex((p) => p.id === id); if (i < 0) throw new Error(`The manual has no page called ${id}`); return i + 1; };
/** "page 31", and pressing it goes there. */
export const See = ({ to }: { to: string }) => <a class="see" href={`#${to}`}>page {pageOf(to)}</a>;

export const Tip = ({ title = 'Hint!', children }: { title?: string; children: ComponentChildren }) => <aside class="tip"><Pawn size={30} fill="#c9544a" /><div><b>{title}</b>{children}</div></aside>;
export const Note = ({ children }: { children: ComponentChildren }) => <aside class="caution"><b>Note</b><div>{children}</div></aside>;
export const H = ({ children }: { children: ComponentChildren }) => <h3>{children}</h3>;
export const Key = ({ children }: { children: ComponentChildren }) => <kbd>{children}</kbd>;
export const I = ({ of, label }: { of: IconName; label?: string }) => <span class="ico" role={label ? 'img' : undefined} aria-label={label}><Icon of={of} size={15} /></span>;
export function Table({ head, rows, cls = '', label }: { head?: ComponentChildren[]; rows: ComponentChildren[][]; cls?: string; label?: string }) {
  return <table class={cls} aria-label={label}>{head && <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>}
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table>;
}
/** Steps that are numbered because they happen in that order. */
export const Steps = ({ children }: { children: ComponentChildren[] }) => <ol class="steps">{children.map((c, i) => <li key={i}><i aria-hidden="true">{i + 1}</i><div>{c}</div></li>)}</ol>;

// ---- pictures of buildings, taken one at a time so that the page never stalls
let studio: ((q: Shot) => string) | null | undefined;
const taken = new Map<string, string>(), queue: { shot: Shot; box: HTMLElement | null; done: (url: string | null) => void }[] = [];
let busy = false;
const keyOf = (q: Shot) => `${q.def}:${q.level ?? 1}:${q.crop ?? ''}`;
/** Whatever the reader is looking at goes first. */
const inView = (e: HTMLElement | null) => { const r = e?.getBoundingClientRect(); return !!r && !e!.closest('[hidden]') && r.bottom > -200 && r.top < innerHeight + 900; };
const nextUp = () => { const i = queue.findIndex((q) => inView(q.box)); return queue.splice(Math.max(0, i), 1)[0]; };
const idle = () => new Promise<void>((f) => { if ('requestIdleCallback' in window) requestIdleCallback(() => f(), { timeout: 300 }); else setTimeout(f, 16); });
async function develop() {
  if (busy) return;
  busy = true;
  if (studio === undefined) {
    // The signs on the buildings need their lettering first.
    try { const [{ openStudio }] = await Promise.all([import('./pictures'), document.fonts.load('800 40px Overpass'), document.fonts.load('700 26px Overpass')]); studio = openStudio(); } catch (e) { console.warn('No 3D here, so the manual shows drawings instead', e); studio = null; }
  }
  for (let q = nextUp(); q; q = nextUp()) {
    const key = keyOf(q.shot);
    let url = taken.get(key) ?? null;
    if (!url && studio) { url = studio(q.shot); taken.set(key, url); await idle(); }
    q.done(url);
  }
  busy = false;
}
/** A building, folded from card. Falls back to the classic map's drawing of it. */
export function Pic({ alt = '', ...shot }: Shot & { alt?: string }) {
  const [url, set] = useState<string | null | undefined>(() => taken.get(keyOf(shot))), box = useRef<HTMLSpanElement>(null);
  useEffect(() => { let on = true; if (!url) { queue.push({ shot, box: box.current, done: (u) => { if (on) set(u); } }); void develop(); } return () => { on = false; }; }, []);
  return <span class="pic" ref={box}>{url ? <img src={url} alt={alt} width={320} height={256} /> : url === null ? <pre role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt}>{ART[shot.def]}</pre> : null}</span>;
}

// ---- screenshots, taken by scripts/shots.ts, which also notes where everything was
const files = import.meta.glob<string>('./shots/*.webp', { eager: true, query: '?url', import: 'default' });
type Marks = Record<string, { w: number; h: number; at: Record<string, [number, number]> }>;
const ALL = marks as unknown as Marks;
export type ShotName = keyof typeof marks;
/** A screenshot, with a number on each of `points`. */
export function Screen({ of, alt, points = [], caption, cls = '' }: { of: ShotName; alt: string; points?: string[]; caption?: ComponentChildren; cls?: string }) {
  const q = ALL[of];
  return <figure class={`screen ${cls}`}><div><img src={files[`./shots/${of}.webp`]} width={q.w} height={q.h} alt={alt} />
    {points.map((p, i) => { const at = q.at[p]; return at && <i key={p} class="mark" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>{i + 1}</i>; })}</div>
    {caption && <figcaption>{caption}</figcaption>}</figure>;
}
/** What the numbers on a screenshot mean. */
export const Legend = ({ rows, cls = '' }: { rows: [string, ComponentChildren][]; cls?: string }) => <dl class={`legend ${cls}`}>{rows.map(([t, d], i) => <div key={t}><dt><i class="mark">{i + 1}</i>{t}</dt><dd>{d}</dd></div>)}</dl>;

// ---- secrets
/** Stands in for something the reader's towns haven't come across yet. */
export const Seal = ({ id, children, small }: { id: string; children: ComponentChildren; small?: boolean }) => <div class={`seal ${small ? 'small' : ''}`}><i aria-hidden="true">?</i><p>{children}</p><button type="button" onClick={() => breakSeal(id)}>Break the seal</button></div>;
