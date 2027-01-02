import { describe, expect, it } from 'vitest';
import { CARD_CASH, HAND, MONEY_RUN, PERSON_WAIT, ALL_GOODS, BRANCHES, CARD, CARDS, DAY, cashText, notables, Game, PLAN, PLANS, START_CROPS, START_UNLOCKED, STRUCTURES, STRUCTURE_LIST, createState, index, isKnown, levelProgress, mod, modText, modWith, mysteries, nearestPlan, openPlans, plansLeft, plansToChoose, planState, planWait, xpFor } from '../src/sim';
import { transitOf } from '../src/sim/transit';
import { drawOffer, trimHand } from '../src/sim/cards';
import { botTurn } from '../scripts/bot';

const town = (level = 1, blueprints = 0) => { const g = new Game(createState(1)); g.state.level = level; g.state.blueprints = blueprints; return g; };
const choose = (g: Game, plan: string) => g.dispatch({ type: 'choosePlan', plan });

describe('the blueprint tree', () => {
  it('has every structure in exactly one place, and every crop somewhere', () => {
    expect(PLANS.flatMap((p) => p.unlock ?? []).sort()).toEqual(STRUCTURE_LIST.map((d) => d.id).sort());
    const grown = [...START_CROPS, ...PLANS.flatMap((p) => p.crop ?? [])], wanted = STRUCTURE_LIST.flatMap((d) => d.crops ?? []);
    expect([...new Set(grown)].sort()).toEqual([...new Set(wanted)].sort());
    expect(new Set(grown).size).toBe(grown.length);
  });
  it('starts a town with the free blueprints and nothing else', () => {
    const s = town().state;
    expect(PLANS.filter((p) => isKnown(s, p)).map((p) => p.id)).toEqual(PLANS.filter((p) => p.free && !p.level && !p.isle).map((p) => p.id));
    expect(PLANS.filter((p) => p.free && !p.level && !p.isle).flatMap((p) => p.unlock!).sort()).toEqual([...START_UNLOCKED].sort());
  });
  it('lists each one after the one it grows out of, in the same branch and never at a lower level', () => {
    PLANS.forEach((p, i) => {
      expect(BRANCHES[p.branch]).toBeTruthy();
      if (!p.after) return;
      expect(PLANS.indexOf(PLAN[p.after])).toBeGreaterThanOrEqual(0);
      expect(PLANS.indexOf(PLAN[p.after])).toBeLessThan(i);
      expect(PLAN[p.after].branch).toBe(p.branch);
      expect(p.level ?? 0).toBeGreaterThanOrEqual(PLAN[p.after].level ?? 0);
    });
  });
  it('always has something to choose, whatever was chosen before, until nothing is left', () => {
    for (let seed = 0; seed < 60; seed++) {
      const g = town(), s = g.state;
      let left = PLANS.filter((p) => !p.free).length;
      for (let level = 2; left; level++) {
        s.level = level; s.blueprints++;
        for (const p of PLANS) if (p.free && !p.isle && p.level === level) s.unlocked.push(...p.unlock!);
        const open = openPlans(s);
        expect(open.length, `level ${level}, seed ${seed}`).toBeGreaterThan(0);
        expect(choose(g, open[(seed * 7 + level * 13) % open.length].id).ok).toBe(true);
        left--;
      }
      expect(openPlans(s)).toEqual([]);
      // All but what only comes along with an island.
      const far = PLANS.filter((p) => p.isle).flatMap((p) => p.unlock ?? []);
      expect(STRUCTURE_LIST.filter((d) => !s.unlocked.includes(d.id)).map((d) => d.id).sort()).toEqual(far.sort());
    }
  });
  it('spends one blueprint, and opens what comes next', () => {
    const g = town(9, 1), s = g.state;
    expect(planState(s, 'melon')).toBe('later');
    expect(choose(g, 'pumpkin')).toEqual({ ok: true });
    expect(s.blueprints).toBe(0);
    expect(s.crops).toContain('pumpkin');
    expect(planState(s, 'pumpkin')).toBe('known');
    expect(planState(s, 'melon')).toBe('open');
    expect(openPlans(s)).toEqual([]);
  });
  it('says why one cannot be chosen, and changes nothing', () => {
    const g = town(3, 1), s = g.state, before = [...s.unlocked];
    expect(planWait(s, 'highrise')).toBe('Opens at level 5.');
    expect(planWait(s, 'sky')).toBe('Needs Highrise first, and level 13.');
    expect(planWait(s, 'dump')).toBe('Comes with level 5.');
    for (const id of ['highrise', 'sky', 'dump', 'homes', 'nonsense']) expect(choose(g, id).ok).toBe(false);
    s.blueprints = 0;
    expect(choose(g, 'sweets').ok).toBe(false);
    expect(s.unlocked).toEqual(before);
  });
  it('keeps what is coming a secret, and never names one in the hint for another', () => {
    const g = town(9, 1), s = g.state;
    const hints = () => mysteries(s, 'crops').map((m) => [m.need?.id ?? null, m.level, ...m.plans]);
    // Saffron comes after melons, which are a secret themselves, so there is no sign of it yet.
    expect(hints()).toEqual([['pumpkin', null, 'melon'], ['orange', null, 'avocado', 'banana'], ['wheat', null, 'bakery', 'roots'], ['orange', 10, 'maple']]);
    expect(nearestPlan(s, 'saffron').id).toBe('melon');
    choose(g, 'pumpkin');
    expect(hints()).toEqual([['orange', null, 'avocado', 'banana'], ['wheat', null, 'bakery', 'roots'], ['orange', 10, 'maple'], ['melon', 15, 'saffron']]);
    expect(nearestPlan(s, 'saffron').id).toBe('saffron');
    for (let level = 1; level < 25; level++) {
      s.level = level;
      for (const p of PLANS) if (p.free && !p.isle && (p.level ?? 0) <= level) for (const u of p.unlock!) if (!s.unlocked.includes(u)) s.unlocked.push(u);
      for (const b of Object.keys(BRANCHES) as (keyof typeof BRANCHES)[]) for (const m of mysteries(s, b)) {
        expect(m.need || m.level).toBeTruthy();
        if (m.need) expect(planState(s, m.need.id)).toBe('open');
      }
      for (const p of PLANS) { if (p.isle) { expect(Object.keys(BRANCHES).flatMap((b) => mysteries(s, b as 'crops')).some((m) => m.plans.includes(p.id))).toBe(false); continue; } const q = nearestPlan(s, p.id); expect(planState(s, q.id) !== 'later' || mysteries(s, q.branch).some((m) => m.plans.includes(q.id)), `${p.id} at ${level}`).toBe(true); }
    }
  });
});

