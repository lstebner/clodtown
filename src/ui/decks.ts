/** Which deck each building's card is in, and which card answers what people are saying. */
import { buildWait, isKnown, worksHere, PLANS, STRUCTURES, STRUCTURE_LIST, TAG_NAMES, guideDefs, guideNow, guideShows, index, isBuilt, quote, theName, type GameState, type StructureDef, type Tag, type TransitKind } from '../sim';

/** The dark colour is behind white writing. The pale one is behind the picture. */
export const DECKS = {
  homes: { label: 'Homes', color: '#c05a14', tint: '#ffe2c4' },
  farms: { label: 'Farms', color: '#42802a', tint: '#dcf1c6' },
  works: { label: 'Works', color: '#8a641a', tint: '#f6e3b4' },
  shops: { label: 'Food', color: '#c8384a', tint: '#ffd9d3' },
  fun: { label: 'Fun', color: '#7553b0', tint: '#e6dbfa' },
  outdoors: { label: 'Outdoors', color: '#177a62', tint: '#cdeee1' },
  services: { label: 'Services', color: '#3c6c99', tint: '#d3e6f5' },
  tourism: { label: 'Tourism', color: '#b53f76', tint: '#fbd9e8' },
  ideas: { label: 'Ideas', color: '#45464f', tint: '#fff0b8' },
} as const;
export type DeckId = keyof typeof DECKS;
export const DECK_IDS = Object.keys(DECKS) as DeckId[];

/** Together, as in the blueprint tree, rather than with the kind of work they do. */
const TOURISM = PLANS.filter((p) => p.branch === 'tourism').flatMap((p) => p.unlock ?? []);
/** What only turns up along with an island. Until then, nobody is told there is any more. */
const FARAWAY = PLANS.filter((p) => p.isle).flatMap((p) => p.unlock ?? []);
/** Out in the open air, though not always shut for the winter. */
const GREEN = ['park', 'lake', 'statue', 'monument'];
const BY_CATEGORY = { housing: 'homes', agriculture: 'farms', manufacturing: 'works', food: 'shops', entertainment: 'fun', infrastructure: 'services' } as const;
export function deckOf(def: string): DeckId {
  const d = STRUCTURES[def];
  // Residents never run out of ideas, so their places would swamp any other deck.
  return d.parts ? 'ideas' : TOURISM.includes(def) ? 'tourism' : d.outdoor || GREEN.includes(def) ? 'outdoors' : BY_CATEGORY[d.category];
}
/** The two-in-one places residents have talked the player into. Nobody else has even heard of them. */
const dreamt = (s: GameState) => s.unlocked.map((d) => STRUCTURES[d]).filter((d) => d?.parts);
/** The cards in a deck that the town can build from, cheapest first, and how many more there are to unlock. */
export function cardsIn(s: GameState, deck: DeckId): { cards: StructureDef[]; locked: number } {
  const all = [...STRUCTURE_LIST, ...dreamt(s)].filter((d) => deckOf(d.id) === deck), cards = all.filter((d) => s.unlocked.includes(d.id));
  return { cards: cards.sort((a, b) => a.cost - b.cost), locked: guideShows(s, 'plans') ? all.filter((d) => !s.unlocked.includes(d.id) && !FARAWAY.includes(d.id)).length : 0 };
}
/** The building the guide is asking for. */
export const wanted = (s: GameState) => { const q = guideNow(s); return q?.state === 'todo' ? q.def : undefined; };
/** What the guide's spotlight falls on, by its `data-at`, and what to say about it. */
export interface Lead { at: string; say: string }
const BANK = { at: 'bank', say: 'The bank is over here.' }, TRADE = { at: 'trade', say: 'Trade is over here.' }, CARDS = { at: 'cards', say: "Here's your pack. Rip it open!" };
const LEADS: Record<string, Lead> = {
  meet: { at: 'people', say: 'Everyone in town is in here.' }, pack: CARDS, open: CARDS, plan: { at: 'plans', say: 'Your blueprints are in here.' },
  harvest: TRADE, order: TRADE, loan: BANK, bye: { at: 'town', say: 'Press the sign to see your goals.' },
};
/** Where the player has to go for what the guide is asking. It only ever points, so that they learn the way. */
export function leadsTo(s: GameState, hand: DeckId | null): Lead | null {
  const q = guideNow(s);
  if (!q || q.state === 'wait') return null;
  if (q.short) return q.loan ? BANK : null;
  if (!q.def) return LEADS[q.id] ?? null;
  const deck = deckOf(q.def);
  return !hand ? { at: 'build', say: 'Everything you can build is in here.' } : hand !== deck ? { at: `deck-${deck}`, say: `Now look under ${DECKS[deck].label}.` } : null;
}
/** A new town only gets the decks the guide has come to. */
export const openDecks = (s: GameState) => DECK_IDS.filter((id) => guideDefs(s)?.some((d) => deckOf(d) === id) ?? true).filter((id) => s.unlocked.some((d) => STRUCTURES[d] && deckOf(d) === id) || (id === 'services' && !!s.transit?.open.length));

