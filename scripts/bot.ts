import { TRANSIT, onCoast, siteWait, stopWait, transitOpen, type Structure, buildWait, campaignCost, CAMPAIGNS, openPlans, crews, guideNow, guideSteps, topLevel, isCamp, isDepot, upgradeQuote, islandOf, STRUCTURES, cellPos, districtAt, districtCost, districtState, bedsOf, canBuyLand, defOf, index, isBuilt, clearCost, isOpen, landCost, quote, type Game, owed } from '../src/sim';

/** Improves whatever is busiest, as a player would: full homes, crowded venues, stretched warehouses. */
function upgradeBest(g: Game) {
  const s = g.state, ix = index(s);
  if (ix.structures.filter((x) => x.upgrading).length >= s.districts.length) return;
  let best: number | null = null, top = 0.5;
  for (const x of ix.structures) {
    if (!isBuilt(x) || x.level >= topLevel(x) || x.upgrading) continue;
    const d = defOf(x), cost = upgradeQuote(s, x).cost;
    if (s.cash < cost * 1.5 + 1000) continue;
    const net = x.last.in - x.last.out + x.last.goods;
    const score = isCamp(x) ? 2 : d.beds ? ((ix.homes.get(x.id)?.length ?? 0) / bedsOf(x) > 0.9 ? 1 : 0)
      : isDepot(x) ? s.jobs.filter((j) => j.vehicle === null).length / 10
      : (net / cost) * 8;
    if (score > top) { top = score; best = x.id; }
  }
  if (best) g.dispatch({ type: 'upgrade', id: best });
}

/** Lays one bus line, and later one subway line, along the busiest street and the busiest avenue. */
function layLine(g: Game) {
  const s = g.state, ix = index(s);
  for (const kind of ['bus', 'subway'] as const) {
    const lines = s.transit?.lines.filter((l) => l.kind === kind) ?? [], gap = kind === 'bus' ? 2 : 4;
    if (!transitOpen(s, kind) || lines.length > 1 || s.cash < TRANSIT[kind].stop * 20) continue;
    const near = (x: Structure) => x.last.visits + 2 * ((ix.homes.get(x.id)?.length ?? 0) + (ix.staff.get(x.id)?.length ?? 0)), across = !lines.length, busy = new Map<number, number>();
    for (const x of ix.structures) { const k = across ? x.r + 1 : x.c; busy.set(k, (busy.get(k) ?? 0) + near(x)); }
    const best = [...busy].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (best === undefined) continue;
    let line: number | null = null;
    const spots = Array.from({ length: 27 }, (_, i) => i - 6).filter((i) => i % gap === 0).map((i) => (across ? { x: i, y: best } : { x: best, y: i })).filter((q) => !stopWait(s, kind, q.x, q.y));
    if (spots.length < 3) continue;
    for (const at of spots) {
      if (g.dispatch({ type: 'buildStop', kind, line, ...at }).ok) line ??= s.transit!.lines.at(-1)!.id;
    }
  }
  // Another bus wherever people were left behind yesterday.
  if (s.time % 1440 < 60) for (const l of s.transit?.lines ?? []) if (l.last.left > 5 && l.last.left > l.last.rides * 0.1 && s.cash > TRANSIT[l.kind].car * 4) g.dispatch({ type: 'setCars', id: l.id, cars: l.cars + 1 });
}

/** Once a day, moves one farm from a crop that several grow to one that nobody does. */
function vary(g: Game) {
  const s = g.state, farms = index(s).structures.filter((x) => x.farm && isBuilt(x)), n = new Map<string, number>();
  if (s.time % 1440 >= 60) return;
  for (const x of farms) n.set(x.farm!.crop, (n.get(x.farm!.crop) ?? 0) + 1);
  for (const x of farms.sort((a, b) => b.id - a.id)) {
    const crop = n.get(x.farm!.crop)! > 1 && x.farm!.phase !== 'harvest' && defOf(x).crops!.find((c) => s.crops.includes(c) && !n.get(c));
    if (crop) { g.dispatch({ type: 'setCrop', id: x.id, crop }); return; }
  }
}

