/** Residents who invent things: something they loved meets something else they loved, and off they go. Nothing here knows any recipe by name. */
import { DAY, IDEAS, PITCH, SMALL_LOAD } from './config';
import { ALL_GOODS, GOODS, STRUCTURES, partsOf } from './data';
import { FLAVOURS, FLAVOUR_WORDS, FORM, FORMS, HARMONY, TRAITS, WET_WORDS, makersOf, type FormDef, type Traits } from './flavours';
import { canMix, mixId } from './mixes';
import type { Emit, GameState, Good, Ideas, Invention, Loved, Person, Pitch, Structure } from './types';
import { clamp, dayOf, defOf, doorOf, index, isBuilt, isDepot, isUsable, log, minuteOf, pick, rand, sample, streetName, think, huntOf } from './util';

const ideasOf = (s: GameState): Ideas => (s.ideas ??= { made: [], tried: [], loved: {}, haunts: {}, rest: 0, nextPitch: Math.max(PITCH.first * DAY, s.time + 2 * DAY), pitched: [] });

// ---- taste. It follows from the town's seed, so it is never stored and never changes.
/** A number from 0 to 1 that is always the same for the same words. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const N = TRAITS.length, COOKS = (Object.keys(FLAVOURS) as Good[]).filter((g) => FLAVOURS[g]!.taste), DYES = (Object.keys(FLAVOURS) as Good[]).filter((g) => FLAVOURS[g]!.look);
const vector = (t: Traits) => TRAITS.map((k) => t[k] ?? 0);
const EATEN = new Map(COOKS.map((g) => [g, vector(FLAVOURS[g]!.taste!)])), SEEN = new Map(DYES.map((g) => [g, vector(FLAVOURS[g]!.look!)]));
const traitsOf = (f: FormDef, g: Good) => (f.worn ? SEEN : EATEN).get(g) ?? vector({});
const pair = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`);
interface Palate { goes: number[]; quirks: Map<string, number> }
/** What goes with what here. Every town leans a little its own way, and has a few pairs it adores and a few it can't stand. */
function palateFor(seed: number | null): Palate {
  const goes = new Array<number>(N * N).fill(0), quirks = new Map<string, number>(), lean = (k: string) => (seed === null ? 0 : (hash(`${seed}:${k}:a`) + hash(`${seed}:${k}:b`) + hash(`${seed}:${k}:c`) - 1.5) * 0.9);
  for (const [a, b, v] of HARMONY) { const i = TRAITS.indexOf(a), j = TRAITS.indexOf(b); goes[i * N + j] = goes[j * N + i] = v + lean(`${a}/${b}`); }
  if (seed !== null) for (const list of [COOKS, DYES]) for (const a of list) for (const b of list) if (a < b) { const h = hash(`${seed}:${a}+${b}`); if (h < 0.15) quirks.set(pair(a, b), 1.5); else if (h > 0.9) quirks.set(pair(a, b), -1.5); }
  return { goes, quirks };
}
const palates = new Map<number, Palate>();
const palate = (seed: number) => { let p = palates.get(seed); if (!p) palates.set(seed, (p = palateFor(seed))); return p; };
function mix(p: Palate, a: number[], b: number[]) {
  let n = 0, w = 0;
  for (let i = 0; i < N; i++) if (a[i]) for (let j = 0; j < N; j++) if (b[j]) { const q = a[i] * b[j]; n += q * p.goes[i * N + j]; w += q; }
  return w ? n / w : 0;
}
function raw(p: Palate, f: FormDef, goods: Good[]): number {
  const base = vector(f.taste), fit = goods.map((g) => mix(p, traitsOf(f, g), base));
  let sum = 0, n = 0;
  for (let i = 0; i < goods.length; i++) for (let j = i + 1; j < goods.length; j++) { sum += mix(p, traitsOf(f, goods[i]), traitsOf(f, goods[j])); n++; }
  return Math.min(...fit) * 0.6 + (fit.reduce((a, b) => a + b, 0) / fit.length) * 0.4 + (n ? sum / n : 0.25);
}
/** What any two ingredients thrown together come to in an average town, so that scores mean the same for food and for clothes. */
let scales: { food: [number, number]; worn: [number, number] } | undefined;
function scaleOf(worn: boolean) {
  if (!scales) {
    const plain = palateFor(null), of = (forms: FormDef[], goods: Good[]): [number, number] => {
      const all = forms.flatMap((f) => goods.flatMap((a, i) => goods.slice(i + 1).map((b) => raw(plain, f, [a, b])))), mean = all.reduce((a, b) => a + b, 0) / all.length;
      return [mean, Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length)];
    };
    scales = { food: of(FORMS.filter((f) => !f.worn), COOKS), worn: of(FORMS.filter((f) => f.worn), DYES) };
  }
  return worn ? scales.worn : scales.food;
}
/** How good a mixture is in this town. 0 is an average random one, 1 is good, 2 is superb. */
export function quality(seed: number, form: string, goods: Good[]): number {
  const f = FORM[form], p = palate(seed), [mean, sd] = scaleOf(!!f.worn);
  let q = (raw(p, f, goods) - mean) / sd;
  for (let i = 0; i < goods.length; i++) for (let j = i + 1; j < goods.length; j++) q += (p.quirks.get(pair(goods[i], goods[j])) ?? 0) / Math.max(1, goods.length - 1);
  // Opinions about clothes run stronger than they should, and nothing is ever endlessly good or bad.
  if (f.worn) q *= 0.7;
  return Math.round((q / (1 + Math.abs(q) / 5)) * 1000) / 1000;
}
const keyOf = (form: string, goods: Good[]) => `${[...goods].sort().join('+')}|${form}`;
/** What one person makes of an invention. Everyone is a little different, but always the same about the same thing. */
const verdict = (s: GameState, p: Person, form: string, goods: Good[], q: number) => q + (hash(`${s.seed}:${p.id}:${keyOf(form, goods)}`) - 0.5) * 2 * IDEAS.range;
export const isCreative = (s: GameState, p: Person) => p.kind === 'resident' && hash(`${s.seed}:creative:${p.id}`) < IDEAS.creative;