/** What a speech bubble leads to: a card, the blueprint it needs, a building, or the bus or subway map. */
export type Answer = { card: string } | { plan: string } | { place: number; act: 'look' | 'price' | 'grow' } | { transit: TransitKind; line?: number } | null;
/** Where an invention sells best. */
const bestAt = (s: GameState, id: number) => { const on = Object.entries(s.ideas?.made.find((d) => d.id === id)?.menus ?? {}).filter(([x]) => s.structures[+x]).sort((a, b) => b[1].share - a[1].share)[0]; return on && +on[0]; };
const fits = (test: (d: StructureDef) => boolean) => STRUCTURE_LIST.filter(test);
const NEEDS: Record<string, () => StructureDef[]> = {
  jobs: () => fits((d) => d.jobs > 0), food: () => fits((d) => (d.venue?.eat ?? 0) >= 50), bored: () => fits((d) => (d.venue?.fun ?? 0) >= 40),
  beds: () => fits((d) => !!d.beds), rooms: () => fits((d) => !!d.rooms), stay: () => fits((d) => !!d.rooms), litter: () => fits((d) => d.id === 'dump'),
};
export function answer(s: GameState, key: string): Answer {
  const [kind, rest] = [key.split('-')[0], key.slice(key.indexOf('-') + 1)];
  if (kind === 'full' || kind === 'price' || kind === 'love') return s.structures[+rest] ? { place: +rest, act: kind === 'price' ? 'price' : kind === 'full' ? 'grow' : 'look' } : null;
  if (kind === 'made') { const at = bestAt(s, +rest); return at ? { place: at, act: 'look' } : null; }
  if (kind === 'fare') return { transit: rest as TransitKind };
  if (kind === 'wait') { const l = s.transit?.lines.find((q) => q.id === +rest); return l ? { transit: l.kind, line: l.id } : null; }
  if (kind === 'transit') return s.transit?.open.length ? { transit: s.transit.open.at(-1)! } : { plan: 'buses' };
  const defs = kind === 'want' ? fits((d) => d.venue?.tag === rest) : NEEDS[key]?.() ?? [];
  // The best one the town can pay for now, or else the cheapest to save up for.
  const known = defs.filter((d) => s.unlocked.includes(d.id) && !buildWait(s, d.id)).sort((a, b) => a.cost - b.cost), pay = known.filter((d) => quote(s, d.id).cost <= s.cash);
  const best = kind === 'jobs' ? pay.sort((a, b) => b.jobs / b.cost - a.jobs / a.cost)[0] : pay.at(-1);
  if (known.length) return { card: (best ?? known[0]).id };
  const plan = PLANS.find((p) => !p.isle && !isKnown(s, p) && defs.some((d) => p.unlock?.includes(d.id))), stuck = defs.find((d) => s.unlocked.includes(d.id) && worksHere(s, d));
  return plan ? { plan: plan.id } : stuck ? { card: stuck.id } : null;
}

const SAYINGS: Record<string, string> = {
  jobs: 'Are there any jobs going?', food: 'Where can I get something to eat?', bored: "There's nothing to do!", beds: "I'd live here if there was a bed.", rooms: 'Every room is taken!', stay: "I'd love to stay the night.", litter: "It's getting messy round here.", transit: "It's such a long way across town.",
};
/** What someone would say out loud about it. */
export function saying(s: GameState, key: string): string | null {
  const [kind, rest] = [key.split('-')[0], key.slice(key.indexOf('-') + 1)], name = s.structures[+rest]?.name;
  if (kind === 'want') { const any = index(s).venues.some((v) => STRUCTURES[v.def].venue?.tag === rest && isBuilt(v)); return any ? `I couldn't get ${TAG_NAMES[rest as Tag]} anywhere.` : `I'd love ${TAG_NAMES[rest as Tag]}!`; }
  if (kind === 'full') return name ? `I can't get into ${name}!` : null;
  if (kind === 'price') return name ? `${name} is pricey.` : null;
  if (kind === 'love') return name ? `I love ${name}!` : null;
  if (kind === 'made') { const d = s.ideas?.made.find((q) => q.id === +rest); return d && !d.gone ? `Have you tried ${theName(d.name)}?` : null; }
  if (kind === 'fare') return `The ${rest} costs too much.`;
  if (kind === 'wait') return 'Where has my ride got to?';
  return SAYINGS[key] ?? null;
}