describe('cards', () => {
  it('never run out, and there is only one of each person', () => {
    const g = town(), s = g.state;
    for (let i = 0; i < 150; i++) {
      // Several offers can wait at once, and all of them may be taken.
      for (let k = 0; k < 3; k++) drawOffer(s, 'x');
      for (const o of [...s.offers]) {
        expect(o.cards).toHaveLength(HAND);
        expect(new Set(o.cards).size).toBe(HAND);
        expect(g.dispatch({ type: 'pickCard', offer: o.id, card: o.cards[i % HAND] }).ok).toBe(true);
      }
    }
    for (const c of CARDS) if (c.person) expect(s.taken.filter((id) => id === c.id)).toHaveLength(1);
    // Money is spent, not kept among the town's perks.
    expect(s.taken.length).toBeGreaterThan(200); expect(s.taken.length).toBeLessThan(330); expect(s.taken.some((id) => CARD[id].cash)).toBe(false);
  });
  it('hold nothing but money some of the time, and never let bad luck go on for long', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = createState(seed); let money = 0, run = 0, alone = 0;
      for (let i = 0; i < 300; i++) {
        s.offers = []; drawOffer(s, 'x');
        const cards = s.offers[0].cards.map((id) => CARD[id]), cash = cards.filter((c) => c.cash).length, person = cards.some((c) => c.person);
        expect([0, HAND]).toContain(cash); // all money or none
        expect(s.offers[0].cash).toBe(cash ? CARD_CASH : undefined);
        money += +!!cash; run = cash ? run + 1 : 0; alone = person ? 0 : alone + 1;
        expect(run).toBeLessThanOrEqual(MONEY_RUN); expect(alone).toBeLessThanOrEqual(PERSON_WAIT);
      }
      expect(money).toBeGreaterThan(60); expect(money).toBeLessThan(140);
    }
  });
  it('stop promising people once everyone has been asked', () => {
    const s = town().state; s.taken = CARDS.filter((c) => c.person).map((c) => c.id); let money = 0;
    for (let i = 0; i < 100; i++) { s.offers = []; drawOffer(s, 'x'); money += +!!s.offers[0].cash; expect(s.offers[0].cards).toHaveLength(HAND); expect(s.offers[0].cards.some((id) => CARD[id].person)).toBe(false); }
    expect(money).toBeGreaterThan(20); expect(money).toBeLessThan(67);
  });
  it('pay what they say: at once, by surprise, or a little each midnight', () => {
    const g = town(10), s = g.state, take = (card: string) => { const was = s.cash; s.offers = [{ id: 901, reason: 'x', cards: [card], cash: 1500 }]; expect(g.dispatch({ type: 'pickCard', offer: 901, card }).ok).toBe(true); return s.cash - was; };
    expect(take('m-grant')).toBe(1500);
    for (let i = 0; i < 50; i++) { const won = take('m-envelope'); expect(won).toBeGreaterThanOrEqual(750); expect(won).toBeLessThanOrEqual(3000); }
    expect(take('m-sponsor')).toBe(0); expect(cashText(CARD['m-sponsor'], 1500)).toBe('$300 every midnight for 8 days, $2,400 in all.');
    expect(s.sponsors).toEqual([{ daily: 300, days: 8 }]);
    for (let day = 7; day >= 0; day--) { const before = s.stats.earned; while (s.time % DAY !== DAY - 1) g.step(); g.step(); expect(s.stats.earned - before).toBeGreaterThanOrEqual(300); expect(s.sponsors).toEqual(day ? [{ daily: 300, days: day }] : []); }
    expect(s.taken).toEqual([]); expect(s.perks).toEqual([]);
  });
  it('come wrapped, and stay unwrapped once the player has looked', () => {
    const g = town(), s = g.state; drawOffer(s, 'x');
    const [o] = s.offers, cards = [...o.cards]; expect(o.open).toBeFalsy();
    expect(g.dispatch({ type: 'unwrap', offer: o.id }).ok).toBe(true); expect(g.dispatch({ type: 'unwrap', offer: -1 }).ok).toBe(false);
    expect(Game.load(g.save())!.state.offers[0]).toMatchObject({ open: true, cards });
  });
  it('are cut to two when an older save had three waiting, without losing anyone', () => {
    const s = JSON.parse(town().save()); s.version = 8; s.offers = [{ id: 901, reason: 'Level 9', cards: ['p-walk', 'p-growth', 'n-dj'], open: true }, { id: 902, reason: 'Level 10', cards: ['p-walk', 'p-land'] }];
    expect(Game.load(JSON.stringify(s))!.state.offers).toMatchObject([{ cards: ['p-walk', 'n-dj'], open: true }, { cards: ['p-walk', 'p-land'] }]);
    for (const hand of [['n-dj', 'p-walk', 'p-land'], ['p-walk', 'n-dj', 'p-land']]) expect(trimHand(hand)).toContain('n-dj');
    expect(trimHand(['p-walk', 'p-land', 'p-growth'])).toHaveLength(HAND);
  });
  it('track every notable person from unmet to gone, with the perk only while they live here', () => {
    const g = town(), s = g.state, how = () => notables(s).find((q) => q.card.id === 'n-tools')!;
    expect(notables(s)).toHaveLength(16); expect(notables(s).every((q) => q.state === 'unknown')).toBe(true);
    s.offers = [{ id: 901, reason: 'x', cards: ['n-tools', 'p-walk'] }]; g.dispatch({ type: 'pickCard', offer: 901, card: 'n-tools' });
    expect(how().state).toBe('coming'); expect(mod(s, 'upkeep')).toBe(1);
    for (let i = 0; i < 2 * DAY && how().state === 'coming'; i++) g.step();
    expect(how().state).toBe('here'); expect(how().person!.name).toBe('Nana Spanner'); expect(mod(s, 'upkeep')).toBe(0.8);
    g.dispatch({ type: 'evict', person: how().person!.id });
    expect(how()).toMatchObject({ state: 'gone', person: undefined }); expect(mod(s, 'upkeep')).toBe(1);
  });
  it('are worth more in money packs with Lucky Clover in town', () => {
    const s = town(10).state; s.perks = ['n-clover'];
    for (let i = 0; i < 40; i++) drawOffer(s, 'x');
    const packs = s.offers.filter((o) => o.cash); expect(packs.length).toBeGreaterThan(5); expect(packs.every((o) => o.cash === 10 * CARD_CASH * 1.5)).toBe(true);
  });
  it('add up when repeated, by less each time, and multiply across different cards', () => {
    const s = town().state;
    s.perks = ['p-growth', 'p-growth'];
    expect(modText('growth', mod(s, 'growth'))).toBe('+30%');
    s.perks.push('n-farmer');
    expect(mod(s, 'growth')).toBeCloseTo(1.3 * 1.15);
    expect(modWith(s, 'growth', 'p-growth')).toBeCloseTo((1.3 + 0.2 / 3) * 1.15);
    s.perks = ['p-happy', 'p-happy'];
    expect(mod(s, 'happy')).toBe(9);
    // However many there are, each still helps and land still costs something.
    for (let n = 0, last = 1; n < 60; n++) { s.perks.push('p-land'); expect(mod(s, 'land')).toBeLessThan(last); last = mod(s, 'land'); expect(last).toBeGreaterThan(0.05); }
  });
  it('keeps other copies when a notable person leaves', () => {
    const s = town().state;
    s.perks = ['p-happy', 'n-mayor', 'p-happy'];
    const p = index(s).people[0]; p.star = 'n-mayor';
    const g = new Game(s);
    expect(g.dispatch({ type: 'evict', person: p.id }).ok).toBe(true);
    expect(s.perks).toEqual(['p-happy', 'p-happy']);
  });
});