// ---- what is on the menu
const menus = new WeakMap<GameState, { rev: number; at: Map<number, Invention[]> }>();
/** Inventions a place sells, oldest first. Anything that changes a menu has to bump rev. */
export function specialsAt(s: GameState, x: Structure): Invention[] {
  if (!s.ideas?.made.length) return [];
  let known = menus.get(s);
  if (!known || known.rev !== s.rev) {
    menus.set(s, (known = { rev: s.rev, at: new Map() }));
    for (const d of s.ideas.made) if (!d.gone && !d.flop) for (const id of Object.keys(d.menus)) known.at.set(+id, [...(known.at.get(+id) ?? []), d]);
  }
  return known.at.get(x.id) ?? [];
}
/** Everything that goes into it, along with what the place puts in all of them. */
export const ingredientsOf = (d: Pick<Invention, 'form' | 'goods'>): Good[] => { const { has } = FORM[d.form]; return has && !d.goods.includes(has) ? [...d.goods, has] : d.goods; };
export const inStock = (x: Structure, d: Invention) => ingredientsOf(d).every((g) => (x.stock[g] ?? 0) >= 1);
export const isFan = (d: Invention, p: Person) => d.fans[p.id] !== undefined;
/** Whether someone would go out of their way for something a place sells. */
export const favouriteAt = (s: GameState, p: Person, x: Structure) => specialsAt(s, x).some((d) => isFan(d, p) && inStock(x, d));
/** Whether a guest goes for one of the specials, and which. */
export function orderFrom(s: GameState, p: Person, x: Structure): Invention | null {
  const all = specialsAt(s, x), from = all.length > 1 ? Math.floor(rand(s) * all.length) : 0;
  for (let k = 0; k < all.length; k++) {
    const d = all[(from + k) % all.length];
    if (!inStock(x, d)) continue;
    const times = d.fans[p.id], keen = verdict(s, p, d.form, d.goods, d.quality) > IDEAS.love;
    // A favourite is had again and again, though less often in the end. Friends' tips are worth a try.
    const odds = times ? Math.max(0.4, 0.85 - times * 0.05) : !keen ? 0.05 : p.friends.some((id) => d.fans[id] !== undefined) ? 0.6 : d.classic ? 0.4 : 0.22;
    if (rand(s) < odds) return d;
  }
  return null;
}
/** Someone has finished what they ordered. Returns how much happier it made them. */
export function triedIt(s: GameState, p: Person, x: Structure, d: Invention, emit: Emit): number {
  const v = verdict(s, p, d.form, d.goods, d.quality), worn = FORM[d.form].worn;
  d.orders++; if (d.menus[x.id]) d.menus[x.id].sold++;
  if (v <= IDEAS.love) { if (v < -0.2) { think(s, p, `${cap(theName(d.name))}? Never again.`, 'meh'); return -2; } return 1; }
  if (worn) p.wears = d.goods.find((g) => FLAVOURS[g]?.look) ?? p.wears;
  if (p.kind !== 'resident') { think(s, p, `I have to tell everyone at home about ${theName(d.name)}.`, 'good'); return 5; }
  const first = d.fans[p.id] === undefined;
  d.fans[p.id] = (d.fans[p.id] ?? 0) + 1;
  if (first) { think(s, p, worn ? `I'm never taking off my ${bare(d.name)}!` : `Whoever came up with ${theName(d.name)} is a genius!`, 'good', `made-${d.id}`, `People can't get enough of ${theName(d.name)}.`); emit({ type: 'pop', at: p.pos, text: '♥' }); d.best = Math.max(d.best, Object.keys(d.fans).length); }
  else if (rand(s) < 0.3) think(s, p, worn ? `I basically live in my ${bare(d.name)} now.` : `I could have ${theName(d.name)} every day.`, 'good', `made-${d.id}`, `People can't get enough of ${theName(d.name)}.`);
  return 6;
}

