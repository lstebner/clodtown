import { blockOf, campWithRoom, isCamp } from './camp';
import { COLS, DEFAULT_KEEP, DEVELOP, DISTRICT_PRICES, HIGH_PRICE, LANDFORMS, DRIVE_SPEED, HAND, LUMBER_KEEP, LUMBER_PRICE, LUMBER_SHARE, QUICK_BUILD_TIME, QUICK_BUILDS, REFUND, REFUND_STEP, RUIN_REFUND, DAY, ROWS, SAVE_VERSION, START_CASH, UPGRADE_COST, WORLD, CAMP_PRICE } from './config';
import { borrow, canBorrow, isBehind, newBank, payBank } from './bank';
import { answerPitch } from './ideas';
import { steepXp, trackPeak, xpFor, xpOf } from './level';
import { GOODS, ALL_GOODS, CAMPAIGN, CARD, CROPS, DISTRICTS, ISLANDS, LEVEL_UNLOCKS, PAINTS, STRUCTURES, STRUCTURE_LIST, START_CROPS, START_UNLOCKED } from './data';
import { salvage, saleQuote, sellGoods, stopSale, lumberGap, lumberPrice, lumberRoom, releaseCrew, sendSupplier, supplySite, townLumber, updateLogistics } from './logistics';
import { hire, jobHunt, makePerson, settle, updateArrivals, updatePeople, vacancy } from './people';
import { repairCost, updateStructures } from './production';
import { choosePlan } from './plans';
import { noteGuide } from './guide';
import { applyTransit, updateTransit } from './transit';
import { fillHand, takeCard, trimHand } from './cards';
import { updateTown } from './town';
import type { Climate, Command, Emit, GameState, Good, Opening, Person, Result, SimEvent, Structure } from './types';
import { byWater, cell, cellPos, clamp, cropsFor, dayOf, deed, defOf, districtAt, doorById, doorOf, earn, index, isBuilt, isDepot, isDeveloped, isOpen, log, makeTrip, maxJobs, mod, interrupt, nameRoads, onCoast, place, think, topLevel, islandOf, huntOf, digsFor } from './util';
import { clearWild, layLand, wildAt, isBeside, besideWhat, stranded } from './wild';
import { islandsForSale, learnClimate, lend, meetKin, packWorld, sail, townsOf, unpackWorld, welcome } from './world';

export function createState(seed = 1, town = 'Modtown', opening: Opening = 'settled', island = 'home', time = 7 * 60): GameState {
  const { start: first, districts } = ISLANDS[island], s: GameState = {
    version: SAVE_VERSION, seed, rng: seed | 0, nextId: 1, rev: 0, town, time, cash: START_CASH,
    weather: 'clear', weatherUntil: time + 600, rainedUntil: 0,
    ...(island !== 'home' && { island }), districts: districts.filter((d) => !d.needs.length).map((d) => d.id),
    owned: Array.from({ length: WORLD.cols * WORLD.rows }, (_, i) => {
      const { c, r } = cellPos(i);
      return c >= first.c0 && c <= first.c1 && r >= first.r0 && r <= first.r1;
    }),
    wild: [],
    structures: {}, people: {}, vehicles: {}, jobs: [], scenes: [],
    unlocked: [...START_UNLOCKED], crops: [...START_CROPS], perks: [], taken: [], waitingStars: [], blueprints: 0, offers: [], goalsDone: [], level: 1, peakPop: 4, flow: { in: 0, out: 0 }, orders: [],
    market: Object.fromEntries(ALL_GOODS.map((g) => [g, 1])) as Record<Good, number>,
    keep: Object.fromEntries(ALL_GOODS.map((g) => [g, g === 'lumber' ? LUMBER_KEEP : DEFAULT_KEEP])) as Record<Good, number>,
    streets: [], combos: [], buzz: {}, log: [], history: [], rating: 40, visitorSat: 55, festivalUntil: 0, brokeDays: 0, bank: newBank(),
    stats: { visitors: 0, sales: 0, exports: 0, deliveries: 0, built: 0, harvests: 0, upgrades: 0, earned: 0, spent: 0, goods: 0 },
    counted: { cash: dayOf(time), goods: dayOf(time) }, best: null, asked: [], achieved: {}, touched: time,
  };
  s.streets = nameRoads(s); s.wild = layLand(s);
  // Both openings are shown around. A head start only means that some of it is done.
  s.guide = { met: false, helped: [], seen: [], told: [] };
  if (opening === 'fresh') {
    // The money the home and farm would have cost, for the player to spend their own way.
    s.cash += STRUCTURES.apartment.cost + STRUCTURES.farm.cost;
    s.quick = QUICK_BUILDS;
    const camp = campWithRoom(s, 1)!;
    for (let i = 0; i < 4; i++) {
      const p = makePerson(s, 'resident');
      settle(s, p, camp);
      // They walk in through the gate, one after another.
      p.at = null; p.until = s.time + 1 + i * 5; p.wallet = 90; p.hunger = Math.min(p.hunger, 25);
    }
    s.rev++;
    s.log = [];
    log(s, 'Four founders have arrived with tents and big plans.', 'good');
    return s;
  }
  // Somewhere to live and something growing, so there is life from the first second.
  const flats = place(s, 'apartment', 1, 2); flats.name = 'Founders House';
  const farm = place(s, 'farm', 2, 1);
  flats.buildLeft = farm.buildLeft = 0;
  for (let i = 0; i < 4; i++) {
    const p = makePerson(s, 'resident');
    settle(s, p, flats);
    p.pos = doorOf(flats); p.at = flats.id; p.wallet = 90;
  }
  s.rev++;
  jobHunt(s);
  s.rev++;
  s.log = [];
  log(s, 'The first four residents have unpacked. The farm is hiring.', 'good');
  return s;
}