describe('a version 6 save', () => {
  const old = (change: (s: any) => void) => { const s = JSON.parse(town(12).save()); s.version = 6; delete s.blueprints; change(s); return Game.load(JSON.stringify(s))!.state; };
  it('keeps all it had, and gets a blueprint for each level that brought something else', () => {
    const s = old((q) => { q.taken = ['b-wool', 'p-growth', 'b-agave', 'n-mayor', 'b-villa']; q.perks = ['p-growth', 'n-mayor']; q.unlocked.push('pasture', 'textile', 'boutique', 'leather', 'villa'); q.crops.push('agave'); });
    expect(s.blueprints).toBe(11 - 3);
    expect(s.taken).toEqual(['p-growth', 'n-mayor']);
    expect(s.perks).toEqual(['p-growth', 'n-mayor']);
    for (const id of ['wool', 'agave', 'villa']) expect(planState(s, id)).toBe('known');
    // Garden Court came without the Highrise, which can still be chosen.
    expect(planState(s, 'highrise')).toBe('open');
  });
  it('swaps blueprints out of waiting offers, without dealing anyone twice', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = old((q) => { q.rng = seed; q.offers = [{ id: 901, reason: 'Level 3', cards: ['b-wool', 'b-fungi', 'p-walk'] }, { id: 902, reason: 'Level 4', cards: ['b-rice', 'c-cash', 'n-dj'] }, { id: 903, reason: 'Level 5', cards: ['c-cash'] }]; });
      expect(s.offers.map((o) => o.reason)).toEqual(['Level 3', 'Level 4', 'Level 5']);
      expect(s.offers[0].cards).toContain('p-walk'); expect(s.offers[1].cards).toContain('n-dj');
      const all = s.offers.flatMap((o) => o.cards), people = all.filter((id) => CARD[id].person);
      for (const o of s.offers) { expect(o.cards).toHaveLength(HAND); expect(new Set(o.cards).size).toBe(HAND); }
      expect(new Set(people).size).toBe(people.length);
    }
  });
  it('is only told about blueprints it can choose, however many it was given', () => {
    // A big town from before the tree, with almost everything built already.
    const s = old((q) => { q.level = 24; q.taken = ['b-wool', 'b-villa']; q.unlocked = STRUCTURE_LIST.map((d) => d.id).filter((d) => !['motel', 'hotel', 'station', 'airport'].includes(d)); q.crops = ALL_GOODS.filter((c) => c !== 'melon' && c !== 'saffron'); });
    expect(s.blueprints).toBe(21);
    expect(plansLeft(s)).toBe(8);
    expect(plansToChoose(s)).toBe(8);
    // The Airport needs level 20.
    s.level = 19;
    expect(plansToChoose(s)).toBe(7);
    const g = new Game(s); s.level = 24;
    for (let n = 8; n; n--) { expect(plansToChoose(s)).toBe(n); expect(choose(g, openPlans(s)[0].id).ok).toBe(true); }
    expect(plansToChoose(s)).toBe(0);
  });
  it('never owes blueprints', () => {
    expect(old((q) => { q.level = 2; q.taken = ['b-wool', 'b-fungi', 'b-rice']; }).blueprints).toBe(0);
  });
});

