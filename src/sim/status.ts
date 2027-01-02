import { isCamp } from './camp';
import { SHIP } from './config';
import { CAMPAIGN, CROPS, GOODS, STRUCTURES, TAG_NAMES, type LineKind } from './data';
import { FORM } from './flavours';
import { lumberGap } from './logistics';
import { lakeActivity, venueOpen } from './people';
import { buildSpeed, crews, dockFull, growthFactor, stormBound } from './production';
import type { GameState, Person, Structure, Vehicle } from './types';
import { nightMachines } from './production';
import { cargoOf, cratesAt, shipWait } from './world';
import { bookedAt, campaignCost, campaignWait, fairOn, lineWait, nextFair, nextLine, ridersOf, roomsOf } from './travel';
import { cornerName, lineOf, transitWord } from './transit';
import { landmarkDraw, powerPay, waterSupply } from './utilities';
import { bedsOf, islandOf, clockText, daysShut, defOf, offSeason, index, isBuilt, isShut, isDepot, isUsable, maxJobs, seatsOf, stockTotal, storageOf, roadAt, servings, huntOf } from './util';

export type Tone = 'good' | 'idle' | 'warn' | 'alert' | 'build';
export interface Status { tone: Tone; short: string; long: string }
/** What comes in on each kind of line, and how to say that nothing is. */
const LINES: Record<LineKind, { one: string; none: string }> = { train: { one: 'train', none: 'no trains' }, plane: { one: 'flight', none: 'grounded' }, ship: { one: 'ship', none: 'no ships' } };
const st = (tone: Tone, short: string, long = short): Status => ({ tone, short, long });