// ---- prices the UI needs to show
export interface Quote { /** Everything payable now. */ cost: number; cash: number; lumber: number; own: number; buy: number; buyCost: number; /** Lumber the site will wait for instead of buying. */ wait: number }
/** Splits a listed price into cash and lumber, using the town's lumber before buying more. */
function split(s: GameState, full: number, site?: Structure): Quote {
  const lumber = Math.max(1, Math.round((full * LUMBER_SHARE) / LUMBER_PRICE));
  const own = Math.min(lumber, townLumber(s, site)), wait = s.waitLumber ? lumber - own : 0, buy = lumber - own - wait, buyCost = buy * lumberPrice(s);
  const cash = full - lumber * LUMBER_PRICE;
  return { cost: cash + buyCost, cash, lumber, own, buy, buyCost, wait };
}
/** Why another of these can't be built, or null if it can. */
export function buildWait(s: GameState, def: string): string | null {
  const d = STRUCTURES[def], name = d.name.toLowerCase();
  if (d.only && index(s).structures.some((x) => x.def === def)) return `A town can only have one ${name}.`;
  if (d.climate && d.climate !== islandOf(s).climate) return `${d.name.endsWith('s') ? `${d.name} only work` : `A ${name} only works`} ${ONLY_IN[d.climate]}.`;
  if (!d.crops) return null;
  const grows = cropsFor(s, d);
  return !grows.length ? `${BAD_SOIL[islandOf(s).climate]} for a ${name}.` : !grows.some((g) => s.crops.includes(g)) ? `Nothing you know for a ${name} will grow here.` : null;
}
/** Why a building can't go on a particular block, or null if it can. */
export function siteWait(s: GameState, def: string, c: number, r: number): string | null {
  const d = STRUCTURES[def], it = d.name.endsWith('s') ? `${d.name} have` : `A ${d.name.toLowerCase()} has`;
  return d.coast && !onCoast(s, c, r) ? (byWater(s, c, r) ? "There isn't room for a pier here." : `${it} to be by the sea.`) : d.beside && !isBeside(s, d.beside, c, r) ? `${it} to be beside a ${besideWhat(s, d)}.` : null;
}
/** Why some crops won't do here. */
const ONLY_IN: Record<Climate, string> = { mild: 'at home', tropical: 'in the tropics', volcanic: 'beside a volcano', northern: 'up north', desert: 'in the desert' };
const BAD_SOIL: Record<Climate, string> = { desert: "It's much too dry here", northern: "It's much too cold here", mild: "It's too cold here", tropical: "It's too warm here", volcanic: 'The soil here is all ash, which is no good' };
export const quote = (s: GameState, def: string) => split(s, STRUCTURES[def].cost);
/** Homes a camp can be turned into: anything unlocked with room for everyone in it. */
export const campOptions = (s: GameState) => STRUCTURE_LIST.filter((d) => (d.beds ?? 0) >= STRUCTURES.camp.beds! && s.unlocked.includes(d.id));
const upgradePrice = (x: Structure, to = 'apartment') => Math.round(isCamp(x) ? STRUCTURES[to].cost * CAMP_PRICE : defOf(x).cost * UPGRADE_COST[x.level - 1]);
export const upgradeQuote = (s: GameState, x: Structure, to?: string) => split(s, upgradePrice(x, to), x);
/** What developing the next block costs. The price climbs with every block the town has developed, in any district. */
export function landCost(s: GameState) {
  const done = s.owned.reduce((n, o) => n + +o, 0) - startBlocks(s);
  return Math.round((DEVELOP.first + Math.max(0, done) * DEVELOP.step) * mod(s, 'land'));
}
/** What draining or flattening a block costs, if there is a lake or mountain on it. It still has to be developed after that. */
export function clearCost(s: GameState, c: number, r: number) {
  const w = wildAt(s, c, r);
  return w ? Math.round(LANDFORMS[w.kind].clear * mod(s, 'land')) : 0;
}
const startBlocks = (s: GameState) => { const q = islandOf(s).start; return (q.c1 - q.c0 + 1) * (q.r1 - q.r0 + 1); };
export const districtCost = (s: GameState) => Math.round((DISTRICT_PRICES[s.districts.length - 1] ?? DISTRICT_PRICES[DISTRICT_PRICES.length - 1]) * mod(s, 'land'));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const touchesRoad = (s: GameState, c: number, r: number) => SIDES.some(([dc, dr]) => isDeveloped(s, c + dc, r + dr));
/** Why a district can't be bought yet, or null if it can. */
export function districtWait(s: GameState, id: string): string | null {
  const all = islandOf(s).districts, d = all.find((q) => q.id === id)!;
  if (!d.needs.some((n) => s.districts.includes(n))) return `Buy ${d.needs.map((n) => all.find((q) => q.id === n)!.name).join(' or ')} first.`;
  // Without a road to it, nothing there could be developed. A road to the foot of a mountain is no use.
  for (let i = 0; i < s.owned.length; i++) { const { c, r } = cellPos(i); if (districtAt(s, c, r) === d && !wildAt(s, c, r) && touchesRoad(s, c, r)) return null; }
  return "The town's roads don't reach it yet. Develop a block along its edge first.";
}
export function districtState(s: GameState, id: string): 'open' | 'sale' | 'later' {
  return s.districts.includes(id) ? 'open' : districtWait(s, id) ? 'later' : 'sale';
}
/** Whether a block can be developed: the town has the rights to it, no lake or mountain is in the way, and a road can be continued to it. */
export const canBuyLand = (s: GameState, c: number, r: number) => isOpen(s, c, r) && !isDeveloped(s, c, r) && !wildAt(s, c, r) && touchesRoad(s, c, r);
/** What demolishing pays, as a share of the building's price. Each upgrade raises it. */
export const refundShare = (x: Structure) => x.ruined ? RUIN_REFUND : REFUND + REFUND_STEP * (x.level - 1);
/** Unfinished sites and upgrades give back most of their cash; lumber still on the road is refunded too. */
export function refundOf(s: GameState, x: Structure) {
  const full = defOf(x).cost, onRoad = Object.values(s.vehicles).reduce((n, v) => n + (v.target === x.id ? v.value ?? 0 : 0), 0);
  const work = x.upgrading ? upgradePrice(x, x.becomes) * (1 - LUMBER_SHARE) * 0.9 : 0;
  return Math.round(work + (isBuilt(x) ? full * refundShare(x) : full * (1 - LUMBER_SHARE) * 0.9) + onRoad * 0.9);
}
const short = (s: GameState, cost: number) => {
  const need = Math.ceil(cost - s.cash);
  return no(`You need $${need} more.${canBorrow(s) >= need ? ' The bank could lend it.' : ''}`);
};

