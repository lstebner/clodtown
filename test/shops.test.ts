import { describe, expect, it } from 'vitest';
import { ALL_GOODS, DAY, FORMS, GOODS, Game, PLAN, STRUCTURES, STRUCTURE_LIST, cellPos, createState, index, isKnown, openPlans, statusOf, type Good, type Structure } from '../src/sim';
import { growthFactor } from '../src/sim/production';
import { venueOpen } from '../src/sim/people';
import { wishable } from '../src/sim/travel';
import { answer, deckOf, saying } from '../src/ui/decks';

/** A town with money and every building, on a clear summer's day. */
function town() {
  const g = new Game(createState(3)), s = g.state;
  s.guide = undefined; s.cash = 1e6; s.unlocked = STRUCTURE_LIST.map((d) => d.id); s.owned = s.owned.map(() => true); s.weather = 'clear'; s.weatherUntil = Infinity; s.time = 14 * DAY + 720; s.rev++;
  return g;
}
function put(g: Game, def: string): Structure {
  const s = g.state, at = s.owned.findIndex((own, i) => own && !index(s).grid.has(i)), r = g.dispatch({ type: 'build', def, ...cellPos(at) });
  if (!r.ok) throw new Error(r.error);
  const x = s.structures[r.id!]; x.buildLeft = x.lumberDue = 0; s.rev++;
  return x;
}
const SHOPS: [string, Good[]][] = [['juice', ['orange', 'carrot']], ['salad', ['avocado', 'mushroom']], ['catcafe', ['coffee']], ['pizza', ['olive', 'wheat', 'mushroom']]];

describe('tree crops', () => {
  it('grow on tree farms, once the town has their blueprints', () => {
    const g = new Game(createState(1)), s = g.state; s.cash = 1e5; s.level = 7; s.blueprints = 2; s.unlocked.push('treefarm');
    const grove = put(g, 'treefarm'), grow = (crop: Good) => g.dispatch({ type: 'setCrop', id: grove.id, crop }).ok;
    expect(grow('orange')).toBe(false); expect(openPlans(s).some((p) => p.id === 'avocado')).toBe(false);
    for (const plan of ['orange', 'avocado']) { expect(g.dispatch({ type: 'choosePlan', plan }).ok).toBe(true); expect(grow(plan as Good)).toBe(true); }
  });
  it('can never be had before there is a tree farm to grow them on', () => { expect(PLAN.orange.level!).toBeGreaterThanOrEqual(PLAN.timber.level!); });
  it('ripen, and bring in a harvest', () => {
    for (const crop of ['orange', 'avocado', 'banana', 'peach', 'almond', 'maple', 'olive'] as const) {
      const g = town(), s = g.state; s.crops.push(crop); put(g, 'apartment'); const grove = put(g, 'treefarm');
      expect(g.dispatch({ type: 'setCrop', id: grove.id, crop }).ok).toBe(true);
      for (let d = 0; d < 16 && !grove.farm!.harvests; d++) { g.step(DAY); s.weather = 'clear'; }
      expect(grove.farm!.harvests, crop).toBeGreaterThan(0);
    }
  });
  it('mostly stop for the snow, but maple syrup runs faster', () => {
    const g = town(), s = g.state, x = put(g, 'treefarm'), speed = (crop: Good, weather: 'clear' | 'snow') => { x.farm!.crop = crop; s.weather = weather; return growthFactor(s, x); };
    expect(speed('maple', 'snow')).toBeGreaterThan(speed('maple', 'clear'));
    for (const crop of ['banana', 'peach', 'olive'] as const) expect(speed(crop, 'snow'), crop).toBe(0);
  });
  it('are added to a version 13 town too', () => {
    const g = town(), old = JSON.parse(g.save()); old.version = 13; for (const k of ['banana', 'olive', 'maple']) { delete old.market[k]; delete old.keep[k]; }
    const n = Game.load(JSON.stringify(old))!; for (const k of ALL_GOODS) { expect(n.state.market[k], k).toBeGreaterThan(0); expect(n.state.keep[k], k).toBeGreaterThanOrEqual(0); }
  });
  it('are added to the market of a version 12 town, which keeps everything else', () => {
    const g = town(), old = JSON.parse(g.save()); old.version = 12; old.market.corn = 0.7; old.keep.corn = 5;
    for (const k of ['orange', 'avocado']) { delete old.market[k]; delete old.keep[k]; }
    const n = Game.load(JSON.stringify(old))!;
    for (const k of ALL_GOODS) { expect(n.state.market[k], k).toBeGreaterThan(0); expect(n.state.keep[k], k).toBeGreaterThanOrEqual(0); }
    expect(n.state.market.corn).toBe(0.7); expect(n.state.keep.corn).toBe(5); expect(n.state.crops).not.toContain('orange');
    n.step(DAY); expect(Number.isFinite(n.state.cash) && Number.isFinite(n.state.market.orange)).toBe(true);
  });
});

describe('the juice, salad and pizza shops and the cat cafe', () => {
  it('open once there is something to sell', () => {
    for (const [def, goods] of SHOPS) for (const good of goods) {
      const g = town(), s = g.state, x = put(g, def);
      for (const p of index(s).people.filter((q) => q.kind === 'resident' && !q.job).slice(0, 2)) Object.assign(p, { job: x.id, at: x.id, doing: 'work', trip: null, shift: 'early', until: s.time + 200 });
      s.rev++;
      expect(statusOf(s, x), def).toMatchObject({ short: 'sold out' }); expect(venueOpen(s, x), def).toBe(false);
      x.stock[good] = 10; s.rev++;
      expect(venueOpen(s, x), `${def} ${good}`).toBe(true);
    }
  });
  it('are stocked by truck, and find customers', () => {
    for (const [def, [good]] of SHOPS) {
      const g = town(), s = g.state, house = put(g, 'warehouse'), x = put(g, def); for (let i = 0; i < 3; i++) put(g, 'apartment');
      let sold = 0;
      for (let d = 0; d < 10; d++) { house.stock[good] = 100; g.step(DAY); s.weather = 'clear'; sold += x.last.visits; }
      expect(sold, def).toBeGreaterThan(5);
    }
  });
  it('are only wished for once the town can build them, and a bubble leads to each', () => {
    const fresh = createState(1), g = town(), s = g.state;
    for (const [def] of SHOPS) {
      const { tag } = STRUCTURES[def].venue!;
      expect(wishable(fresh)).not.toContain(tag); expect(wishable(s)).toContain(tag);
      expect(answer(s, `want-${tag}`)).toEqual({ card: def }); expect(saying(s, `want-${tag}`)).toMatch(/^I'd love a /); expect(deckOf(def)).toBe('shops');
    }
  });
  it('each have something of their own to invent, from goods that can be had', () => {
    for (const [def] of SHOPS) expect(FORMS.some((f) => f.shop === def && !FORMS.some((q) => q.id === f.id && q.shop !== def)), def).toBe(true);
    for (const k of ['orange', 'avocado', 'banana', 'peach', 'almond', 'olive'] as const) { expect(GOODS[k].food).toBe(true); expect(FORMS.filter((f) => f.main.includes(k)).length, k).toBeGreaterThan(3); }
  });
  it('have a blueprint each', () => { const s = town().state; s.crops.push('olive'); for (const id of ['juice', 'salad', 'cats', 'pizza']) expect(isKnown(s, PLAN[id])).toBe(true); });
});
