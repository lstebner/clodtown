import { CARD_CASH, HAND, MONEY_CHANCE, MONEY_RUN, PERSON_CHANCE, PERSON_WAIT } from './config';
import { CARD, CARDS, type CardDef } from './data';
import type { GameState, Person } from './types';
import { earn, log, mod, rand, sample } from './util';

const perks = (s: GameState, n: number, not: string[] = []) => sample(s, CARDS.filter((c) => c.kind === 'perk' && !not.includes(c.id)), n).map((c) => c.id);

/**
 * Deals a pack: a perk and a notable person, two money cards, or two perks.
 * Bad luck only goes so far. After a few packs without a person the next one has one, and only so many packs in a row hold nothing but money.
 */
export function drawOffer(s: GameState, reason: string) {
  const dry = (s.dry ??= { person: 0, perk: 0 }), asked = new Set([...s.taken, ...s.offers.flatMap((o) => o.cards)]);
  // Nobody is in two packs at once, as both may be taken.
  const people = CARDS.filter((c) => c.person && !asked.has(c.id)), luck = rand(s);
  const person = people.length > 0 && (dry.person >= PERSON_WAIT || luck < PERSON_CHANCE), cash = !person && dry.perk < MONEY_RUN && luck >= 1 - MONEY_CHANCE;
  dry.person = person ? 0 : dry.person + 1; dry.perk = cash ? dry.perk + 1 : 0;
  const cards = cash ? sample(s, CARDS.filter((c) => c.cash), HAND).map((c) => c.id) : person ? [...perks(s, HAND - 1), sample(s, people, 1)[0].id] : perks(s, HAND);
  s.offers.push({ id: s.nextId++, reason, cards, ...(cash ? { cash: Math.round(s.level * CARD_CASH * mod(s, 'luck')) } : {}) });
}
/** Fills a hand from an older save up to the usual size with perks. */
export const fillHand = (s: GameState, hand: string[]) => [...hand, ...perks(s, Math.max(0, HAND - hand.length), hand)];
/** Cuts a hand from an older save down to the usual size, keeping any person in it. */
export const trimHand = (hand: string[]) => [...hand].sort((a, b) => +!!CARD[b].person - +!!CARD[a].person).slice(0, HAND).reverse();

const dollars = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
/** What a money card says, in a pack worth `cash`. */
export function cashText(c: CardDef, cash: number): string {
  const { low, high, days } = c.cash!;
  if (days) return `${dollars((cash * low) / days)} every midnight for ${days} days, ${dollars(cash * low)} in all.`;
  return low === high ? `${dollars(cash * low)}, right away.` : `Anything from ${dollars(cash * low)} to ${dollars(cash * high)}.`;
}
export function takeCard(s: GameState, id: string, cash = 0) {
  const c = CARD[id];
  if (c.cash) {
    const { low, high, days } = c.cash, sum = Math.round(cash * (low + (high - low) * rand(s)));
    if (days) { (s.sponsors ??= []).push({ daily: Math.round(sum / days), days }); log(s, `${c.name}: ${dollars(sum / days)} every midnight for ${days} days.`, 'good'); }
    else { earn(s, sum); log(s, `${c.name}: ${dollars(sum)} for the town.`, 'good'); }
    return;
  }
  s.taken.push(id);
  if (c.kind === 'notable') { s.waitingStars.push(id); log(s, `${c.name} will move in as soon as there is a free bed.`, 'good'); }
  else s.perks.push(id);
}
export interface Notable { card: CardDef; /** Not met, waiting for a bed, living here, or moved away again. */ state: 'unknown' | 'coming' | 'here' | 'gone'; person?: Person }
/** Every notable person there is, and how things stand with them. */
export function notables(s: GameState): Notable[] {
  // Read afresh, because the index doesn't know about someone until the minute after they arrive.
  const here = new Map(Object.values(s.people).filter((p) => p.star).map((p) => [p.star, p]));
  return CARDS.filter((c) => c.person).map((card) => {
    const person = here.get(card.id);
    return { card, person, state: person || s.kin?.stars.includes(card.id) ? 'here' : s.waitingStars.includes(card.id) ? 'coming' : s.taken.includes(card.id) ? 'gone' : 'unknown' };
  });
}
/** Each midnight, every sponsor pays its share. */
export function paySponsors(s: GameState) {
  if (!s.sponsors) return;
  for (const q of s.sponsors) { earn(s, q.daily); q.days--; }
  s.sponsors = s.sponsors.filter((q) => q.days > 0);
}