const no = (error: string): Result => ({ ok: false, error });
const OK: Result = { ok: true };

export function apply(s: GameState, cmd: Command): Result {
  const x = 'id' in cmd && typeof cmd.id === 'number' ? s.structures[cmd.id] : undefined;
  const p = 'person' in cmd ? s.people[cmd.person] : undefined;
  switch (cmd.type) {
    case 'build': {
      if (!STRUCTURES[cmd.def] || !s.unlocked.includes(cmd.def)) return no('That blueprint is still locked.');
      if (!isDeveloped(s, cmd.c, cmd.r)) return no('That block has not been developed yet.');
      if (index(s).grid.has(cell(cmd.c, cmd.r))) return no('That block is taken.');
      const only = buildWait(s, cmd.def) ?? siteWait(s, cmd.def, cmd.c, cmd.r);
      if (only) return no(only);
      const q = quote(s, cmd.def);
      if (s.cash < q.cost) return short(s, q.cost);
      earn(s, -q.cash);
      const site = place(s, cmd.def, cmd.c, cmd.r);
      site.lumberDue = q.lumber; site.turn = s.time; site.waits = s.waitLumber; site.homemade = !q.buy || undefined;
      if (s.quick) { s.quick--; site.buildLeft = site.buildTotal = Math.min(site.buildTotal, QUICK_BUILD_TIME); }
      supplySite(s, site, q.lumber);
      return { ok: true, id: site.id };
    }
    case 'buyLand': {
      if (isDeveloped(s, cmd.c, cmd.r)) return no('That block is already developed.');
      if (!isOpen(s, cmd.c, cmd.r)) return no("The town doesn't have the rights to that land.");
      const wild = wildAt(s, cmd.c, cmd.r);
      if (wild) return no(`${wild.name} is in the way.`);
      if (!canBuyLand(s, cmd.c, cmd.r)) return no('It has to touch a block that is already developed.');
      const cost = landCost(s);
      if (s.cash < cost) return short(s, cost);
      earn(s, -cost); s.owned[cell(cmd.c, cmd.r)] = true;
      return OK;
    }
    case 'clearLand': {
      if (!isOpen(s, cmd.c, cmd.r)) return no("The town doesn't have the rights to that land.");
      const cost = clearCost(s, cmd.c, cmd.r);
      const wild = wildAt(s, cmd.c, cmd.r);
      if (!wild) return no('There is nothing to clear there.');
      if (wild.kind === 'volcano') return no(`${wild.name} isn't going anywhere.`);
      const digging = stranded(s, cmd.c, cmd.r);
      if (digging) return no(defOf(digging).digs ? `${digging.name} is still digging under there.` : `${digging.name} needs that ${wild.kind}.`);
      if (s.cash < cost) return short(s, cost);
      const { was, gone } = clearWild(s, cmd.c, cmd.r)!;
      earn(s, -cost);
      if (gone) log(s, was.kind === 'lake' ? `The last of ${was.name} has been drained.` : `${was.name} is flat now.`, 'meh');
      return OK;
    }
    case 'buyDistrict': {
      const d = islandOf(s).districts.find((q) => q.id === cmd.id);
      if (!d || districtState(s, d.id) === 'open') return no('The town already has that district.');
      const wait = districtWait(s, d.id);
      if (wait) return no(wait);
      if (s.cash < districtCost(s)) return short(s, districtCost(s));
      earn(s, -districtCost(s));
      s.districts.push(d.id);
      log(s, `${s.town} has grown: the ${d.name} district is ours to develop.`, 'good');
      return OK;
    }
    case 'demolish': {
      if (!x) return no('That structure is gone.');
      earn(s, refundOf(s, x));
      demolish(s, x);
      return OK;
    }
    case 'repair': {
      if (!x?.ruined) return no('Nothing there needs repairs.');
      const cost = repairCost(x);
      if (s.cash < cost) return short(s, cost);
      earn(s, -cost, x);
      x.ruined = undefined; x.repairLeft = DAY; s.rev++;
      return OK;
    }
    case 'upgrade': {
      if (!x || !isBuilt(x)) return no('Wait until it is finished.');
      if (x.level >= topLevel(x)) return no('Already at the top level.');
      if (x.ruined) return no('Repair the fire damage first.');
      if (x.upgrading) return no('An upgrade is already on the way.');
      if (isCamp(x) && cmd.to && !campOptions(s).some((d) => d.id === cmd.to)) return no("The camp can't become that.");
      const q = upgradeQuote(s, x, cmd.to);
      if (s.cash < q.cost) return short(s, q.cost);
      earn(s, -q.cash);
      x.upgrading = true; x.lumberDue = q.lumber; x.turn = s.time; x.waits = s.waitLumber;
      if (isCamp(x)) x.becomes = cmd.to ?? 'apartment';
      supplySite(s, x, q.lumber);
      return OK;
    }
    case 'setWaitLumber': s.waitLumber = cmd.wait || undefined; return OK;
    case 'importLumber': {
      if (!x?.waits || !x.lumberDue) return no('That site is not waiting for lumber.');
      const { qty, cost } = lumberGap(s, x);
      if (s.cash < cost) return short(s, cost);
      x.waits = undefined;
      if (qty) sendSupplier(s, x, qty);
      return OK;
    }
    case 'buildFirst': {
      if (!x || (isBuilt(x) && !x.upgrading)) return no('Nothing is being built there.');
      x.turn = Math.min(...index(s).structures.map((q) => q.turn ?? 0)) - 1;
      return OK;
    }
    case 'setPrice': if (!x) return no('That structure is gone.'); x.price = clamp(cmd.price, 0.5, 1.5); return OK;
    case 'setSlots': {
      if (!x) return no('That structure is gone.');
      x.slots = clamp(Math.round(cmd.slots), 0, maxJobs(x));
      const staff = Object.values(s.people).filter((q) => q.job === x.id);
      for (const q of staff.slice(x.slots)) { q.job = null; interrupt(s, q); }
      return OK;
    }
    case 'setCrop': {
      if (!x?.farm || !CROPS[cmd.crop] || !defOf(x).crops!.includes(cmd.crop) || !s.crops.includes(cmd.crop)) return no("That farm can't grow this.");
      if (!cropsFor(s, defOf(x)).includes(cmd.crop)) return no(CROPS[cmd.crop]!.climate ? `${GOODS[cmd.crop].name[0].toUpperCase()}${GOODS[cmd.crop].name.slice(1)} only grow ${ONLY_IN[CROPS[cmd.crop]!.climate!]}.` : `${BAD_SOIL[islandOf(s).climate]} for that.`);
      if (x.farm.crop === cmd.crop) return OK;
      // Per the design doc, changing crops destroys what is in progress. The barn is cleared too.
      delete x.stock[x.farm.crop];
      s.jobs = s.jobs.filter((j) => j.from !== x.id || j.loaded);
      x.farm = { crop: cmd.crop, phase: 'till', progress: 0, harvests: 0, compost: false };
      return OK;
    }
    case 'setDig': {
      if (!x || !digsFor(s, defOf(x)).some((q) => q.good === cmd.good)) return no("There's none of that down there.");
      if (huntOf(x)!.good === cmd.good) return OK;
      // As with crops, the shed is cleared out to make room.
      delete x.stock[huntOf(x)!.good];
      s.jobs = s.jobs.filter((j) => j.from !== x.id || j.loaded);
      x.dig = cmd.good; x.progress = 0;
      return OK;
    }
    case 'setCampaign': {
      const c = cmd.campaign === null ? null : CAMPAIGN[cmd.campaign];
      if (!x || !defOf(x).campaigns || c === undefined) return no("That can't run a campaign.");
      if (c && c.level > x.level) return no(`${c.name} needs a level ${c.level} agency.`);
      x.campaign = c?.id;
      return OK;
    }
    case 'rename': if (!x) return no('That structure is gone.'); x.name = cmd.name.trim().slice(0, 24) || defOf(x).name; return OK;
    case 'paint': {
      if (!x) return no('That structure is gone.');
      if (cmd.colour && !PAINTS.includes(cmd.colour)) return no('There is no such colour.');
      const coat = { ...x.paint, [cmd.part]: cmd.colour ?? undefined };
      x.paint = coat.wall || coat.trim ? coat : undefined;
      return OK;
    }
    case 'paintAll': {
      if (!x) return no('That structure is gone.');
      for (const q of index(s).structures) if (q.def === x.def) q.paint = x.paint && { ...x.paint };
      return OK;
    }
    case 'meet': if (p && s.guide) s.guide.met = true; return OK;
    case 'heardGuide': if (s.guide) s.guide.told = [...new Set([...s.guide.told ?? [], cmd.id])]; return OK;
    case 'endGuide': s.guide = undefined; return OK;
    case 'renameTown': s.town = cmd.name.trim().slice(0, 24) || 'Modtown'; return OK;
    case 'assignJob': {
      if (!p || p.kind !== 'resident') return no('Only residents can work.');
      if (cmd.job === null) { p.job = null; p.pinned = false; interrupt(s, p); return OK; }
      const to = s.structures[cmd.job];
      if (!to || !isBuilt(to) || to.ruined) return no('That workplace is not open.');
      if (p.job === to.id) return OK;
      if (Object.values(s.people).filter((q) => q.job === to.id).length >= to.slots) return no(`${to.name} has no open positions.`);
      hire(s, p, to); p.pinned = true; interrupt(s, p);
      return OK;
    }
    case 'evict': {
      if (!p || p.kind !== 'resident') return no('They do not live here.');
      leaveTown(s, p);
      log(s, `${p.name} was asked to leave town.`, 'bad');
      return OK;
    }
    case 'invite': {
      if (!p || p.kind !== 'visitor') return no('They already live here.');
      if (p.happiness < 50) return no(`${p.name} isn't enjoying the visit enough to stay.`);
      const home = vacancy(s);
      if (!home) return no('There are no free beds.');
      settle(s, p, home);
      return OK;
    }
    case 'unwrap': {
      const o = s.offers.find((q) => q.id === cmd.offer);
      if (!o) return no('That offer is gone.');
      o.open = true;
      return OK;
    }
    case 'pickCard': {
      const o = s.offers.find((q) => q.id === cmd.offer);
      if (!o || !o.cards.includes(cmd.card)) return no('That offer is gone.');
      s.offers = s.offers.filter((q) => q !== o);
      takeCard(s, cmd.card, o.cash);
      return OK;
    }
    case 'choosePlan': {
      const wrong = choosePlan(s, cmd.plan);
      return wrong ? no(wrong) : OK;
    }
    case 'renameInvention': {
      const d = s.ideas?.made.find((q) => q.id === cmd.id), name = cmd.name.trim().slice(0, 34);
      if (!d) return no('Nobody remembers that one.');
      if (name) d.name = name;
      return OK;
    }
    case 'answerPitch': return answerPitch(s, cmd.yes) ? OK : no('That idea has gone.');
    case 'setKeep': s.keep[cmd.good] = clamp(Math.round(cmd.keep), 0, 9999); return OK;
    case 'autoSell': s.hold = [...(s.hold ?? []).filter((g) => g !== cmd.good), ...(cmd.on ? [] : [cmd.good])]; return OK;
    case 'sellGoods': {
      const { qty } = saleQuote(s, cmd.good, cmd.qty);
      if (!qty) return no(`There are no ${GOODS[cmd.good].name} to sell.`);
      if (qty >= 50 && s.market[cmd.good] > HIGH_PRICE) deed(s, 'sell');
      sellGoods(s, cmd.good, qty);
      return OK;
    }
    case 'stopSale': stopSale(s, cmd.good); return OK;
    case 'buyLumber': {
      const qty = Math.floor(cmd.qty), spot = lumberRoom(s);
      if (!(qty > 0)) return no('Pick an amount to buy.');
      if (!spot || spot.room < qty) return no(spot ? 'Your warehouses are too full.' : 'You need an open warehouse to store it.');
      if (s.cash < qty * lumberPrice(s)) return short(s, qty * lumberPrice(s));
      sendSupplier(s, spot.to, qty);
      return OK;
    }
    case 'borrow': {
      if (isBehind(s)) return no('Pay off what is overdue first.');
      if (!(cmd.amount >= 100)) return no('The smallest loan is $100.');
      if (cmd.amount > canBorrow(s)) return no("That is over the town's limit.");
      borrow(s, Math.round(cmd.amount));
      return OK;
    }
    case 'repay': {
      const pay = Math.min(s.bank.owed, Math.round(cmd.amount));
      if (!s.bank.owed) return no("You don't owe the bank a thing.");
      if (!(pay > 0)) return no('Pick an amount to pay back.');
      if (s.cash < pay) return no(`You need $${Math.ceil(pay - s.cash)} more to pay that.`);
      payBank(s, pay);
      return OK;
    }
    case 'openLine': case 'buildStop': case 'joinLine': case 'leaveLine': case 'demolishStop': case 'closeLine': case 'renameLine': case 'setCars': case 'setLoop': case 'setFare':
      return applyTransit(s, cmd, (cost) => short(s, cost));
    case 'setShipIn': { const n = clamp(Math.round(cmd.qty), 0, 999), all = { ...s.shipIn, [cmd.good]: n }; if (!n) delete all[cmd.good]; s.shipIn = Object.keys(all).length ? all : undefined; return OK; }
    case 'buyIsland': case 'goTo': return no('That is for the whole world.');
    case 'acceptOrder': { const o = s.orders.find((q) => q.id === cmd.id); if (!o) return no('That order has expired.'); o.accepted = true; return OK; }
    case 'declineOrder': s.orders = s.orders.filter((q) => q.id !== cmd.id); return OK;
  }
}

