import { describe, expect, it } from 'vitest';
import { ALL_GOODS, BRANCHES, CARD, CARDS, DAY, Game, PLAN, PLANS, START_CROPS, START_UNLOCKED, STRUCTURES, STRUCTURE_LIST, createState, index, isKnown, mod, modText, modWith, openPlans, planState, planWait } from '../src/sim';
import { drawOffer } from '../src/sim/town';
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
    expect(PLANS.filter((p) => isKnown(s, p)).map((p) => p.id)).toEqual(PLANS.filter((p) => p.free && !p.level).map((p) => p.id));
    expect(PLANS.filter((p) => p.free && !p.level).flatMap((p) => p.unlock!).sort()).toEqual([...START_UNLOCKED].sort());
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
        for (const p of PLANS) if (p.free && p.level === level) s.unlocked.push(...p.unlock!);
        const open = openPlans(s);
        expect(open.length, `level ${level}, seed ${seed}`).toBeGreaterThan(0);
        expect(choose(g, open[(seed * 7 + level * 13) % open.length].id).ok).toBe(true);
        left--;
      }
      expect(openPlans(s)).toEqual([]);
      expect(STRUCTURE_LIST.every((d) => s.unlocked.includes(d.id))).toBe(true);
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
});

describe('cards', () => {
  it('never run out, and there is only one of each person', () => {
    const g = town(), s = g.state;
    for (let i = 0; i < 150; i++) {
      // Several offers can wait at once, and all of them may be taken.
      for (let k = 0; k < 3; k++) drawOffer(s, 'x');
      for (const o of [...s.offers]) {
        expect(o.cards).toHaveLength(3);
        expect(new Set(o.cards).size).toBe(3);
        expect(g.dispatch({ type: 'pickCard', offer: o.id, card: o.cards[2 - (i % 3)] }).ok).toBe(true);
      }
    }
    for (const c of CARDS) if (c.person) expect(s.taken.filter((id) => id === c.id)).toHaveLength(1);
    expect(s.taken).toHaveLength(450);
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
      for (const o of s.offers) { expect(o.cards).toHaveLength(3); expect(new Set(o.cards).size).toBe(3); }
      expect(new Set(people).size).toBe(people.length);
    }
  });
  it('never owes blueprints', () => {
    expect(old((q) => { q.level = 2; q.taken = ['b-wool', 'b-fungi', 'b-rice']; }).blueprints).toBe(0);
  });
});

it('a level brings one blueprint and one card', () => {
  const g = new Game(createState(3)), s = g.state;
  let levels = 0, chosen = 0;
  g.on((e) => { if (e.type === 'level') levels++; });
  for (let m = 1; m <= 10 * DAY; m++) {
    g.step();
    if (m % 60) continue;
    const before = PLANS.filter((p) => !p.free && isKnown(s, p)).length;
    botTurn(g);
    chosen += PLANS.filter((p) => !p.free && isKnown(s, p)).length - before;
  }
  expect(levels).toBeGreaterThan(3);
  expect(chosen + s.blueprints).toBe(s.level - 1);
  expect(s.taken.length + s.offers.length).toBe(levels);
  expect(s.crops.every((c) => ALL_GOODS.includes(c)) && s.unlocked.every((d) => STRUCTURES[d])).toBe(true);
});
