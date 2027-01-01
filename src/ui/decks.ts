/** Which deck each building's card is in, and which card answers what people are saying. */
import { PLANS, STRUCTURES, STRUCTURE_LIST, TAG_NAMES, index, isBuilt, quote, type GameState, type StructureDef, type Tag, type TransitKind } from '../sim';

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
} as const;
export type DeckId = keyof typeof DECKS;
export const DECK_IDS = Object.keys(DECKS) as DeckId[];

/** Together, as in the blueprint tree, rather than with the kind of work they do. */
const TOURISM = PLANS.filter((p) => p.branch === 'tourism').flatMap((p) => p.unlock ?? []);
/** Out in the open air, though not always shut for the winter. */
const GREEN = ['park', 'lake', 'statue', 'monument'];
const BY_CATEGORY = { housing: 'homes', agriculture: 'farms', manufacturing: 'works', food: 'shops', entertainment: 'fun', infrastructure: 'services' } as const;
export function deckOf(def: string): DeckId {
  const d = STRUCTURES[def];
  return TOURISM.includes(def) ? 'tourism' : d.outdoor || GREEN.includes(def) ? 'outdoors' : BY_CATEGORY[d.category];
}
/** The cards in a deck that the town can build from, cheapest first, and how many more there are to unlock. */
export function cardsIn(s: GameState, deck: DeckId): { cards: StructureDef[]; locked: number } {
  const all = STRUCTURE_LIST.filter((d) => deckOf(d.id) === deck), cards = all.filter((d) => s.unlocked.includes(d.id));
  return { cards: cards.sort((a, b) => a.cost - b.cost), locked: all.length - cards.length };
}
export const openDecks = (s: GameState) => DECK_IDS.filter((id) => STRUCTURE_LIST.some((d) => deckOf(d.id) === id && s.unlocked.includes(d.id)) || (id === 'services' && !!s.transit?.open.length));

/** What a speech bubble leads to: a card, the blueprint it needs, a building, or the bus or subway map. */
export type Answer = { card: string } | { plan: string } | { place: number; act: 'look' | 'price' | 'grow' } | { transit: TransitKind; line?: number } | null;
const fits = (test: (d: StructureDef) => boolean) => STRUCTURE_LIST.filter(test);
const NEEDS: Record<string, () => StructureDef[]> = {
  jobs: () => fits((d) => d.jobs > 0), food: () => fits((d) => (d.venue?.eat ?? 0) >= 50), bored: () => fits((d) => (d.venue?.fun ?? 0) >= 40),
  beds: () => fits((d) => !!d.beds), rooms: () => fits((d) => !!d.rooms), stay: () => fits((d) => !!d.rooms), litter: () => fits((d) => d.id === 'dump'),
};
export function answer(s: GameState, key: string): Answer {
  const [kind, rest] = [key.split('-')[0], key.slice(key.indexOf('-') + 1)];
  if (kind === 'full' || kind === 'price' || kind === 'love') return s.structures[+rest] ? { place: +rest, act: kind === 'price' ? 'price' : kind === 'full' ? 'grow' : 'look' } : null;
  if (kind === 'fare') return { transit: rest as TransitKind };
  if (kind === 'wait') { const l = s.transit?.lines.find((q) => q.id === +rest); return l ? { transit: l.kind, line: l.id } : null; }
  if (kind === 'transit') return s.transit?.open.length ? { transit: s.transit.open.at(-1)! } : { plan: 'buses' };
  const defs = kind === 'want' ? fits((d) => d.venue?.tag === rest) : NEEDS[key]?.() ?? [];
  // The best one the town can pay for now, or else the cheapest to save up for.
  const known = defs.filter((d) => s.unlocked.includes(d.id)).sort((a, b) => a.cost - b.cost), pay = known.filter((d) => quote(s, d.id).cost <= s.cash);
  const best = kind === 'jobs' ? pay.sort((a, b) => b.jobs / b.cost - a.jobs / a.cost)[0] : pay.at(-1);
  if (known.length) return { card: (best ?? known[0]).id };
  const plan = PLANS.find((p) => defs.some((d) => p.unlock?.includes(d.id)));
  return plan ? { plan: plan.id } : null;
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
  if (kind === 'fare') return `The ${rest} costs too much.`;
  if (kind === 'wait') return 'Where has my ride got to?';
  return SAYINGS[key] ?? null;
}