function leaveTown(s: GameState, p: Person) {
  const wasStar = p.star;
  p.kind = 'visitor'; p.via = p.nights = undefined; p.home = null; p.job = null; p.workFrom = null; p.wants = []; p.happiness = Math.min(p.happiness, 40);
  if (wasStar) { s.perks = s.perks.filter((k) => k !== wasStar); p.star = undefined; }
  for (const id of p.friends) { const f = s.people[id]; if (f) f.friends = f.friends.filter((q) => q !== p.id); }
  p.friends = [];
  interrupt(s, p);
}

function demolish(s: GameState, x: Structure) {
  // Before the jobs are cleared, so that room set aside for goods on their way to a depot stays free.
  const { moves, moved, lost } = salvage(s, x);
  for (const q of moves) { q.to.stock[q.good] = (q.to.stock[q.good] ?? 0) + q.qty; q.to.today.goods -= q.qty * GOODS[q.good].price; }
  s.jobs = s.jobs.filter((j) => j.to !== x.id && (j.from !== x.id || j.loaded));
  for (const v of Object.values(s.vehicles)) {
    if (v.home === x.id) {
      s.jobs = s.jobs.filter((j) => j.vehicle !== v.id);
      releaseCrew(s, v);
      delete s.vehicles[v.id];
    } else if (v.kind === 'supplier' && v.target === x.id) {
      // Already refunded: turn around.
      v.cargo = 0; v.good = null; v.target = null; v.value = 0; v.state = 'toHome'; v.trip = makeTrip(s, v.pos, doorById(s, 0), DRIVE_SPEED);
    } else if (v.target === x.id) v.target = null;
  }
  delete s.structures[x.id];
  s.rev++;
  for (const p of Object.values(s.people)) {
    if (p.job === x.id) { p.job = null; if (p.doing === 'work') interrupt(s, p); }
    if (p.at === x.id || p.target === x.id) interrupt(s, p);
    if (p.home !== x.id) continue;
    p.home = null;
    const next = vacancy(s), camp = next || isCamp(x) ? undefined : campWithRoom(s, 1, blockOf(x));
    if (next) { p.home = next.id; interrupt(s, p); }
    else if (camp) { p.home = camp.id; think(s, p, 'Lost my home. At least I have a tent.', 'bad'); interrupt(s, p); }
    else leaveTown(s, p);
  }
  log(s, isCamp(x) ? 'The campers were asked to move on.' : `${x.name} was demolished.${moved ? ` ${moved} goods moved to storage.` : ''}${lost ? ` ${lost} goods were lost.` : ''}`, 'meh');
}