/** A plausible, unhurried player. Used to balance the game and to soak-test it. */
export function botTurn(g: Game, upgrades = true) {
  const s = g.state, ix = index(s);
  for (const o of [...s.offers]) g.dispatch({ type: 'pickCard', offer: o.id, card: o.cards[0] });
  // A different branch each level, so that every seed tries a bit of everything.
  for (let open = openPlans(s); open.length; open = openPlans(s)) g.dispatch({ type: 'choosePlan', plan: open[(s.level + s.seed) % open.length].id });
  for (const o of s.orders) if (!o.accepted) g.dispatch({ type: 'acceptOrder', id: o.id });
  if (s.ideas?.pitch) g.dispatch({ type: 'answerPitch', yes: true });
  if (s.cash < 500 && !owed(s) && s.time < 15 * 1440) g.dispatch({ type: 'borrow', amount: 1000 });
  if (owed(s) && s.cash > owed(s) + 1500) g.dispatch({ type: 'repay', amount: owed(s) });
  if (s.guide) {
    // Do as the guide says until it has nothing left to ask for.
    if (!s.guide.met) g.dispatch({ type: 'meet', person: ix.people[0]?.id ?? 0 });
    // It builds the lot at once, without waiting to be asked.
    const now = guideNow(s), step = guideSteps(s).find((q) => q.state === 'todo') ?? now;
    if (now && now.kind !== 'step') g.dispatch({ type: 'heardGuide', id: now.id });
    if (now?.short && now.loan) g.dispatch({ type: 'borrow', amount: Math.ceil(now.short / 100) * 100 });
    if (step?.def && step.state === 'todo') {
      const i = s.owned.findIndex((own, k) => own && !ix.grid.has(k));
      if (i >= 0) g.dispatch({ type: 'build', def: step.def, ...cellPos(i) });
      return;
    }
  }
  // The best campaign that costs less than a tenth of yesterday's takings, and a different one at each agency.
  const ads = ix.structures.filter((x) => defOf(x).campaigns), taken = new Set<string>();
  for (const x of ads) {
    const best = CAMPAIGNS.filter((c) => c.level <= x.level && !taken.has(c.id) && campaignCost(s, c) < (s.history.at(-1)?.in ?? 0) / 10).at(-1)?.id ?? null;
    if (best) taken.add(best);
    if ((x.campaign ?? null) !== best) g.dispatch({ type: 'setCampaign', id: x.id, campaign: best });
  }
  // A bakery needs wheat, so one farm for each grows it, as long as another still grows something else.
  const farms = ix.structures.filter((x) => x.def === 'farm' && isBuilt(x)), ovens = ix.structures.filter((x) => x.def === 'bakery' && isBuilt(x)).length;
  if (s.crops.includes('wheat') && farms.filter((x) => x.farm!.crop === 'wheat').length < Math.min(ovens, farms.length - 1)) g.dispatch({ type: 'setCrop', id: farms.filter((x) => x.farm!.crop !== 'wheat').at(-1)!.id, crop: 'wheat' });
  for (const x of ix.structures) if (x.ruined) g.dispatch({ type: 'repair', id: x.id });
  layLine(g);
  vary(g);
  // No use starting more than the crews can get to.
  const sites = ix.structures.filter((x) => !isBuilt(x) || x.upgrading).length;
  if (sites >= crews(s).limit) return;
  if (upgrades) upgradeBest(g);
  const n = (d: string) => ix.structures.filter((x) => x.def === d).length;
  const residents = ix.people.filter((p) => p.kind === 'resident').length;
  const beds = ix.structures.reduce((a, x) => a + (isCamp(x) ? 0 : bedsOf(x)), 0);
  const jobs = ix.structures.reduce((a, x) => a + (defOf(x).jobs ?? 0), 0);
  const order = ['warehouse', 'stand', 'arcade', 'park', 'lake', 'treefarm', 'mill', 'builders', 'fire', 'diner', 'dump', 'farm', 'sweets', 'juice', 'salad', 'pizza', 'cinema', 'pasture', 'textile', 'boutique', 'leather', 'mushroom', 'compost', 'grocery', 'sports', 'casino', 'depot', 'greenhouse', 'cafe', 'catcafe', 'chocolatier', 'vineyard', 'winery', 'winebar', 'department', 'aquarium', 'concert', 'villa', 'themepark'];
  // Things that bring people in, once there is a town for them to visit.
  order.splice(12, 0, 'motel', 'agency', 'fairground', 'station'); order.splice(24, 0, 'hotel', 'airport');
  order.splice(12, 0, 'bakery', 'skatepark', 'putt', 'pool', 'records', 'karts');
  order.splice(30, 0, 'statue', 'solar', 'water', 'wind');
  order.push('golf', 'zoo', 'monument');
  order.splice(16, 0, 'dock', 'cannery'); order.splice(34, 0, 'cruise'); order.splice(12, 0, 'port'); order.splice(24, 0, 'resort', 'springs', 'skilodge'); order.splice(18, 0, 'crabber', 'crabshack', 'saltworks', 'taffy', 'suntower', 'rally'); order.splice(20, 0, 'mine', 'gnomery', 'smith', 'jeweler');
  order.unshift(...s.unlocked.filter((d) => STRUCTURES[d].parts && !n(d)));
  // Anything that needs the sea waits until there is a block beside it, and a cannery waits for somebody to fish.
  const shore = s.owned.some((own, i) => own && !ix.grid.has(i) && onCoast(s, cellPos(i).c, cellPos(i).r));
  // A mine or a hot spring needs the right thing next door.
  const fits = (d: string, c: number, r: number) => !STRUCTURES[d].beside || !siteWait(s, d, c, r), room = (d: string) => s.owned.some((own, i) => own && !ix.grid.has(i) && fits(d, cellPos(i).c, cellPos(i).r));
  let want: string | undefined;
  if (n('warehouse') && beds - residents < 2 && residents < jobs + 2) want = s.unlocked.includes('skyscraper') && s.cash > 25000 ? 'skyscraper' : s.unlocked.includes('highrise') && residents > 30 ? 'highrise' : 'apartment';
  else if (residents >= jobs * 0.55) want = order.find((d) => s.unlocked.includes(d) && !buildWait(s, d) && (!STRUCTURES[d].coast || shore) && (d !== 'cannery' || n('dock') > 0) && (d !== 'gnomery' || n('mine') > 0) && (d !== 'crabshack' || n('crabber') > 0) && (d !== 'taffy' || n('saltworks') > 0) && room(d) && n(d) < (d === 'farm' || (d === 'treefarm' && s.crops.includes('orange')) ? 2 : 1) * s.districts.length)
    ?? ['stand', 'arcade', 'farm', 'park', 'diner', 'warehouse'].sort((a, b) => n(a) - n(b))[0];
  // Deliveries are piling up: more trucks come first.
  const waiting = s.jobs.filter((j) => j.vehicle === null).length;
  if (waiting > 30 && !ix.structures.some((x) => isDepot(x) && !isBuilt(x))) want = s.unlocked.includes('depot') && s.cash > 12000 ? 'depot' : 'warehouse';
  if (!want || s.cash < quote(s, want).cost + 250) return;
  const ugly = STRUCTURES[want].aura < -2;
  const free: [number, number][] = [];
  s.owned.forEach((own, i) => { const { c, r } = cellPos(i); if (own && !ix.grid.has(i)) free.push([c, r]); });
  // Fill districts in the order they were bought.
  const rank = ([c, r]: [number, number]) => s.districts.indexOf(districtAt(s, c, r)!.id);
  free.sort((a, b) => rank(a) - rank(b));
  const sea = free.filter(([c, r]) => onCoast(s, c, r)), inland = free.filter(([c, r]) => !onCoast(s, c, r));
  // The last block by the sea is kept for a dock, until there is one.
  const rest = sea.length === 1 && inland.length && !n('dock') ? inland : free;
  const spot = STRUCTURES[want].beside ? free.find(([c, r]) => fits(want!, c, r)) : STRUCTURES[want].coast ? sea[0] : ugly ? rest.at(-1) : rest[0];
  if (spot) { const [c, r] = spot; g.dispatch({ type: 'build', def: want, c, r }); }
  else {
    // Every block costs the same, so finish one district before starting on the next.
    const land = s.owned.flatMap((_, i) => { const { c, r } = cellPos(i); return canBuyLand(s, c, r) ? [[c, r] as [number, number]] : []; }).sort((a, b) => rank(a) - rank(b))[0];
    // Lakes and mountains wait until there is nothing else left, and plenty of money.
    const wild = land ? undefined : s.wild.flatMap((w) => w.cells.map(cellPos)).find(({ c, r }) => isOpen(s, c, r));
    if (wild && s.cash > clearCost(s, wild.c, wild.r) * 4) { g.dispatch({ type: 'clearLand', ...wild }); return; }
    if (land && s.cash > landCost(s)) { g.dispatch({ type: 'buyLand', c: land[0], r: land[1] }); return; }
  }
  if (free.length < 2) { const d = islandOf(s).districts.find((q) => districtState(s, q.id) === 'sale'); if (d && s.cash > districtCost(s) + 5000) g.dispatch({ type: 'buyDistrict', id: d.id }); }
}