// ---- having an idea
/** An invention in the middle of a sentence. Names like Wren's Honeyed Juice go without a "the". */
export const theName = (name: string) => (/^\S+['’]s /.test(name) ? name : `the ${name}`);
/** A place that could be built. */
export const aName = (name: string) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
/** An invention's name for whoever made it, and would hardly use their own name. */
const bare = (name: string) => name.replace(/^\S+['’]s /, '');
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const plainly = (g: Good) => (g === 'cocoa' ? 'chocolate' : GOODS[g].name), list = (w: string[]) => (w.length < 2 ? w[0] ?? '' : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`);
/** Whether the town has this coming in, so that a place could keep selling it. */
const around = (s: GameState, g: Good) => index(s).structures.some((x) => isBuilt(x) && (x.farm?.crop === g || defOf(x).recipe?.out === g || huntOf(x)?.good === g || ((isDepot(x) || defOf(x).haul === g) && (x.stock[g] ?? 0) >= SMALL_LOAD)));
const accepts = (f: FormDef, goods: Good[]) => goods.some((g) => f.main.includes(g)) && goods.every((g) => f.main.includes(g) || f.plus.includes(g));
const ancestor = (made: Invention[], d: Invention): number => { const up = d.from === undefined ? undefined : made.find((q) => q.id === d.from); return up ? ancestor(made, up) : d.id; };
/** Whether there are already enough variations on something. */
function wornOut(made: Invention[], d: Invention) {
  const root = ancestor(made, d);
  return made.filter((q) => q.from === d.id).length >= IDEAS.kids || made.filter((q) => ancestor(made, q) === root).length >= IDEAS.family;
}
/** Remembers what someone creative has just enjoyed. Now and then it sets something off. */
export function inspire(s: GameState, p: Person, x: Structure, had: Person['having'], liked: boolean, emit: Emit) {
  if (p.kind !== 'resident') return;
  const i = ideasOf(s), kinds = partsOf(x.def), count = (id: number) => { const h = (i.haunts[id] ??= {}); for (const k of kinds) h[k] = (h[k] ?? 0) + (liked ? 3 : 1); };
  count(0);
  if (!isCreative(s, p)) return;
  count(p.id);
  const d = had?.made !== undefined ? i.made.find((q) => q.id === had.made) : undefined;
  if (d ? !isFan(d, p) : !had?.good || (!liked && rand(s) > 0.35)) return;
  // Whatever they had, they had it as something. Plain wheat from a stall is just wheat.
  const forms = FORMS.filter((f) => kinds.includes(f.shop) && (d || f.main.includes(had!.good!) || f.plus.includes(had!.good!) || (f.worn && f.has === had!.good))), now: Loved = { t: s.time, def: x.def, x: x.id, at: x.name, ...(d ? { made: d.id, form: d.form } : { good: had!.good, ...(forms.length ? { form: pick(s, forms).id } : {}) }) };
  const all = (i.loved[p.id] = [...(i.loved[p.id] ?? []).filter((q) => s.time - q.t < IDEAS.fades), now].slice(-IDEAS.memory));
  // Inventors need a break after each one, which gives somebody else a turn.
  if (i.project || s.time < i.rest || all.length < 2 || i.made.some((q) => q.by === p.id && s.time - q.born < IDEAS.breather) || rand(s) > IDEAS.spark) return;
  const idea = dream(s, p, now, all);
  if (!idea) return;
  i.project = { by: p.id, ...idea, goes: IDEAS.goes + (rand(s) < 0.4 ? 1 : 0), since: s.time };
  const f = FORM[idea.form];
  think(s, p, `What if you made ${f.id.toLowerCase()} with ${list(idea.goods.map(plainly))}?`, 'good');
  log(s, `${p.name} has had an idea, and is off to ${s.structures[idea.at]!.name} to try it out.`, 'good');
  emit({ type: 'pop', at: p.pos, text: '! idea !' });
}
type Idea = Pick<NonNullable<Ideas['project']>, 'form' | 'goods' | 'why' | 'from' | 'at'>;
/** Turns two things someone loved into something new. One gives it its flavour, and the other what it is made into. */
function dream(s: GameState, p: Person, now: Loved, all: Loved[]): Idea | null {
  const i = ideasOf(s), found: (Idea & { v: number; silly: boolean })[] = [], others = all.filter((q) => q !== now), known = (q: Loved) => (q.made === undefined ? undefined : i.made.find((d) => d.id === q.made));
  for (let k = 0; k < IDEAS.tries; k++) {
    const then = pick(s, others), [a, b] = rand(s) < 0.5 ? [now, then] : [then, now], da = known(a), db = known(b);
    if (!b.form || (a.made !== undefined && !da) || (b.made !== undefined && !db)) continue;
    const f = FORM[b.form];
    let goods: Good[] = da ? [...da.goods] : [a.good!];
    if (db && db !== da) goods = [...db.goods.slice(0, 2), goods[0]];
    else if (rand(s) < (da ? 0.4 : 0.55)) { const c = pick(s, all); if (c.good) goods.push(c.good); }
    // On its own this would be no idea at all, because the place makes it already.
    if (goods.length === 1 && STRUCTURES[f.shop].venue!.uses!.includes(goods[0])) { const c = pick(s, all); if (c.good) goods.push(c.good); }
    goods = [...new Set(goods)].filter((g) => g !== f.has && !(f.worn ? ['clothes', 'leather'] : []).includes(g) && FLAVOURS[g]?.[f.worn ? 'look' : 'taste']).slice(0, 3);
    const at = partsOf(s.structures[b.x]?.def ?? '').some((q) => makersOf(f.id).includes(q)) && isUsable(s.structures[b.x]) ? b.x : makers(s, f.id)[0]?.id, from = db ?? da;
    if (!goods.length || !at || i.tried.includes(keyOf(f.id, goods)) || !goods.every((g) => around(s, g))) continue;
    if (goods.length === 1 && STRUCTURES[f.shop].venue!.uses!.includes(goods[0])) continue;
    if (from && wornOut(i.made, from)) continue;
    // Strawberry and apple everything gets old.
    if (i.made.filter((d) => !d.flop && !d.gone && d.goods.length === goods.length && goods.every((g) => d.goods.includes(g))).length >= IDEAS.same) continue;
    // Something very like it is on sale already.
    if (i.made.some((d) => !d.flop && !d.gone && ((!from && goods.length > 1 && goods.every((g) => d.goods.includes(g))) || (d.form === f.id && Math.abs(d.goods.length - goods.length) < 2 && d.goods.filter((g) => goods.includes(g)).length >= Math.max(1, Math.min(d.goods.length, goods.length) - 0.5))))) continue;
    const say = (q: Loved, d?: Invention, as?: boolean) => (d ? theName(d.name) : `the ${as ? q.form!.toLowerCase() : plainly(q.good!)} at ${q.at}`);
    found.push({ form: f.id, goods, at, ...(from ? { from: from.id } : {}), why: da === db && da ? `couldn't stop thinking about ${theName(da.name)}` : !da && !db && a.at === b.at ? `loved the ${plainly(a.good!)} and the ${b.form.toLowerCase()} at ${a.at}` : `loved ${say(a, da)} and ${say(b, db, true)}`, silly: !accepts(f, goods), v: quality(s.seed, f.id, goods) + (rand(s) - 0.5) * 1.6 });
  }
  // Now and then somebody is just brave.
  if (found.length && rand(s) < IDEAS.brave) return strip(pick(s, found));
  const best = found.filter((q) => !q.silly).sort((a, b) => b.v - a.v)[0];
  return best && best.v > IDEAS.worth ? strip(best) : null;
}
const strip = ({ form, goods, why, from, at }: Idea): Idea => ({ form, goods, why, at, ...(from === undefined ? {} : { from }) });
/** Open places that could make something, busiest first. */
const makers = (s: GameState, form: string) => index(s).venues.filter((x) => isUsable(x) && partsOf(x.def).some((q) => makersOf(form).includes(q))).sort((a, b) => b.last.visits - a.last.visits || a.id - b.id);

// ---- working on it
/** Where someone with an idea would rather be than at home. */
export function kitchenFor(s: GameState, p: Person): Structure | undefined {
  const q = s.ideas?.project;
  if (q?.by !== p.id) return;
  const x = s.structures[q.at];
  return x && isUsable(x) ? x : undefined;
}
/** An evening in the kitchen is over. After a few of them it is time for a tasting. */
export function tinkered(s: GameState, p: Person, x: Structure, emit: Emit) {
  const i = s.ideas, q = i?.project;
  if (!i || q?.by !== p.id || q.at !== x.id) return;
  if (--q.goes > 0) { emit({ type: 'pop', at: doorOf(x), text: pick(s, ['* clatter *', '* hmm *', '* sizzle *', '* oops *'].slice(0, FORM[q.form].worn ? 2 : 4)) }); return; }
  tasting(s, p, x, emit);
}
function tasting(s: GameState, p: Person, x: Structure, emit: Emit) {
  const i = ideasOf(s), q = i.project!, f = FORM[q.form], res = index(s).people.filter((o) => o.kind === 'resident' && o !== p), mates = p.friends.map((id) => s.people[id]).filter((o) => o?.kind === 'resident');
  const jury = [...new Set([...mates, ...sample(s, res, IDEAS.tasters)])].slice(0, IDEAS.tasters), score = quality(s.seed, q.form, q.goods), says = jury.map((o) => verdict(s, o, q.form, q.goods, score));
  const mean = says.length ? says.reduce((a, b) => a + b, 0) / says.length : score, flop = mean < IDEAS.pass, name = nameIt(s, p, x, f, q.goods);
  const d: Invention = { id: s.nextId++, name, form: q.form, goods: q.goods, by: p.id, byName: p.name, why: q.why, born: s.time, ...(q.from === undefined ? {} : { from: q.from }), quality: score, menus: {}, fans: {}, best: 0, orders: 0, ...(flop ? { flop } : {}) };
  i.project = undefined; i.rest = s.time + IDEAS.rest; i.tried.push(keyOf(q.form, q.goods)); i.made.push(d);
  jury.forEach((o, k) => think(s, o, says[k] > IDEAS.love ? `${p.name.split(' ')[0]} let me try ${f.worn ? 'on ' : ''}${theName(name)}. Wow!` : says[k] < 0 ? `${p.name.split(' ')[0]} made me try ${f.worn ? 'on ' : ''}${theName(name)}. I was very polite about it.` : `${p.name.split(' ')[0]}'s ${f.id.toLowerCase()}? Not bad!`, says[k] > IDEAS.love ? 'good' : 'meh'));
  if (flop) {
    p.happiness = clamp(p.happiness - 6, 0, 100);
    think(s, p, `Nobody liked my ${bare(name)}. Back to the drawing board.`, 'meh');
    log(s, f.worn ? `${p.name} made ${theName(name)}. Nobody would be seen in it.` : `${p.name} served up ${theName(name)}. Nobody finished it.`, 'meh');
    emit({ type: 'pop', at: doorOf(x), text: f.worn ? '* giggles *' : '* yuck *' });
    // The best disasters are remembered. The rest are kindly forgotten.
    const bad = i.made.filter((o) => o.flop); if (bad.length > 12) i.made = i.made.filter((o) => o !== bad[0]);
    return;
  }
  addTo(s, x, d);
  p.happiness = clamp(p.happiness + 15, 0, 100);
  think(s, p, `They love my ${bare(name)}! It's going on sale!`, 'good');
  log(s, `New at ${x.name}: ${theName(name)}, invented by ${p.name}.`, 'good');
  emit({ type: 'toast', text: `${p.name} invented ${theName(name)}!`, mood: 'good' });
  emit({ type: 'pop', at: doorOf(x), text: '★ new ★' });
}
function nameIt(s: GameState, p: Person, x: Structure, f: FormDef, goods: Good[]): string {
  const taken = new Set(ideasOf(s).made.map((d) => d.name)), used = ideasOf(s).made.filter((d) => !d.gone).map((d) => d.name).join(' '), first = p.name.split(' ')[0], signed = ideasOf(s).made.some((d) => d.by === p.id && d.name.startsWith(`${first}'s`));
  const strongest = (g: Good) => { const t = f.worn ? FLAVOURS[g]!.look! : FLAVOURS[g]!.taste!; return TRAITS.filter((k) => t[k]).sort((a, b) => t[b]! - t[a]!)[0]; }, words = (g: Good) => { const t = strongest(g), all = f.wet && t === 'starchy' ? WET_WORDS : FLAVOUR_WORDS[t], fresh = all.filter((w) => !used.includes(w)); return fresh.length ? fresh : all; };
  // The name leads with whatever it is mostly made of.
  const lead = goods.find((g) => f.main.includes(g)) ?? goods[0], rest = goods.filter((g) => g !== lead), N = (g: Good) => FLAVOURS[g]!.name, ok = (w: string) => !w.startsWith(N(lead)) && !echoes(f.id, w), street = streetName(s, x.r + 1).replace(/ Street$/, '');
  const styles: string[] = [];
  if (!rest.length) styles.push(`${N(lead)} ${f.id}`);
  else {
    for (const w of sample(s, words(rest[0]), 2)) if (ok(w)) styles.push(`${w} ${N(lead)} ${f.id}`);
    if (rest.length === 1) styles.push(`${N(lead)} and ${N(rest[0])} ${f.id}`);
    else styles.push(`${street} ${f.id}`, `${s.town} ${f.id}`);
    if (!signed) styles.push(rest.length > 1 ? `${first}'s Famous ${f.id}` : `${first}'s ${pick(s, words(rest[0]))} ${f.id}`);
  }
  const free = styles.filter((n) => !taken.has(n) && n.length <= 34);
  return free.length ? pick(s, free) : `${list(goods.map(N))} ${f.id}`;
}
/** Words that would say the same thing twice. */
const echoes = (form: string, w: string) => form.includes(w) || (form === 'Ice Cream' && w === 'Creamy');

/** Puts an invention on a place's menu. When there is no room, the one that sells worst makes way. */
function addTo(s: GameState, x: Structure, d: Invention) {
  const on = specialsAt(s, x);
  if (on.length >= IDEAS.perShop) { const worst = on.reduce((a, b) => (b.menus[x.id].share < a.menus[x.id].share ? b : a)); delete worst.menus[x.id]; retire(s, worst); }
  d.menus[x.id] = { since: s.time, sold: 0, share: IDEAS.hit };
  (d.been ??= []).push(x.id);
  s.rev++;
}
function retire(s: GameState, d: Invention, why = '') {
  s.rev++;
  if (Object.keys(d.menus).length || d.gone) return;
  d.gone = s.time; d.fans = {};
  log(s, `Nobody sells ${theName(d.name)} any more${why}.`, 'meh');
}

/** Midnight: what sold stays, what didn't goes, and a hit turns up somewhere else. Runs before the day's figures are cleared. */
export function menuNight(s: GameState, emit: Emit) {
  const i = s.ideas;
  if (!i) return;
  const res = index(s).people.filter((p) => p.kind === 'resident').length;
  for (const k of Object.keys(i.loved)) if (!s.people[+k]) delete i.loved[+k];
  for (const k of Object.keys(i.haunts)) { if (+k && !s.people[+k]) { delete i.haunts[+k]; continue; } const h = i.haunts[+k]; for (const d of Object.keys(h)) if ((h[d] *= 0.93) < 0.3) delete h[d]; }
  for (const d of i.made) {
    if (d.gone || d.flop) continue;
    for (const k of Object.keys(d.fans)) if (!s.people[+k]) delete d.fans[+k];
    let why = '';
    for (const [id, m] of Object.entries(d.menus)) {
      const x = s.structures[+id];
      if (!x || !partsOf(x.def).some((q) => makersOf(d.form).includes(q))) { delete d.menus[+id]; s.rev++; continue; }
      if (x.today.visits >= 3) m.share = m.share * 0.6 + (m.sold / x.today.visits) * 0.4;
      m.sold = 0;
      if (s.time - m.since < IDEAS.trial * DAY || m.share >= (d.classic ? IDEAS.dull / 2 : IDEAS.dull)) continue;
      const out = ingredientsOf(d).find((g) => !around(s, g) && (x.stock[g] ?? 0) < 1);
      why = out ? `, because the ${plainly(out)} ran out` : '';
      delete d.menus[+id]; s.rev++;
    }
    if (!Object.keys(d.menus).length) { retire(s, d, why); continue; }
    if (rand(s) < IDEAS.spread && Object.values(d.menus).some((m) => m.share > IDEAS.hit)) {
      const to = makers(s, d.form).find((x) => !d.been?.includes(x.id) && x.today.visits > 2 && ingredientsOf(d).every((g) => around(s, g)));
      if (to) { addTo(s, to, d); log(s, `${to.name} has started selling ${theName(d.name)} too.`, 'good'); }
    }
    if (!d.classic && s.time - d.born >= IDEAS.classicDays * DAY && Object.keys(d.fans).length >= Math.max(5, res * IDEAS.classicFans)) {
      d.classic = s.time;
      log(s, `${s.town} has a new classic: ${theName(d.name)}. People come to town just for that.`, 'good');
      emit({ type: 'toast', text: `A new town classic: ${theName(d.name)}!`, mood: 'good' });
    }
  }
  // Ingredients that no longer go into anything are thrown out.
  for (const x of index(s).venues) {
    const v = defOf(x).venue!;
    if (!v.uses || x.def === 'camp') continue;
    const wanted = new Set([...v.uses, ...(v.treats ?? []), ...specialsAt(s, x).flatMap(ingredientsOf)]);
    for (const g of ALL_GOODS) if (x.stock[g] && FLAVOURS[g] && !wanted.has(g)) delete x.stock[g];
  }
  // The book only goes back so far, but a classic is never forgotten.
  const old = i.made.filter((d) => d.gone && !d.classic);
  if (old.length > IDEAS.past) { const out = new Set(old.sort((a, b) => a.gone! - b.gone!).slice(0, old.length - IDEAS.past)); i.made = i.made.filter((d) => !out.has(d)); }
  const q = i.project;
  if (q && (!s.people[q.by] || !s.structures[q.at] || s.time - q.since > IDEAS.giveUp)) { i.project = undefined; i.rest = s.time + IDEAS.rest; }
}
/** How many times as many visitors the town's classics bring. */
export const classicPull = (s: GameState) => 1 + Math.min(IDEAS.classicMost, IDEAS.classicPull * (s.ideas?.made.filter((d) => d.classic && !d.gone).length ?? 0));

// ---- dreaming bigger: two places in one
const STAPLE = ['stand', 'diner', 'grocery'], isFun = (def: string) => STRUCTURES[def].category === 'entertainment';
/** Late in the morning, someone may come to the player with an idea for a whole new place. */
export function pitchIdeas(s: GameState, emit: Emit) {
  const i = s.ideas;
  if (!i) return;
  const q = i.pitch;
  if (q && (s.time >= q.until || !s.people[q.by])) {
    i.pitch = undefined; i.nextPitch = s.time + 3 * DAY;
    log(s, s.people[q.by] ? `${q.byName} gave up waiting, and put the plans for the ${STRUCTURES[q.def].name} back in a drawer.` : `${q.byName} left town, and took the plans for the ${STRUCTURES[q.def].name} along.`, 'meh');
  }
  const yes = i.pitched.filter((o) => o.yes);
  if (i.pitch || s.time < i.nextPitch || yes.length >= PITCH.most || minuteOf(s.time) !== 660) return;
  const all = index(s).people, res = all.filter((p) => p.kind === 'resident'), usual = i.haunts[0] ?? {}, found: { p: Person; def: string; twist: string; main: string; v: number }[] = [];
  const times = (def: string) => i.pitched.filter((o) => partsOf(o.def).includes(def)).length;
  for (const p of res) {
    if (!isCreative(s, p) || p.doing === 'drive' || !i.haunts[p.id]) continue;
    // What sets them apart from everybody else, rather than what everybody likes.
    const top = Object.entries(i.haunts[p.id]).filter(([d, n]) => n >= 4 && !STAPLE.includes(d)).map(([d, n]) => [d, n / ((usual[d] ?? 0) / Math.max(1, res.length) + 2)] as const).sort((a, b) => b[1] - a[1]).slice(0, 5);
    for (const [main, a] of top) for (const [twist, b] of top) {
      if (a < b || !canMix(twist, main) || !(isFun(main) || isFun(twist)) || s.unlocked.includes(mixId(main, twist)) || i.pitched.some((o) => partsOf(o.def).includes(main) && partsOf(o.def).includes(twist)) || times(main) + times(twist) > 2) continue;
      found.push({ p, def: mixId(twist, main), twist, main, v: Math.sqrt(a * b) * (0.5 + rand(s)) * (isFun(main) !== isFun(twist) ? 1.4 : 1) });
    }
  }
  const best = found.sort((a, b) => b.v - a.v)[0];
  if (!best) { i.nextPitch = s.time + DAY; return; }
  const { p, def } = best, d = STRUCTURES[def];
  i.pitch = { by: p.id, byName: p.name, def, why: `${STRUCTURES[best.main].name} by day, ${STRUCTURES[best.twist].name} by night. Why go to two places?`, until: s.time + PITCH.wait * DAY };
  think(s, p, `Why isn't there ${aName(d.name)}? There should be ${aName(d.name)}.`, 'good');
  log(s, `${p.name} has drawn up plans for ${aName(d.name)}, and wants to show you.`, 'good');
  emit({ type: 'toast', text: `${p.name} has an idea for a new place`, mood: 'good' });
}
/** The player's answer. A yes adds the card to the town's own, to build as often as they like. */
export function answerPitch(s: GameState, yes: boolean): Pitch | null {
  const i = s.ideas, q = i?.pitch;
  if (!i || !q) return null;
  i.pitch = undefined; i.pitched.push({ def: q.def, by: q.byName, t: s.time, yes });
  i.nextPitch = s.time + (PITCH.gap + PITCH.more * i.pitched.filter((o) => o.yes).length) * DAY;
  const p = s.people[q.by] as Person | undefined, name = STRUCTURES[q.def].name;
  if (yes) { s.unlocked.push(q.def); log(s, `${q.byName} is over the moon. You can now build ${aName(name)}.`, 'good'); } else log(s, `${q.byName} took the plans for the ${name} home again.`, 'meh');
  if (p) { p.happiness = clamp(p.happiness + (yes ? 20 : -8), 0, 100); think(s, p, yes ? `They said yes to the ${name}!` : `One day they'll see that ${aName(name)} makes sense.`, yes ? 'good' : 'meh'); }
  return q;
}
/** Inventions for the player to look through: what is on sale, the best loved first, then what has gone, then the disasters. */
export function inventions(s: GameState) {
  const all = s.ideas?.made ?? [], fans = (d: Invention) => Object.keys(d.fans).length;
  return { selling: all.filter((d) => !d.gone && !d.flop).sort((a, b) => +!!b.classic - +!!a.classic || fans(b) - fans(a) || b.born - a.born), past: all.filter((d) => d.gone).sort((a, b) => b.gone! - a.gone!), flops: all.filter((d) => d.flop).sort((a, b) => b.born - a.born) };
}
export const inventedDay = (d: Invention) => dayOf(d.born) + 1;