/** Advances the town by one game minute. */
export function tick(s: GameState, emit: Emit = () => {}) {
  s.time++;
  updateTown(s, emit);
  updateStructures(s, emit);
  updateLogistics(s, emit);
  updateTransit(s, emit);
  updatePeople(s, emit);
  updateArrivals(s);
  noteGuide(s);
}

/** Version 2 made lumber a requirement. */
function migrate1(s: GameState) {
  s.version = 2;
  for (const x of Object.values(s.structures)) { x.lumberDue = 0; x.upgrading = false; }
  if (s.keep.lumber === DEFAULT_KEEP) s.keep.lumber = LUMBER_KEEP;
  // The Timber Trade card became a reward for the first sales goal.
  if (s.goalsDone.includes(3)) for (const d of ['treefarm', 'mill']) if (!s.unlocked.includes(d)) s.unlocked.push(d);
  s.taken = s.taken.filter((c) => c !== 'b-timber');
}

/** Version 3 replaced cards from certain goals with town levels. */
function migrate2(s: GameState) {
  s.version = 3; s.peakPop = 4; s.districts ??= ['home'];
  s.stats.upgrades = Object.values(s.structures).reduce((n, x) => n + x.level - 1, 0);
  trackPeak(s);
  // Start at the level the town has already earned. Its past cards count as those levels' cards.
  for (s.level = 1; xpOf(s) >= xpFor(s.level + 1);) s.level++;
  for (let l = 2; l <= s.level; l++) for (const d of LEVEL_UNLOCKS[l] ?? []) if (!s.unlocked.includes(d)) s.unlocked.push(d);
  for (const o of s.offers) o.reason = 'Saved card';
}