const workDone = (x: Structure) => Math.floor((1 - (x.workLeft ?? 0) / (x.workTotal || 1)) * 100);
const lumberNews = (s: GameState, x: Structure) => {
  const gap = lumberGap(s, x).qty;
  if (!gap) return `Waiting for ${x.lumberDue} lumber, on its way by truck.`;
  return `Waiting for ${gap} more of the town's own lumber.${index(s).structures.some((q) => q.def === 'mill') ? '' : ' There is no Lumber Mill, so import it or build one.'}`;
};
const crewNews = (s: GameState) => `Waiting for a crew, and ${crews(s).limit === 1 ? 'the only one is' : `all ${crews(s).limit} are`} busy. A Construction Co adds more.`;
/** How an upgrade is getting on, from lumber to finished. */
export function upgradeNews(s: GameState, x: Structure): string {
  const what = isCamp(x) ? `Turning into ${STRUCTURES[x.becomes ?? 'apartment'].name}` : `Upgrading to level ${x.level + 1}`;
  if (x.lumberDue) return `${what}. ${lumberNews(s, x)}`;
  return x.begun ? `${what}, ${workDone(x)}% done.` : `${what}. ${crewNews(s)}`;
}
/** Too full to send for a decent load. */
const noRoom = (x: Structure) => stockTotal(x) + 12 >= storageOf(x);
function whyNoTruck(s: GameState): string {
  const depots = index(s).structures.filter((x) => isDepot(x) && isUsable(x)), waiting = s.jobs.filter((j) => j.vehicle === null).length;
  if (!depots.some((x) => index(s).staff.get(x.id)?.length)) return 'It needs a truck from a staffed warehouse.';
  if (depots.every(noRoom)) return 'Every warehouse is full too. Sell some, or build another.';
  return waiting > 6 ? `Trucks are running behind, with ${waiting} deliveries waiting. Hire drivers, or build another warehouse.` : 'A truck should collect it soon.';
}
/** Says what a structure is doing and, if it is stuck, why. */
export function statusOf(s: GameState, x: Structure): Status {
  const d = defOf(x), ix = index(s);
  if (!isBuilt(x) && x.lumberDue) return st('build', 'needs lumber', lumberNews(s, x));
  if (!isBuilt(x) && crews(s).waiting.includes(x)) return st('build', 'needs crew', crewNews(s));
  if (!isBuilt(x)) { const p = Math.floor((1 - x.buildLeft / x.buildTotal) * 100); return st('build', `building ${p}%`, `Under construction, ${p}% done`); }
  if (x.fire) {
    const crew = Object.values(s.vehicles).find((v) => v.kind === 'fire' && v.target === x.id), cover = ix.structures.some((q) => q.def === 'fire' && (isUsable(q) || q.fire) && ix.staff.get(q.id)?.length);
    return st('alert', 'on fire!', crew?.state === 'unloading' ? 'On fire, but safe now. Firefighters are putting it out.' : crew ? 'On fire. A crew is on the way.' : cover ? 'On fire. The fire crew is busy, and will come here next.' : 'On fire, and there is no fire crew to put it out!');
  }
  if (x.ruined) return st('warn', 'burnt out', `Wrecked by fire. ${d.beds ? 'No rent' : 'Closed'} until it is repaired.`);
  if (x.repairLeft) return st('warn', 'repairs', `Closed for fire repairs, about ${Math.ceil(x.repairLeft / buildSpeed(s) / 60)} hours left`);
  if (isShut(x) && crews(s).waiting.includes(x)) return st('build', 'needs crew', `Closed partway through its upgrade, ${workDone(x)}% done. ${crewNews(s)}`);
  if (isShut(x)) return st('build', `upgrade ${workDone(x)}%`, `Closed for its upgrade, ${workDone(x)}% done`);
  if (offSeason(s, x)) { const n = daysShut(s, x); if (d.snowy) return st('idle', 'no snow', `Closed until it snows again, in about ${n === 1 ? 'a day' : `${n} days`}.`); return st('idle', 'winter break', `Closed for the winter. Opens in ${n === 1 ? '1 day' : `${n} days`}.`); }
  const staff = ix.staff.get(x.id)?.length ?? 0, duty = ix.onDuty.get(x.id)?.length ?? 0;
  if (isCamp(x)) { const n = ix.homes.get(x.id)?.length ?? 0; return x.upgrading ? st('build', x.lumberDue ? 'needs lumber' : x.begun ? `building ${workDone(x)}%` : 'needs crew', upgradeNews(s, x)) : st('warn', `${n} camping`, `${n} of ${bedsOf(x)} tents taken. They need homes.`); }
  if (d.beds) { const n = ix.homes.get(x.id)?.length ?? 0; return st(n ? 'good' : 'idle', x.begun ? `upgrade ${workDone(x)}%` : `${n}/${bedsOf(x)} beds`, `${n} of ${bedsOf(x)} beds taken`); }
  if (d.jobs && !staff) return x.slots ? st('warn', 'needs staff', 'Nobody works here. More homes would bring more workers.') : st('idle', 'no positions', 'You have closed all positions here.');
  if (x.farm) {
    const f = x.farm, name = GOODS[f.crop].name, pc = `${Math.floor(f.progress)}%`;
    if (f.phase === 'grow') {
      const g = growthFactor(s, x);
      return st('good', `growing ${pc}`, `Growing ${name}, ${pc}.${g === 0 ? ' Nothing grows in snow.' : !CROPS[f.crop]!.arid && !CROPS[f.crop]!.indoor && waterSupply(s).dry < 1 ? ' Slow, because it needs clean water out here.' : g < 0.5 ? ' Slow right now.' : g > 1.35 ? ' Racing along!' : ''}`);
    }
    if (f.phase === 'harvest' && f.progress >= 100 && storageOf(x) - (x.stock[f.crop] ?? 0) < CROPS[f.crop]!.min * 0.5) return st('warn', 'barn full', `The barn is full. ${whyNoTruck(s)}`);
    const verb = { till: 'tilling', plant: 'planting', harvest: 'harvesting' }[f.phase];
    return st(duty ? 'good' : 'idle', duty ? `${verb} ${pc}` : 'off shift', duty ? `Workers are ${verb} ${name}, ${pc}` : `Waiting for the morning shift to start ${verb}`);
  }
  if (d.recipe) {
    if ((x.stock[d.recipe.in] ?? 0) < d.recipe.inQty) return st('warn', `needs ${GOODS[d.recipe.in].name}`, `Waiting for a delivery of ${GOODS[d.recipe.in].name}`);
    if ((x.stock[d.recipe.out] ?? 0) + d.recipe.outQty > storageOf(x) / 2) return st('warn', 'full', 'Finished goods are piling up. It needs a pickup.');
    if (!duty && nightMachines(s, x)) return st('good', 'night machines', `Night machines are slowly making ${GOODS[d.recipe.out].name}`);
    return st(duty ? 'good' : 'idle', duty ? 'working' : 'off shift', duty ? `Making ${GOODS[d.recipe.out].name}` : 'Closed until the next shift');
  }
  if (d.boats) {
    const what = GOODS[d.boats.good].name, pc = `${Math.floor(x.progress)}%`;
    if (dockFull(x)) return st('warn', 'full', `No room for another catch. ${whyNoTruck(s)}`);
    if (stormBound(s, x)) return st('idle', 'boats in', 'Too rough out there. The boats are staying in until the storm passes.');
    return duty ? st('good', `${d.boats.good === 'fish' ? 'fishing' : 'crabbing'} ${pc}`, `Boats are out after ${what}, ${pc}`) : st('idle', 'boats in', 'Boats are tied up until the morning shift');
  }
  if (d.digs) {
    const what = GOODS[huntOf(x)!.good].name, pc = `${Math.floor(x.progress)}%`;
    if (dockFull(x)) return st('warn', 'full', `No room for another load. ${whyNoTruck(s)}`);
    if (!d.beside) return duty ? st('good', `raking ${pc}`, `Raking up ${what}, ${pc}`) : st('idle', 'off shift', 'Drying out nicely until the morning shift');
    return duty ? st('good', `digging ${pc}`, `Digging for ${what}, ${pc}`) : st('idle', 'off shift', 'All quiet down there until the morning shift');
  }
  if (d.port) {
    const v = x.ship, wait = shipWait(s, x), far = v ? s.kin?.names[v.to] ?? 'the other island' : '', h = v ? Math.max(1, Math.ceil((v.due - s.time) / 60)) : 0, n = v ? cargoOf(v) : 0;
    if (v?.leg === 'out') return st('good', `back in ${h + SHIP.crossing / 60}h`, `The ship is taking ${n} goods to ${far}, and gets there in ${h} ${h === 1 ? 'hour' : 'hours'}.`);
    if (v?.leg === 'there') return n ? st('warn', "can't unload", `The ship is waiting off ${far}, because there is no room at the port there.`) : st('good', 'unloading', `The ship is at ${far}.`);
    if (v?.leg === 'back') return st('good', `back in ${h}h`, `The ship is on its way home${n ? ` with ${n} goods` : ''}. It gets here in ${h} ${h === 1 ? 'hour' : 'hours'}.`);
    if (n) return st('warn', 'full', `No room for what the ship brought. ${whyNoTruck(s)}`);
    if (!s.kin) return st('idle', 'nowhere to go', 'The ship has no other island to sail to yet.');
    if (wait) return st(s.weather === 'storm' ? 'idle' : 'warn', s.weather === 'storm' ? 'ship in' : 'no ship', wait);
    return cratesAt(x) ? st('good', `${cratesAt(x)} crated`, `Loading. The ship sails once it is half full, or after a few hours.`) : st('idle', 'ship in', 'The ship is in, with nothing to carry. Another island can ask for goods on its Trade board.');
  }
  if (d.venue) {
    const n = ix.guests.get(x.id) ?? 0;
    if (d.fair && !fairOn(s.time)) { const { fair, days } = nextFair(s.time); return st('idle', `fair in ${days}d`, `An open field for now. The ${fair.name} comes in ${days === 1 ? '1 day' : `${days} days`}.`); }
    if (d.fair && !venueOpen(s, x)) return st('idle', 'closed', s.weather === 'storm' ? 'Closed for the storm' : `The ${nextFair(s.time).fair.name} opens again at 9:00`);
    if (d.fair) return st('good', `${n}/${seatsOf(s, x)} in`, `The ${nextFair(s.time).fair.name} is on, with ${n} of ${seatsOf(s, x)} places taken`);
    if (d.venue.uses && !servings(x).length) return st('warn', 'sold out', `Sold out. Waiting for ${d.venue.uses.length > 2 ? 'any produce' : d.venue.uses.map((g) => GOODS[g].name).join(' or ')} by truck.`);
    if (d.outdoor && s.weather === 'storm' && !venueOpen(s, x)) return st('idle', 'closed', 'Closed for the storm');
    if (!venueOpen(s, x)) return st('idle', 'closed', d.venue.free ? 'Closed for the night, or for the storm' : 'Closed until someone is on shift');
    return st('good', `${n}/${seatsOf(s, x)} in`, `Open, with ${n} of ${seatsOf(s, x)} places taken`);
  }
  if (d.rooms) {
    const n = bookedAt(s, x), all = roomsOf(x);
    return st(n || duty ? 'good' : 'idle', `${n}/${all} rooms`, `${n} of ${all} rooms taken. ${duty ? 'The front desk is open.' : 'Guests can check in once someone is on shift.'}`);
  }
  if (d.campaigns) {
    const wait = campaignWait(s, x), c = x.campaign ? CAMPAIGN[x.campaign] : null;
    return wait ? st(x.campaign ? 'warn' : 'idle', x.campaign ? 'on hold' : 'no campaign', wait) : st('good', c!.name.toLowerCase(), `Running: ${c!.name}, for $${campaignCost(s, c!).toLocaleString('en-US')} a day`);
  }
  if (d.line) {
    const wait = lineWait(s, x), { one, none } = LINES[d.line.by];
    return wait ? st('warn', none, wait) : st('good', clockText(nextLine(s, x)), `The next ${one} is at ${clockText(nextLine(s, x))}, with about ${ridersOf(s, x)} visitors`);
  }
  if (d.power) {
    const pay = powerPay(s, x), sun = d.power.from === 'sun';
    return st(pay ? 'good' : 'idle', pay ? `$${pay} an hour` : 'dark', pay ? `Selling $${pay} of power an hour` : sun ? 'No sun, so no power until morning' : 'Not a breath of wind');
  }
  if (d.water) { const w = waterSupply(s); return st(w.share < 1 ? 'warn' : 'good', `${Math.round(w.share * 100)}% served`, w.share < 1 ? `Clean water for ${w.served} of ${w.needed} residents. Upgrade, or build another.` : `Clean water for all ${w.needed} residents`); }
  if (d.landmark) return st('good', 'famous', `Bringing ${Math.round((landmarkDraw(x) - 1) * 100)}% more visitors to town`);
  if (x.def === 'statue') return st('good', 'admired', 'Making the neighbourhood look better');
  const queue = s.jobs.filter((j) => j.vehicle === null).length;
  if (isDepot(x) && duty && queue > 6) return st('warn', `${queue} jobs wait`, `${queue} deliveries are waiting. ${staff < maxJobs(x) ? `Only ${staff} of ${maxJobs(x)} drivers hired.` : 'Upgrade, or build another warehouse.'}`);
  if (isDepot(x) && noRoom(x)) return st('warn', `${stockTotal(x)}/${storageOf(x)}`, `Nearly full, holding ${stockTotal(x)} of ${storageOf(x)} items. Sell some, or build another.`);
  if (isDepot(x)) return st(duty ? 'good' : 'idle', `${stockTotal(x)}/${storageOf(x)}`, `${duty ? 'Open' : 'Closed until the next shift'}, holding ${stockTotal(x)} of ${storageOf(x)} items`);
  if (x.def === 'fire') return st('good', 'on call', 'Crew on call, day and night');
  return st(duty ? 'good' : 'idle', duty ? 'working' : 'off shift', duty ? 'Crew at work' : 'Closed until the next shift');
}

