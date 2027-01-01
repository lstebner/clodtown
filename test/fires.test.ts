import { describe, expect, it } from 'vitest';
import { BURN_TIME, DAY, Game, HOSE_TIME, createState, crews, defOf, happinessTarget, index, refundOf, rentOf, repairCost, statusOf, type Structure } from '../src/sim';
import { doorOf, isUsable } from '../src/sim/util';

/** A town with a fire station, a tended or empty one, and a few other places near and far. */
function town(staffed = true) {
  const g = new Game(createState(3)), s = g.state; s.cash = 1e6; s.owned = s.owned.map(() => true); s.unlocked.push('fire', 'highrise'); s.rev++;
  const put = (def: string, c: number, r: number) => { const q = g.dispatch({ type: 'build', def, c, r }); if (!q.ok) throw new Error(q.error); const x = s.structures[q.id!]; x.buildLeft = 1; x.lumberDue = 0; return x; };
  const home = put('apartment', 6, 4), station = put('fire', 7, 4), shop = put('arcade', 9, 4), far = put('arcade', 1, 5);
  for (let i = 0; i < 2 * DAY && !(index(s).staff.get(station.id)?.length && Object.values(s.vehicles).some((v) => v.kind === 'fire')); i++) g.step();
  for (const x of [home, station, shop, far]) { expect(isUsable(x)).toBe(true); x.fire = 0; }
  if (!staffed) g.dispatch({ type: 'setSlots', id: station.id, slots: 0 });
  s.weather = 'clear'; s.weatherUntil = s.time + 5 * DAY; g.step();
  return { g, s, home, station, shop, far };
}
const engine = (g: Game) => Object.values(g.state.vehicles).find((v) => v.kind === 'fire')!;
/** Runs until the fire is over, and says how long that took and how long the crew was at work. */
function burn(g: Game, x: Structure) { let all = 0, hosing = 0; while (x.fire && all < 2000) { g.step(); all++; if (engine(g).state === 'unloading') hosing++; } return { all, hosing }; }

describe('fires', () => {
  it('take longer to put out the further they have spread', () => {
    const early = town(), late = town();
    early.shop.fire = 1; late.shop.fire = 200;
    const a = burn(early.g, early.shop), b = burn(late.g, late.shop);
    expect(a.hosing).toBeGreaterThanOrEqual(HOSE_TIME[0]); expect(a.hosing).toBeLessThan(HOSE_TIME[0] + 10);
    expect(b.hosing).toBeGreaterThan(a.hosing + 35); expect(b.hosing).toBeLessThanOrEqual(HOSE_TIME[1]);
    expect(early.shop.ruined ?? late.shop.ruined).toBeUndefined();
  });
  it('can no longer wreck a place once the crew is there, and shrink from then on', () => {
    const { g, s, shop } = town(), v = engine(g);
    shop.fire = BURN_TIME - 1.5; Object.assign(v, { target: shop.id, state: 'toDest', trip: null, pos: doorOf(shop) });
    g.step(); expect(v.state).toBe('unloading'); expect(statusOf(s, shop).long).toContain('safe now');
    for (let last = shop.fire; shop.fire; last = shop.fire) { g.step(); expect(shop.fire).toBeLessThan(last); }
    expect(shop.ruined).toBeFalsy(); expect(isUsable(shop)).toBe(true);
  });
  it('spread at half speed in the rain', () => {
    const { g, s, shop } = town(false);
    shop.fire = 1; g.step(20); expect(shop.fire).toBe(21);
    s.weather = 'rain'; g.step(20); expect(shop.fire).toBe(31);
  });
  it('at a fire station are put out by its own crew', () => {
    const { g, station } = town();
    station.fire = 1; burn(g, station);
    expect(station.ruined).toBeFalsy(); expect(isUsable(station)).toBe(true);
  });
  it('wreck a place nobody saves, which costs nothing until it is repaired', () => {
    const { g, s, shop, far } = town(false);
    shop.level = 3; shop.fire = far.fire = BURN_TIME - 1; g.step();
    expect(shop.ruined).toBe(true); expect(isUsable(shop)).toBe(false); expect(statusOf(s, shop).short).toBe('burnt out');
    expect(shop.today.out).toBeLessThan(repairCost(shop));
    g.step(3 * DAY); expect(shop.ruined).toBe(true); // it waits for the player, for as long as that takes
    expect(g.dispatch({ type: 'upgrade', id: far.id })).toMatchObject({ ok: false });
    s.cash = repairCost(shop) - 1; expect(g.dispatch({ type: 'repair', id: shop.id }).ok).toBe(false); expect(shop.ruined).toBe(true);
    s.cash = 1e5; expect(g.dispatch({ type: 'repair', id: shop.id }).ok).toBe(true);
    expect(s.cash).toBe(1e5 - repairCost(shop)); expect(repairCost(shop)).toBe(Math.round(defOf(shop).cost * 0.25));
    expect(g.dispatch({ type: 'repair', id: shop.id }).ok).toBe(false);
    for (let i = 0; i <= DAY && shop.repairLeft; i++) g.step();
    expect(shop.level).toBe(3); expect(shop.fire || isUsable(shop)).toBeTruthy();
  });
  it('leave a wreck worth 10%, whatever its level', () => {
    const { s, shop } = town(); s.vehicles = {}; // lumber on its way would be refunded as well
    for (const level of [1, 3]) { shop.level = level; shop.ruined = true; expect(refundOf(s, shop)).toBe(Math.round(defOf(shop).cost * 0.1)); expect(repairCost(shop)).toBeLessThan(defOf(shop).cost * 0.9); }
  });
  it('do not turn anyone out of a wrecked home, or charge them rent for it', () => {
    const { g, s, home } = town(false);
    for (const p of index(s).people.filter((q) => q.kind === 'resident').slice(0, 2)) p.home = home.id;
    s.rev++;
    const living = index(s).homes.get(home.id)!.map((p) => p.id);
    expect(living.length).toBeGreaterThan(0); expect(rentOf(home)).toBeGreaterThan(0);
    home.ruined = true; home.today = { ...home.today, in: 0, out: 0 }; home.last = { ...home.last, in: 0, out: 0 };
    expect(happinessTarget(s, s.people[living[0]]).some((r) => r.label === 'Fire damage at home' && r.value < 0)).toBe(true);
    g.step(DAY);
    expect(home.last.in).toBe(0); expect(home.last.out).toBe(0);
    for (const id of living) expect(s.people[id]?.home).toBe(home.id);
    expect(index(s).homes.get(home.id)!.length).toBe(living.length); // and nobody new moves in
  });
  it('hold up an upgrade rather than undo it', () => {
    const { g, s, shop } = town(false);
    expect(g.dispatch({ type: 'upgrade', id: shop.id }).ok).toBe(true);
    shop.lumberDue = 0; shop.workLeft = shop.workTotal = 300; shop.ruined = true;
    expect([...crews(s).active, ...crews(s).waiting]).not.toContain(shop);
    g.dispatch({ type: 'repair', id: shop.id }); shop.repairLeft = 1; g.step(2);
    expect([...crews(s).active, ...crews(s).waiting]).toContain(shop);
  });
});