/** Version 4 added districts, which needed a bigger map, and new goods. */
function migrate3(s: GameState) {
  s.version = 4; s.districts = ['home'];
  const old = s.owned;
  if (old.length === COLS * ROWS) {
    s.owned = Array.from({ length: WORLD.cols * WORLD.rows }, () => false);
    old.forEach((own: boolean, i: number) => { s.owned[cell(i % COLS, Math.floor(i / COLS))] = own; });
  }
  for (let l = 2; l <= s.level; l++) for (const d of LEVEL_UNLOCKS[l] ?? []) if (!s.unlocked.includes(d)) s.unlocked.push(d);
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 5 named the roads and added new crops. */
function migrate4(s: GameState) {
  s.version = 5; s.streets = nameRoads(s);
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 6 gave depots a driver per truck, set pay by kind of work, and began lifetime totals. */
function migrate5(s: GameState) {
  s.version = 6; s.asked = [];
  for (const x of Object.values(s.structures)) if (isDepot(x)) {
    const old = (x.def === 'depot' ? 14 : 5) + x.level - 1;
    // Leave it alone if the player chose to run with fewer.
    if (x.slots >= old) x.slots = maxJobs(x);
  }
  const days = s.history, today = dayOf(s.time);
  s.stats.earned = days.reduce((n, d) => n + d.in, s.flow.in); s.stats.spent = days.reduce((n, d) => n + d.out, s.flow.out); s.stats.goods = 0;
  s.counted = { cash: days[0]?.day ?? today, goods: s.stats.exports ? today : 0 };
  s.best = days.reduce<GameState['best']>((b, d) => (!b || d.in - d.out > b.net ? { day: d.day, net: d.in - d.out } : b), null);
}

/**
 * Version 7 moved structures and crops from cards to a tree, where each level gives one blueprint as well as a card.
 * Everything unlocked stays. Levels whose pick went on something else get their blueprint now.
 */
function migrate6(s: GameState) {
  s.version = 7;
  const old = (id: string) => id.startsWith('b-');
  s.blueprints = Math.max(0, s.level - 1 - s.taken.filter(old).length);
  s.taken = s.taken.filter((id) => !old(id));
  for (const o of s.offers) o.cards = fillHand(s, o.cards.filter((id) => CARD[id]));
}

/** Version 8 made levels past 25 take more XP. A town that is already past it keeps its level, and its progress to the next. */
function migrate7(s: GameState) {
  s.version = 8;
  if (steepXp(s.level)) s.headStart = steepXp(s.level);
}

/** Version 9: packs hold two cards. Those still waiting from before, with three, are cut down to match. */
function migrate8(s: GameState) {
  s.version = 9;
  for (const o of s.offers) if (o.cards.length > HAND) o.cards = trimHand(o.cards);
}

/** Version 10 turned separate loans with a flat fee into one debt with daily interest. The fee for the time still to come is dropped. */
function migrate9(s: GameState) {
  s.version = 10; s.bank = newBank();
  const old = s as GameState & { loans?: { left: number; daily: number; behind: number }[] }, loans = old.loans ?? [];
  if (loans.length) {
    const sum = Math.ceil(loans.reduce((n, l) => n + l.left, 0) / 1.1), days = Math.max(...loans.map((l) => Math.ceil(l.left / l.daily)));
    Object.assign(s.bank, { owed: sum, peak: sum, due: s.time + days * DAY });
  }
  delete old.loans;
}

/** Version 11 put lakes and mountains on the map. An older town only gets them in districts it hasn't bought, so it loses no land. */
function migrate10(s: GameState) {
  s.version = 11;
  s.wild = layLand(s, DISTRICTS.map((d) => d.id).filter((id) => !s.districts.includes(id) && !s.owned.some((own, i) => own && districtAt(s, cellPos(i).c, cellPos(i).r)?.id === id)));
}

/** Version 12 put the Rainbow Cow on the streets in place of the ducks. Any that are out for a walk right now turn into her. */
function migrate11(s: GameState) {
  s.version = 12;
  for (const q of s.scenes) if ((q.kind as string) === 'ducks') q.kind = 'cow';
}

/** Version 13 added oranges and avocados. */
function migrate12(s: GameState) {
  s.version = 13;
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 14 added bananas, peaches, almonds, maple syrup and olives. */
function migrate13(s: GameState) {
  s.version = 14;
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 15 added tinned fish. The sea all round the map needs nothing, because every block was already where it is. */
function migrate14(s: GameState) {
  s.version = 15;
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 16 added pineapples and coconuts, and worlds with more than one town. A town on its own is saved as it always was. */
function migrate15(s: GameState) {
  s.version = 16;
  for (const g of ALL_GOODS) { s.market[g] ??= 1; s.keep[g] ??= DEFAULT_KEEP; }
}

/** Version 17 added what comes out of a mine. */
function migrate16(s: GameState) { s.version = 17; restock(s); }
/** Version 18 added cranberries and crab. */
function migrate17(s: GameState) { s.version = 18; restock(s); }
/** Version 19 added dates and salt. */
function migrate18(s: GameState) { s.version = 19; restock(s); }
/** Gives every town a price and a "keep" number for goods it has never heard of. */
function restock(s: GameState) {
  for (const q of [s, ...(s.world?.isles ?? [])]) { q.version = s.version; if (q.market) for (const g of ALL_GOODS) q.market[g] ??= 1; for (const g of ALL_GOODS) q.keep[g] ??= DEFAULT_KEEP; }
}

/** What a UI talks to: read `state`, send commands, listen for events. */
export class Game {
  private listeners = new Set<Emit>();
  constructor(/** The town everything began with. It holds the others. */ public first: GameState = createState()) { unpackWorld(first); }
  /** The town the player is looking at. */
  get state(): GameState { return this.towns[this.at] ?? this.first; }
  get at() { return this.first.world?.at ?? 0; }
  get towns() { return townsOf(this.first); }
  on(fn: Emit) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit = (e: SimEvent) => { for (const fn of this.listeners) fn(e); };
  /** What happens in a town the player isn't looking at. Nothing there can be drawn, and only what matters is worth a word. */
  private emitFor(s: GameState): Emit {
    if (s === this.state) return this.emit;
    return (e) => { if (e.type === 'level' || e.type === 'achievement') this.emit(e); else if (e.type === 'toast' && e.mood === 'bad') this.emit({ ...e, from: s.town }); };
  }
  step(n = 1) {
    if (!this.first.world) { for (let i = 0; i < n; i++) tick(this.first, this.emit); return; }
    const towns = this.towns, emits = towns.map((s) => this.emitFor(s)), last = towns[towns.length - 1];
    for (let i = 0; i < n; i++) {
      // Just before trucks are told what to fetch.
      if ((this.first.time + 1) % 5 === 0) meetKin(towns);
      // What they share is handed from one to the next, so a dollar spent in one is gone in all of them.
      towns.forEach((s, k) => { if (k) lend(towns[k - 1], s); tick(s, emits[k]); });
      for (const s of towns) lend(last, s);
      if (this.first.time % 5 === 0) sail(towns, emits);
    }
  }
  private buyIsland(id: string, name: string): Result {
    const s = this.state, q = ISLANDS[id], first = this.first;
    if (!q?.price || !islandsForSale(first).some((o) => o.id === id)) return no("That island isn't for sale.");
    if (s.cash < q.price) return short(s, q.price);
    earn(s, -q.price); lend(s, first);
    const isle = createState((Math.imul(first.seed, 31) + 7919 * this.towns.length) | 0, name.trim().slice(0, 24) || q.name, 'fresh', id, s.time);
    // They have done this before, so nobody needs showing around.
    // Packs are shared, so no two islands may give out the same number.
    isle.nextId += this.towns.length * 1e7;
    isle.guide = undefined; isle.quick = undefined; isle.waitLumber = first.waitLumber; isle.log = [];
    learnClimate(first, id); lend(first, isle); welcome(isle);
    (first.world ??= { at: 0, isles: [] }).isles.push(isle);
    first.world.at = first.world.isles.length;
    return { ok: true, id: first.world.at };
  }
  dispatch(cmd: Command): Result {
    const s = this.state;
    if (cmd.type === 'goTo') {
      if (!this.towns[cmd.town]) return no('There is no such town.');
      if (this.first.world) this.first.world.at = cmd.town;
      return OK;
    }
    const r = cmd.type === 'buyIsland' ? this.buyIsland(cmd.island, cmd.name) : apply(s, cmd);
    // Listening to the guide changes nothing in town.
    for (const q of this.towns) {
      lend(cmd.type === 'buyIsland' ? this.first : s, q);
      if (r.ok && cmd.type !== 'heardGuide' && cmd.type !== 'meet') q.touched = q.time;
      q.rev++;
    }
    meetKin(this.towns);
    noteGuide(this.state);
    return r;
  }
  save() { return JSON.stringify(packWorld(this.first)); }
  static load(json: string): Game | null {
    try {
      const s = JSON.parse(json) as GameState, hadLevels = s?.version > 2;
      if (s?.version === 1) migrate1(s);
      if (s?.version === 2) migrate2(s);
      if (s?.version === 3) migrate3(s);
      if (s?.version === 4) migrate4(s);
      if (s?.version === 5) migrate5(s);
      if (s?.version === 6) migrate6(s);
      if (s?.version === 7) migrate7(s);
      if (s?.version === 8) migrate8(s);
      if (s?.version === 9) migrate9(s);
      if (s?.version === 10) migrate10(s);
      if (s?.version === 11) migrate11(s);
      if (s?.version === 12) migrate12(s);
      if (s?.version === 13) migrate13(s);
      if (s?.version === 14) migrate14(s);
      if (s?.version === 15) migrate15(s);
      if (s?.version === 16) migrate16(s);
      if (s?.version === 17) migrate17(s);
      if (s?.version === 18) migrate18(s);
      // Version 2 works the level out afresh, so it already fits what levels take now.
      if (s && !hadLevels) delete s.headStart;
      if (s?.version !== SAVE_VERSION) return null;
      // Places could once sell goods they didn't have.
      for (const x of Object.values(s.structures)) delete (x.stock as Record<string, unknown>).undefined;
      // Levels reached before a structure was tied to them still count.
      for (let l = 2; l <= s.level; l++) for (const d of LEVEL_UNLOCKS[l] ?? []) if (!s.unlocked.includes(d)) s.unlocked.push(d);
      return new Game(s);
    } catch { return null; }
  }
}