describe('a version 7 save', () => {
  // What levels took before they grew steeper.
  const before = (level: number) => (level - 1) * 120 + (((level - 1) * (level - 2)) / 2) * 30;
  const load = (level: number, into: number) => { const s = JSON.parse(town(level).save()); s.version = 7; s.stats.sales = (before(level) + into) * 50; return Game.load(JSON.stringify(s))!; };
  it('keeps its level and its progress, and carries on from there', () => {
    for (const level of [26, 30, 46, 67]) {
      const g = load(level, 400), s = g.state;
      expect(s.level).toBe(level);
      expect(levelProgress(s).now).toBe(400);
      const cards = s.offers.length; g.step(120);
      expect(s.level).toBe(level); expect(s.offers.length).toBe(cards);
      s.stats.sales += (levelProgress(s).need - levelProgress(s).now) * 50; g.step(60);
      expect(s.level).toBe(level + 1);
    }
  });
  it('changes nothing for smaller towns', () => {
    const s = load(20, 100).state;
    expect(s.headStart).toBeUndefined();
    expect(levelProgress(s).now).toBe(100);
  });
});

it('a level brings no blueprint once enough are saved for all that is left', () => {
  const g = town(30, 2), s = g.state;
  s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.crops = ALL_GOODS.filter((c) => c !== 'melon' && c !== 'saffron' && c !== 'pumpkin'); transitOf(s).open.push('bus', 'subway');
  const up = () => { s.stats.sales = (xpFor(s.level + 1) + 1) * 50; const from = s.level; while (s.level === from) g.step(); };
  up(); expect(s.blueprints).toBe(3);
  up(); expect(s.blueprints).toBe(3);
  expect(s.log.find((l) => l.text.includes('reached level 32'))!.text).not.toContain('blueprint');
});

it('a level brings one blueprint and one card', () => {
  const g = new Game(createState(3)), s = g.state;
  let levels = 0, chosen = 0, cards = 0;
  g.on((e) => { if (e.type === 'level') levels++; });
  for (let m = 1; m <= 10 * DAY; m++) {
    g.step();
    if (m % 60) continue;
    const before = PLANS.filter((p) => !p.free && isKnown(s, p)).length;
    cards += s.offers.length; botTurn(g);
    chosen += PLANS.filter((p) => !p.free && isKnown(s, p)).length - before;
  }
  expect(levels).toBeGreaterThan(3);
  expect(chosen + s.blueprints).toBe(s.level - 1);
  expect(cards).toBe(levels);
  expect(s.crops.every((c) => ALL_GOODS.includes(c)) && s.unlocked.every((d) => STRUCTURES[d])).toBe(true);
});
