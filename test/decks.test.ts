import { describe, expect, it } from 'vitest';
import { PLANS, STRUCTURES, STRUCTURE_LIST, TAG_NAMES, Game, createState } from '../src/sim';
import { DECK_IDS, answer, cardsIn, deckOf, leadsTo, openDecks, saying } from '../src/ui/decks';
import { botTurn } from '../scripts/bot';

describe('the hand of cards', () => {
  it('deals every structure once', () => {
    const s = createState(1); s.guide = undefined; s.unlocked = STRUCTURE_LIST.map((d) => d.id);
    expect(DECK_IDS.flatMap((id) => cardsIn(s, id).cards.map((d) => d.id)).sort()).toEqual(STRUCTURE_LIST.map((d) => d.id).sort());
    // The last deck waits for the residents to come up with something.
    expect(openDecks(s)).toEqual(DECK_IDS.filter((id) => id !== 'ideas'));
  });
  it('counts what is still in the blueprints, and hides decks with nothing in them', () => {
    const s = createState(1); s.guide = undefined; s.unlocked = ['apartment', 'house'];
    expect(openDecks(s)).toEqual(['homes']);
    expect(cardsIn(s, 'homes').cards.map((d) => d.id)).toEqual(['house', 'apartment']);
    expect(cardsIn(s, 'homes').locked).toBe(STRUCTURE_LIST.filter((d) => deckOf(d.id) === 'homes').length - 2);
    const AWAY = PLANS.filter((p) => p.isle).flatMap((p) => p.unlock ?? []);
    // Nobody is told there is more until they have the island it comes with.
    expect(deckOf('port')).toBe('services'); expect(deckOf('resort')).toBe('tourism');
    for (const id of ['services', 'tourism'] as const) expect(cardsIn(s, id).locked).toBe(STRUCTURE_LIST.filter((d) => deckOf(d.id) === id).length - AWAY.filter((d) => deckOf(d) === id).length);
    expect(AWAY).toEqual(expect.arrayContaining(['port', 'resort', 'springs']));
  });
});

describe("the guide's spotlight", () => {
  it('leads to the hammer, then the deck, and then leaves the card to the player', () => {
    const s = createState(1, '', 'fresh');
    expect(leadsTo(s, null)?.at).toBe('build'); expect(leadsTo(s, 'farms')?.at).toBe('deck-homes'); expect(leadsTo(s, 'homes')).toBeNull();
  });
  it('leads to the bank when a step needs a loan', () => {
    const s = createState(1, '', 'fresh'); s.cash = 100;
    expect(leadsTo(s, null)?.at).toBe('bank');
  });
  it('leads to whatever a tip is about', () => {
    const s = createState(1, '', 'fresh'); s.guide = { met: true, helped: [], seen: ['steps'], told: [] };
    const at = () => leadsTo(s, null)?.at;
    expect(at()).toBeUndefined();
    s.level = 2; s.stats.harvests = s.stats.sales = 1; s.guide.told = ['pack', 'harvest', 'sale']; s.blueprints = 1; expect(at()).toBe('plans');
    s.guide.told.push('plan'); expect(at()).toBe('town');
    s.guide.told = ['plan', 'pack', 'sale']; expect(at()).toBe('trade');
  });
});

describe('speech bubbles', () => {
  const needs = ['jobs', 'food', 'bored', 'beds', 'rooms', 'stay', 'litter', 'transit', 'fare-bus', ...Object.keys(TAG_NAMES).map((t) => `want-${t}`)];
  it('always lead somewhere that exists', () => {
    for (const all of [false, true]) {
      const s = createState(1); if (all) s.unlocked = STRUCTURE_LIST.map((d) => d.id);
      for (const key of needs) {
        const a = answer(s, key);
        expect(saying(s, key), key).toBeTruthy();
        // Nobody wishes for what only another island has, and nothing may let on that there is such a thing.
        const places = STRUCTURE_LIST.filter((d) => d.venue && `want-${d.venue.tag}` === key), far = places.length > 0 && places.every((d) => (all ? d.climate : PLANS.some((p) => p.isle && p.unlock?.includes(d.id))));
        if (far) { expect(a, key).toBeNull(); continue; }
        expect(a, key).toBeTruthy();
        if (a && 'card' in a) { expect(STRUCTURES[a.card], key).toBeDefined(); expect(s.unlocked, key).toContain(a.card); }
        if (a && 'plan' in a) expect(PLANS.map((p) => p.id), key).toContain(a.plan);
      }
    }
  });
  it('cover everything people say in a real town', { timeout: 20000 }, () => {
    const g = new Game(createState(3)), heard = new Set<string>();
    for (let hour = 0; hour < 24 * 20; hour++) {
      botTurn(g); for (let m = 0; m < 60; m++) g.step();
      for (const key of Object.keys(g.state.buzz)) { heard.add(key.split('-')[0]); if (!/^(full|price|love|wait)-/.test(key) || g.state.structures[+key.split('-')[1]]) { expect(saying(g.state, key), key).toBeTruthy(); expect(answer(g.state, key), key).toBeTruthy(); } }
    }
    expect(heard.size).toBeGreaterThan(4);
  });
});