export function activityOf(s: GameState, p: Person): string {
  const name = (id: number | null) => (id && s.structures[id]?.name) || 'town';
  const going = p.trip !== null && p.trip.len > 0;
  if (p.ride && s.transit) {
    const { legs: [leg], car } = p.ride, l = lineOf(s, leg.line), stop = s.transit.stops[leg.from];
    if (l && stop) return car !== undefined ? `On ${l.name}, on the way to ${p.target ? name(p.target) : 'the town gate'}` : `${going ? 'Walking to' : `Waiting for ${l.name} at`} the ${transitWord[l.kind].stop} at ${cornerName(s, stop)}`;
  }
  switch (p.doing) {
    case 'work': return going ? `Walking to work at ${name(p.target)}` : `Working at ${name(p.at)}`;
    case 'drive': { const v = Object.values(s.vehicles).find((q) => q.crew.includes(p.id)); return v ? `In a truck, ${vehicleText(s, v).toLowerCase()}` : 'Driving'; }
    case 'sleep': if (p.kind === 'visitor') return going ? `Off to bed at ${name(p.target)}` : `Asleep at ${name(p.at)}`;
      return going ? 'Heading home to bed' : 'Asleep';
    case 'visit': if (!going && p.at && s.structures[p.at]?.def === 'lake') return `${{ swim: 'Swimming', fish: 'Fishing', skate: 'Ice skating' }[lakeActivity(s, p)]} at ${name(p.at)}`;
      if (!going && p.having?.made !== undefined) { const d = s.ideas?.made.find((q) => q.id === p.having!.made); if (d) return `At ${name(p.at)}, ${FORM[d.form].worn ? 'trying on' : 'having'} the ${d.name}`; }
      return going ? `On the way to ${name(p.target)}` : `At ${name(p.at)}, enjoying ${TAG_NAMES[defOf(s.structures[p.at!])?.venue?.tag ?? 'nature']}`;
    case 'home': return going ? 'Heading home' : 'Relaxing at home';
    case 'stroll': return going ? `Out for a stroll on ${roadAt(s, p.pos)}` : 'Watching the world go by';
    case 'tinker': return going ? `Off to ${name(p.target)} to try something out` : `Trying something out at ${name(p.at)}`;
    case 'leave': return p.target ? `Heading for ${name(p.target)} to go home` : 'Leaving town';
    default: return 'Deciding what to do';
  }
}

export function vehicleText(s: GameState, v: Vehicle): string {
  const j = s.jobs.find((q) => q.id === v.job);
  if (v.kind === 'supplier' && v.state !== 'toHome') return `Bringing ${v.cargo} lumber to ${(v.target && s.structures[v.target]?.name) || 'town'}`;
  const name = (id: number) => (id === 0 ? (islandOf(s).pier ? 'the pier' : 'the town gate') : s.structures[id]?.name ?? 'nowhere');
  if (v.state === 'idle') return 'Parked';
  if (v.state === 'toHome' || !j) return 'Heading back';
  const g = GOODS[j.good].name;
  return { toSource: `Going to ${name(j.from)} for ${g}`, loading: `Loading ${g} at ${name(j.from)}`, toDest: `Taking ${v.cargo} ${g} to ${name(j.to)}`, unloading: `Unloading ${g} at ${name(j.to)}` }[v.state as 'loading'];
}
