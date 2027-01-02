import { campWithRoom, isCamp, strikeCamp } from './camp';
import { catchRide, farness, updateRider } from './transit';
import { waterSupply } from './utilities';
import { BIKE_FROM, BIKE_SPEED, CLEAN_WATER, COMBO_BONUS, CRITIC_CHANCE, DAY, IDEAS, LEVEL_PRICE, LEVEL_PULL, LIFT_DAYS, LIFT_PULL, NOVELTY, SHIFTS, STAR_PAY, WALK_SPEED, CAMP_CHANCE } from './config';
import { ALL_TAGS, COMBOS, FIRST_NAMES, GOODS, LAST_NAMES, STRUCTURES, TAG_NAMES, partsOf } from './data';
import { classicPull, favouriteAt, inspire, ingredientsOf, kitchenFor, orderFrom, specialsAt, tinkered, triedIt } from './ideas';
import { bookRoom, checkIn, fairOn, giveUpRoom, newVisitor, pull, venueOf, visitorLimit, visitorsNow, wakeGuest, wishable } from './travel';
import type { Category, Emit, GameState, Good, Person, Point, Structure, Tag } from './types';
import { enrol, strike,
  advance, appealAt, bedsOf, clamp, dayOf, defOf, roadDist, doorById, doorOf, earn, index, isBuilt, isDepot, isTop, isUsable, log, makeTrip, offSeason,
  maxJobs, minuteOf, mod, neighbours, pick, rand, randInt, roadOpen, sample, seasonAt, seatsOf, stockTotal, storageOf, think, interrupt, streetName, suits, sunOf, tagsOf, servings, islandOf, worksHere,
} from './util';

/** Nobody misses these until the town can build them. */
const FANCY = new Set<Tag>(['coffee', 'nightlife', 'music', 'rides', 'fair', 'swim', 'skate', 'golf', 'baked', 'records', 'karts', 'animals', 'juice', 'salad', 'cats', 'pizza', 'seafood', 'ski', 'rally']);
const JOB_CATS: Category[] = ['agriculture', 'manufacturing', 'food', 'entertainment', 'infrastructure'];

export function makePerson(s: GameState, kind: Person['kind'], name?: string): Person {
  // Mostly want things the town could offer, so wishes are usually hints rather than taunts.
  const possible = wishable(s);
  const [a, b, c] = sample(s, ALL_TAGS.filter((t) => !FANCY.has(t) || possible.includes(t)), 3);
  const jobs = sample(s, JOB_CATS, 2);
  const likes = [rand(s) < 0.7 ? pick(s, possible) : a, b].filter((t, i, l) => l.indexOf(t) === i);
  const p: Person = {
    id: s.nextId++, kind, name: name ?? `${pick(s, FIRST_NAMES)} ${pick(s, LAST_NAMES)}`,
    wallet: Math.round(randInt(s, 45, 130) * mod(s, 'wallet') * (1 + (s.level - 1) * 0.03)),
    likes, dislikes: likes.includes(c) ? [] : [c], jobLike: jobs[0], jobDislike: jobs[1],
    home: null, job: null, shift: 'early', hunger: randInt(s, 10, 60), fun: randInt(s, 30, 70), happiness: 62,
    pos: { ...islandOf(s).gate }, at: 0, doing: 'idle', target: null, trip: null, until: s.time, workFrom: null,
    wants: [], friends: [], thoughts: [], arrived: s.time,
  };
  if (kind === 'visitor') {
    p.wants = sample(s, possible, randInt(s, 2, 3));
    if (!p.wants.includes(likes[0])) p.wants.unshift(likes[0]);
  }
  enrol(s, p);
  return p;
}

function tally(people: Person[], key: 'home' | 'job') {
  const n = new Map<number, number>();
  for (const p of people) if (p[key]) n.set(p[key]!, (n.get(p[key]!) ?? 0) + 1);
  return n;
}
/** Newcomers are only announced while each one is still news. */
const small = (s: GameState) => s.peakPop < 40;
export function vacancy(s: GameState): Structure | undefined {
  const ix = index(s);
  // Counted live: several people can move in during one tick.
  const taken = tally(ix.people, 'home');
  let best: Structure | undefined, top = -Infinity;
  for (const x of ix.structures) {
    const beds = bedsOf(x);
    if (!beds || !isUsable(x) || isCamp(x)) continue;
    if ((taken.get(x.id) ?? 0) >= beds) continue;
    const score = appealAt(s, x.c, x.r) + (defOf(x).rent ?? 0) * 0.2;
    if (score > top) { top = score; best = x; }
  }
  return best;
}
export function settle(s: GameState, p: Person, home: Structure) {
  giveUpRoom(s, p);
  p.kind = 'resident'; p.home = home.id; p.wants = []; p.nights = p.via = p.stayed = undefined;
  p.wallet = Math.max(p.wallet, 40);
  if (isCamp(home)) { think(s, p, 'Pitched my tent. It will do for now.', 'meh'); log(s, `${p.name} pitched a tent on ${streetName(s, home.r + 1)}.`, 'meh'); return; }
  think(s, p, `${home.name} is home now!`, 'good');
  log(s, `${p.name} moved into ${home.name}.`, 'good');
}
/** Campers take the first proper beds that come free, and the camp goes when it is empty. */
export function rehouse(s: GameState) {
  const camp = index(s).structures.find(isCamp);
  if (!camp || camp.upgrading) return;
  const campers = index(s).people.filter((p) => p.home === camp.id);
  for (const p of campers) {
    const home = vacancy(s);
    if (!home) return;
    settle(s, p, home);
    interrupt(s, p);
  }
  strikeCamp(s, camp);
}

// ---- work
/** What a shift at someone's job pays them. */
export function wageOf(s: GameState, p: Person) { const x = p.job ? s.structures[p.job] : undefined; return x ? Math.round(defOf(x).wage * (p.star ? STAR_PAY : 1)) : 0; }
export function productivity(p: Person, x: Structure): number {
  const cat = defOf(x).category;
  return (0.7 + p.happiness / 200) * (cat === p.jobLike ? 1.25 : cat === p.jobDislike ? 0.85 : 1);
}
export function assignShift(s: GameState, p: Person, x: Structure) {
  const others = index(s).people.filter((q) => q.job === x.id && q !== p);
  p.shift = [...defOf(x).shifts].sort((a, b) =>
    others.filter((q) => q.shift === a).length - others.filter((q) => q.shift === b).length)[0] ?? 'early';
}
/** Unemployed residents apply for whatever suits them best. */
export function jobHunt(s: GameState) {
  const ix = index(s), staff = tally(ix.people, 'job');
  let open = ix.structures.filter((x) => isBuilt(x) && !x.ruined && !offSeason(s, x) && (staff.get(x.id) ?? 0) < Math.min(x.slots, maxJobs(x)));
  for (const p of ix.people) {
    // Those with the winter off may take other work meanwhile.
    const job = p.job ? s.structures[p.job] : undefined;
    if (p.kind !== 'resident' || (job && (p.pinned || !offSeason(s, job)))) continue;
    let best: Structure | undefined, top = -Infinity;
    for (const x of open) {
      const n = staff.get(x.id) ?? 0;
      const cat = defOf(x).category;
      const score = (cat === p.jobLike ? 6 : cat === p.jobDislike ? -6 : 0) - n * 8 + (n === 0 && isDepot(x) ? 10 : 0) - roadDist(s, doorOf(x), doorById(s, p.home ?? 0)) * 0.5;
      if (score > top) { top = score; best = x; }
    }
    if (best) {
      hire(s, p, best);
      staff.set(best.id, (staff.get(best.id) ?? 0) + 1);
      open = open.filter((x) => (staff.get(x.id) ?? 0) < Math.min(x.slots, maxJobs(x)));
    }
    else if (!job && rand(s) < 0.1) think(s, p, "I can't find a job here.", 'bad', 'jobs', 'There are not enough jobs.');
  }
}
/** If somewhere has nobody at all, one person moves over from the best-staffed place. */
export function coverGaps(s: GameState) {
  const ix = index(s), count = tally(ix.people, 'job');
  const gap = ix.structures.find((x) => isBuilt(x) && !x.ruined && !offSeason(s, x) && Math.min(x.slots, maxJobs(x)) > 0 && !count.get(x.id));
  if (!gap) return;
  const x = ix.structures.reduce((a, b) => ((count.get(b.id) ?? 0) > (count.get(a.id) ?? 0) ? b : a));
  if ((count.get(x.id) ?? 0) < 2) return;
  const from = { x, team: ix.people.filter((q) => q.job === x.id) };
  const p = from.team.filter((q) => !q.pinned && q.doing !== 'work' && q.doing !== 'drive')
    .sort((a, b) => +(b.jobDislike === defOf(from.x).category) - +(a.jobDislike === defOf(from.x).category))[0];
  if (p) hire(s, p, gap);
}
/** Whether the town is short of homes or of work, and what to do about it. */
export function homesAndJobs(s: GameState) {
  const ix = index(s), sum = (f: (x: Structure) => number) => ix.structures.reduce((n, x) => n + (isBuilt(x) && !x.ruined ? f(x) : 0), 0);
  const beds = sum((x) => (isCamp(x) ? 0 : Math.max(0, bedsOf(x) - (ix.homes.get(x.id)?.length ?? 0))));
  const jobs = sum((x) => (offSeason(s, x) ? 0 : Math.max(0, x.slots - (ix.staff.get(x.id)?.length ?? 0))));
  const tents = sum((x) => (isCamp(x) ? ix.homes.get(x.id)?.length ?? 0 : 0));
  const idle = ix.people.filter((p) => p.kind === 'resident' && !p.job).length;
  const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  const [need, text] = ((): ['homes' | 'work' | null, string] => {
    if (tents) return ['homes', `${many(tents, 'resident')} in tents. Build homes.`];
    if (idle > jobs) return ['work', `${idle} out of work and ${many(jobs, 'open job')}. Build somewhere to work.`];
    if (jobs && !beds) return ['homes', `${many(jobs, 'open job')} and no free beds. Build homes.`];
    if (jobs) return [null, `${many(jobs, 'open job')} and ${many(beds, 'free bed')}. Newcomers will fill them.`];
    if (beds) return ['work', `${many(beds, 'free bed')} but no open jobs. Build somewhere to work.`];
    return [null, 'Every bed and every job is taken. Time to build!'];
  })();
  return { beds, jobs, tents, idle, need, text };
}
/** Free beds and open positions attract people looking for work. */
export function jobSeekers(s: GameState, emit: Emit) {
  const ix = index(s);
  const open = ix.structures.reduce((n, x) => n + (isBuilt(x) && !x.ruined && !offSeason(s, x) ? Math.max(0, x.slots - (ix.staff.get(x.id)?.length ?? 0)) : 0), 0);
  if (!open || rand(s) > 0.06 + s.rating / 500) return;
  // Work is worth a few nights in a tent, if there is land to spare.
  const home = vacancy(s) ?? (open > 1 && rand(s) < CAMP_CHANCE ? campWithRoom(s, 3) : undefined);
  if (!home) return;
  const p = makePerson(s, 'resident');
  settle(s, p, home);
  think(s, p, 'I saw a help wanted ad. Fresh start!', 'good');
  if (small(s)) emit({ type: 'toast', text: `${p.name} came to town for work`, mood: 'good' });
}
export function hire(s: GameState, p: Person, x: Structure) {
  p.job = x.id;
  assignShift(s, p, x);
  const cat = defOf(x).category;
  think(s, p, `Got a job at ${x.name}. ${cat === p.jobLike ? 'My dream!' : cat === p.jobDislike ? 'Oh well.' : ''}`.trim(),
    cat === p.jobLike ? 'good' : cat === p.jobDislike ? 'bad' : 'meh');
}
function payUp(s: GameState, p: Person, emit: Emit) {
  if (p.workFrom === null) return;
  const pay = Math.round(wageOf(s, p) * clamp((s.time - p.workFrom) / 480, 0, 1.5));
  p.workFrom = null;
  if (!pay) return;
  p.wallet += pay;
  const x = p.job ? s.structures[p.job] : undefined;
  earn(s, -pay, x);
  emit({ type: 'cash', at: p.pos, amount: -pay });
}
const inShift = (p: Person, t: number) => {
  const m = minuteOf(t), sh = SHIFTS[p.shift];
  return m >= sh.start && m < sh.end;
};

// ---- going places
export function walkSpeed(s: GameState) {
  return WALK_SPEED * mod(s, 'walk') * (s.weather === 'snow' ? 0.8 : s.weather === 'storm' ? 1.15 : 1);
}
function go(s: GameState, p: Person, to: number, doing: Person['doing'], point?: Point) {
  p.target = to; p.doing = doing;
  const dest = point ?? doorById(s, to);
  // Already there: a zero-length trip arrives on the next tick.
  p.ride = undefined;
  if (p.at === to && to !== 0 && !point) { p.trip = { pts: [p.pos, p.pos], len: 0, d: 0, speed: 1 }; return; }
  p.at = null;
  p.trip = makeTrip(s, p.pos, dest, walkSpeed(s) * (0.85 + (p.id % 7) * 0.05));
  if (p.trip.len > BIKE_FROM) p.trip.speed *= BIKE_SPEED;
  if (!point) catchRide(s, p, dest);
}

export function priceAt(s: GameState, x: Structure): number {
  const v = venueOf(s, x);
  return v ? Math.round(v.price * x.price * (1 + LEVEL_PRICE * (x.level - 1)) * mod(s, 'sale') * (comboOf(s, x) ? COMBO_BONUS : 1)) : 0;
}
/** Combos only change when the layout does, which always bumps rev. */
const combos = new WeakMap<GameState, { rev: number; found: Map<number, string | null> }>();
export function comboOf(s: GameState, x: Structure): string | null {
  if (!isBuilt(x)) return null;
  let known = combos.get(s);
  if (!known || known.rev !== s.rev) combos.set(s, (known = { rev: s.rev, found: new Map() }));
  let id = known.found.get(x.id);
  if (id === undefined) {
    const near = new Set(neighbours(s, x.c, x.r).filter(isBuilt).flatMap((n) => partsOf(n.def))), own = partsOf(x.def);
    id = COMBOS.find((c) => (own.includes(c.a) && near.has(c.b)) || (own.includes(c.b) && near.has(c.a)))?.id ?? null;
    known.found.set(x.id, id);
  }
  return id;
}
export function venueOpen(s: GameState, x: Structure): boolean {
  const v = defOf(x).venue;
  if (!v || !isUsable(x) || offSeason(s, x)) return false;
  if (defOf(x).outdoor && !isTop(x) && s.weather === 'storm') return false;
  const m = minuteOf(s.time);
  if (defOf(x).fair) return fairOn(s.time) && m >= 540 && m < 1320 && s.weather !== 'storm';
  if (v.free) { const sun = sunOf(s.time); return m >= sun.rise && m < sun.set + 120 && (s.weather !== 'storm' || (!!defOf(x).outdoor && isTop(x))); }
  if (v.uses && !servings(x).length) return false;
  return (index(s).onDuty.get(x.id)?.length ?? 0) > 0;
}

const lifted = (s: GameState, p: Person) => !!p.lift && p.lift.until > s.time;
function choose(s: GameState, p: Person, ok: (x: Structure) => boolean): Structure | undefined {
  let best: Structure | undefined, top = -Infinity;
  for (const x of index(s).venues) {
    const v = defOf(x).venue!;
    if (!ok(x) || !venueOpen(s, x)) continue;
    const price = priceAt(s, x);
    if (price > p.wallet || (index(s).guests.get(x.id) ?? 0) >= seatsOf(s, x)) continue;
    const score = (p.likes.some((t) => suits(v, t)) ? 5 : 0) - (p.dislikes.includes(v.tag) ? 6 : 0) + (favouriteAt(s, p, x) ? 3 : 0) + (defOf(x).parts ? NOVELTY : 0) - farness(s, p, doorOf(x)) * 0.5
      + appealAt(s, x.c, x.r) * 0.2 - (x.price - 1) * 8 - (x.trash > 60 ? 2 : 0) + (x.level - 1) * LEVEL_PULL * 0.5 + (defOf(x).lift && p.kind === 'resident' && !lifted(s, p) ? LIFT_PULL : 0) + rand(s) * 5;
    if (score > top) { top = score; best = x; }
  }
  return best;
}

function decide(s: GameState, p: Person, emit: Emit) {
  if (p.kind === 'visitor') return decideVisitor(s, p);
  const home = p.home ?? 0, m = minuteOf(s.time), sh = SHIFTS[p.shift];
  const job = p.job ? s.structures[p.job] : undefined;
  const open = !!job && isUsable(job) && !offSeason(s, job);
  if (job && open) {
    const lead = roadDist(s, p.pos, doorOf(job)) / walkSpeed(s) + 10 + (p.id % 5) * 6;
    if (m >= sh.start - lead && m < sh.end - 45) return go(s, p, job.id, 'work');
  }
  payUp(s, p, emit);
  const bed = m >= sh.sleep && m < (sh.sleep < sh.wake ? sh.wake : DAY);
  if (bed || (sh.sleep > sh.wake && m < sh.wake)) return go(s, p, home, 'sleep');
  const shiftSoon = job && open && m < sh.start && sh.start - m < 150;
  if (shiftSoon) return go(s, p, home, 'home');

  if (p.hunger > 50) {
    const food = choose(s, p, (x) => venueOf(s, x)!.eat >= 35);
    if (food) return go(s, p, food.id, 'visit');
    if (p.hunger > 70) {
      think(s, p, 'Nowhere to eat, so toast at home again.', 'bad', 'food', 'There is nowhere open to eat.');
      return go(s, p, home, 'home');
    }
  }
  if (p.fun > 45 && p.wallet > 25) {
    const fun = choose(s, p, (x) => venueOf(s, x)!.fun >= 25);
    if (fun) return go(s, p, fun.id, 'visit');
    if (p.fun > 75) think(s, p, "There's nothing to do.", 'bad', 'bored', 'There is not enough to do.');
  }
  // An idea beats an evening at home.
  const kitchen = kitchenFor(s, p);
  if (kitchen) return go(s, p, kitchen.id, 'tinker');
  if (rand(s) < 0.4 && s.weather !== 'storm') {
    const near = { x: Math.round(p.pos.x) + randInt(s, -2, 2), y: Math.round(p.pos.y) + randInt(s, -1, 1) };
    if (roadOpen(s, near.x, near.y)) return go(s, p, home, 'stroll', near);
  }
  go(s, p, home, 'home');
}

function decideVisitor(s: GameState, p: Person) {
  const m = minuteOf(s.time), done = !p.wants.length || p.wallet < 8 || m > 1290 || m < 300;
  giveUpRoom(s, p);
  if (done && p.nights && m >= 720) {
    const inn = bookRoom(s, p);
    if (inn) return go(s, p, inn.id, 'sleep');
    p.nights = 0; p.happiness = clamp(p.happiness - 5, 0, 100);
    think(s, p, 'Every room I can afford is taken.', 'bad', 'rooms', "Visitors can't find a room for the night.");
  }
  if (done) {
    if (p.happiness > 65 && !p.stayed && m > 960 && rand(s) < 0.1) think(s, p, 'I wish I could stay a little longer.', 'meh', 'stay', 'Visitors would stay longer if they had somewhere to sleep.');
    const via = p.via ? s.structures[p.via] : undefined;
    return go(s, p, via && isUsable(via) ? via.id : 0, 'leave');
  }
  const want = p.wants[0], prize = p.critic ? s.structures[p.critic] : undefined;
  if (prize && m < 1200) {
    if (venueOpen(s, prize)) return go(s, p, prize.id, 'visit');
    // Between shifts or waiting for a delivery: take a stroll and come back.
    p.doing = 'idle'; p.until = s.time + 30; return;
  }
  const x = choose(s, p, (v) => suits(defOf(v).venue!, want));
  if (x) return go(s, p, x.id, 'visit');
  p.wants.shift();
  const exists = index(s).venues.some((v) => suits(defOf(v).venue!, want) && isBuilt(v));
  const locked = !s.unlocked.some((d) => { const v = STRUCTURES[d].venue; return v && worksHere(s, STRUCTURES[d]) && suits(v, want); });
  p.happiness = clamp(p.happiness - (locked ? 3 : 8), 0, 100);
  think(s, p, exists ? `Couldn't get ${TAG_NAMES[want]}. Closed, full or sold out.` : `I was hoping for ${TAG_NAMES[want]}.`, 'bad',
    `want-${want}`, exists ? `The town needs more places for ${TAG_NAMES[want]}.` : `Visitors are hoping for ${TAG_NAMES[want]}.`);
  p.doing = 'idle'; p.until = s.time + 10;
}

/** Whatever is on the shelf. Treats are dearer, so they go more slowly. */
function onShelf(s: GameState, x: Structure): Good {
  const all = servings(x), { treats } = defOf(x).venue!, spoken = new Set(specialsAt(s, x).flatMap(ingredientsOf));
  // The last of something an invention needs is kept back for it.
  const odds = all.map((g) => (spoken.has(g) && x.stock[g]! < 5 ? 0.1 : treats?.includes(g) ? clamp(5 / GOODS[g].price, 0.15, 0.8) : 1));
  let roll = rand(s) * odds.reduce((a, b) => a + b, 0);
  return all.find((_, i) => (roll -= odds[i]) < 0) ?? all[0];
}
function serve(s: GameState, p: Person, x: Structure, emit: Emit): boolean {
  const v = venueOf(s, x)!;
  let price = priceAt(s, x);
  p.having = undefined;
  if (!venueOpen(s, x) || price > p.wallet || (index(s).guests.get(x.id) ?? 0) >= seatsOf(s, x)) {
    p.happiness = clamp(p.happiness - 3, 0, 100);
    think(s, p, `Walked all the way to ${x.name} and couldn't get in.`, 'bad', `full-${x.id}`, `${x.name} keeps turning people away.`);
    return false;
  }
  if (v.uses) {
    const d = orderFrom(s, p, x), dear = Math.round(price * IDEAS.price);
    if (d && dear <= p.wallet) {
      // One of whatever goes into it, so an invention uses up no more than anything else does.
      price = dear; p.having = { made: d.id };
      x.stock[pick(s, ingredientsOf(d))]! -= 1;
    } else {
      const g = onShelf(s, x);
      p.having = { good: g }; x.stock[g]! -= 1;
    }
  }
  if (price) {
    p.wallet -= price; s.stats.sales += price;
    earn(s, price, x);
    emit({ type: 'cash', at: doorOf(x), amount: price });
  }
  x.today.visits++;
  x.trash = Math.min(100, x.trash + (v.free ? 0.6 : 1.1) * mod(s, 'litter'));
  p.until = s.time + Math.round(v.stay * (0.8 + rand(s) * 0.4));
  if (defOf(x).lift && p.kind === 'resident') p.lift = { def: x.def, until: s.time + LIFT_DAYS * DAY };
  return true;
}
/** What someone does at a lake depends on the season, the weather and the person. */
export function lakeActivity(s: GameState, p: Person): 'swim' | 'fish' | 'skate' {
  const season = seasonAt(s);
  if (season === 'winter') return 'skate';
  const warm = season === 'summer' ? s.weather !== 'rain' : s.weather === 'clear' && season === 'spring';
  return warm && (p.id + dayOf(s.time)) % 3 ? 'swim' : 'fish';
}
function atTheLake(s: GameState, p: Person, x: Structure, emit: Emit) {
  const doing = lakeActivity(s, p);
  if (doing !== 'fish') { think(s, p, doing === 'swim' ? 'The water was perfect!' : 'Skated a whole lap without falling over.', 'good'); return; }
  const n = randInt(s, 0, 3), room = storageOf(x) - stockTotal(x);
  if (!n) { think(s, p, 'Nothing biting today. Still nice to sit there.', 'meh'); return; }
  think(s, p, n === 3 ? 'Three fish in one go!' : `Caught ${n === 1 ? 'a fish' : 'two fish'} at ${x.name}.`, 'good');
  const kept = Math.min(n, room);
  if (kept < 1) return;
  x.stock.fish = (x.stock.fish ?? 0) + kept;
  emit({ type: 'pop', at: doorOf(x), text: '><>' });
}
/** A critic heads for one top-level place, and their verdict depends on how it is run. */
export function sendCritic(s: GameState) {
  const tops = index(s).venues.filter((x) => isTop(x) && isUsable(x) && defOf(x).category === 'food' && x.last.visits > 0);
  if (!tops.length || rand(s) > 1 - (1 - CRITIC_CHANCE) ** tops.length) return;
  const x = pick(s, tops), p = makePerson(s, 'visitor');
  p.critic = x.id; p.wallet = 400; p.wants = tagsOf(defOf(x).venue!).slice(0, 1); p.dislikes = [];
  log(s, `A critic is on the way to ${x.name}.`, 'meh');
}
function review(s: GameState, p: Person, x: Structure, emit: Emit) {
  p.critic = undefined; p.wants = [];
  const gripe = x.trash > 60 ? 'the litter' : x.price > 1.1 ? 'the prices' : null;
  if (gripe) { log(s, `The critic ${p.name} liked ${x.name}, but not ${gripe}.`, 'meh'); return; }
  s.reviewUntil = s.time + DAY;
  think(s, p, `Five stars for ${x.name}!`, 'good');
  log(s, `Five stars for ${x.name}! ${p.name}'s review is filling the town.`, 'good');
  emit({ type: 'toast', text: `Rave review for ${x.name}`, mood: 'good' });
}
function enjoyed(s: GameState, p: Person, x: Structure, emit: Emit) {
  const v = venueOf(s, x)!;
  p.hunger = clamp(p.hunger - v.eat, 0, 100);
  p.fun = clamp(p.fun - v.fun, 0, 100);
  if (p.kind === 'visitor' && p.wants[0] && suits(v, p.wants[0])) p.wants.shift();
  if (x.def === 'lake') atTheLake(s, p, x, emit);
  const liked = p.likes.some((t) => suits(v, t)), hated = !liked && p.dislikes.includes(v.tag);
  let d = (liked ? 9 : hated ? -4 : 5) + (x.level - 1) * 2;
  if (x.price > 1.1) { d -= 5; if (rand(s) < 0.4) think(s, p, `${x.name} is pricey.`, 'bad', `price-${x.id}`); }
  if (x.price < 0.9) d += 2;
  if (x.trash > 60) { d -= 5; think(s, p, `There's litter everywhere at ${x.name}.`, 'bad', 'litter', 'The streets are getting messy.'); }
  d += clamp(appealAt(s, x.c, x.r) * 0.3, -3, 3);
  const made = p.having?.made === undefined ? undefined : s.ideas?.made.find((q) => q.id === p.having!.made);
  if (made) d += triedIt(s, p, x, made, emit);
  p.happiness = clamp(p.happiness + d, 0, 100);
  inspire(s, p, x, p.having, liked, emit);
  p.having = undefined;
  if (liked) {
    think(s, p, pick(s, [`I love ${x.name}!`, `${x.name} was exactly what I wanted.`, `Best visit to ${x.name} yet.`]), 'good', `love-${x.id}`, `People love ${x.name}.`);
    emit({ type: 'pop', at: p.pos, text: '♥' });
  } else if (hated) think(s, p, `${x.name}? Not for me.`, 'meh');

  if (p.critic === x.id) review(s, p, x, emit);
  if (p.kind === 'resident' && p.friends.length < 5 && rand(s) < 0.12) {
    const mate = index(s).people.find((q) => q !== p && q.kind === 'resident' && q.at === x.id && q.doing === 'visit' && !p.friends.includes(q.id) && q.friends.length < 5);
    if (mate) {
      p.friends.push(mate.id); mate.friends.push(p.id);
      think(s, p, `Made friends with ${mate.name} at ${x.name}.`, 'good');
      think(s, mate, `Made friends with ${p.name} at ${x.name}.`, 'good');
      log(s, `${p.name} and ${mate.name} became friends at ${x.name}.`, 'good');
      emit({ type: 'pop', at: p.pos, text: '♥♥' });
    }
  }
}

function arrive(s: GameState, p: Person, emit: Emit) {
  const x = p.target ? s.structures[p.target] : undefined;
  if (p.doing === 'leave') return depart(s, p);
  if (p.doing === 'stroll') { p.at = null; p.until = s.time + randInt(s, 5, 25); p.fun = clamp(p.fun - 6, 0, 100); return; }
  if (!x) { p.doing = 'idle'; p.at = null; p.until = s.time + 10; return; }
  p.at = x.id;
  if (p.doing === 'work') {
    if (!isUsable(x) || !inShift(p, s.time + 30)) { p.doing = 'idle'; p.until = s.time + 20; return; }
    p.workFrom ??= s.time;
    p.until = s.time - minuteOf(s.time) + SHIFTS[p.shift].end;
  } else if (p.doing === 'visit') {
    if (!serve(s, p, x, emit)) { p.doing = 'idle'; p.until = s.time + 5; if (p.kind === 'visitor') p.wants.shift(); }
  } else if (p.doing === 'sleep' && p.kind === 'visitor') {
    if (!isUsable(x)) { p.doing = 'idle'; p.until = s.time + 5; return; }
    checkIn(s, p, x, emit);
  } else if (p.doing === 'sleep') {
    const m = minuteOf(s.time), wake = SHIFTS[p.shift].wake;
    p.until = s.time + (wake > m ? wake - m : DAY - m + wake);
  } else p.until = s.time + randInt(s, 45, 110);
}

function depart(s: GameState, p: Person) {
  s.visitorSat += (p.happiness - s.visitorSat) * 0.04;
  strike(s, p);
}

function finish(s: GameState, p: Person, emit: Emit) {
  const x = p.at ? s.structures[p.at] : undefined;
  if (p.doing === 'visit' && x) {
    enjoyed(s, p, x, emit);
    if (p.kind === 'visitor' && p.happiness >= 66 && rand(s) < 0.16) {
      const home = vacancy(s);
      if (home) { settle(s, p, home); if (small(s)) emit({ type: 'toast', text: `${p.name} is moving in!`, mood: 'good' }); }
      else think(s, p, "I'd live here if there was a bed free.", 'meh', 'beds', 'People would move here if there were free beds.');
    }
  } else if (p.doing === 'tinker' && x) {
    p.fun = clamp(p.fun - 25, 0, 100);
    tinkered(s, p, x, emit);
  } else if (p.doing === 'home') {
    if (p.hunger > 45) p.hunger = 20;
    p.fun = clamp(p.fun - 8, 0, 100);
  } else if (p.doing === 'sleep') { p.hunger = clamp(p.hunger, 0, 55); if (p.kind === 'visitor') wakeGuest(s, p); }
  p.doing = 'idle';
  decide(s, p, emit);
}

export function happinessTarget(s: GameState, p: Person): { label: string; value: number }[] {
  const home = p.home ? s.structures[p.home] : undefined;
  const job = p.job ? s.structures[p.job] : undefined;
  const rows = [{ label: 'Living in ' + s.town, value: 58 }];
  const add = (label: string, value: number) => { if (Math.round(value)) rows.push({ label, value: Math.round(value) }); };
  add(p.hunger > 60 ? 'Hungry' : 'Well fed', p.hunger > 60 ? -(p.hunger - 60) * 0.4 : 4);
  add(p.fun > 60 ? 'Bored' : 'Having fun', p.fun > 60 ? -(p.fun - 60) * 0.4 : 6);
  if (job) { const c = defOf(job).category; add(c === p.jobLike ? 'Loves the job' : c === p.jobDislike ? 'Dislikes the job' : '', c === p.jobLike ? 10 : c === p.jobDislike ? -9 : 0); }
  else add('Out of work', -12);
  if (home && isCamp(home)) add('Living in a tent', -12);
  else if (home) { const a = appealAt(s, home.c, home.r); add(a >= 0 ? 'Nice neighbourhood' : 'Unpleasant neighbours', a * 0.9); if (isTop(home)) add('Roof garden', 7); }
  if (home?.ruined) add('Fire damage at home', -8);
  add('Friends', Math.min(3, p.friends.length) * 3);
  const lift = lifted(s, p) ? STRUCTURES[p.lift!.def]?.lift : undefined;
  if (lift) add(lift.label, lift.value);
  add('Clean water', waterSupply(s).share * CLEAN_WATER);
  add('Town perks', mod(s, 'happy'));
  if (s.festivalUntil > s.time) add('Festival!', 8);
  return rows;
}

export function updatePeople(s: GameState, emit: Emit) {
  const slow = s.time % 10 === 0;
  for (const p of index(s).people) {
    if (!s.people[p.id]) continue;
    p.hunger = clamp(p.hunger + (p.doing === 'sleep' ? 0.02 : 0.085), 0, 100);
    if (p.doing !== 'sleep') p.fun = clamp(p.fun + 0.075, 0, 100);
    if (slow && p.kind === 'resident') {
      const target = happinessTarget(s, p).reduce((a, b) => a + b.value, 0);
      p.happiness = clamp(p.happiness + (target - p.happiness) * 0.03, 0, 100);
    }
    if (p.doing === 'drive') continue; // the vehicle is in charge
    if (p.ride) { updateRider(s, p); continue; }
    if (p.trip) { if (advance(p)) arrive(s, p, emit); continue; }
    if (s.time >= p.until) finish(s, p, emit);
  }
}

/** Visitors expected by road each day, at the current rating. */
export function expectedVisitors(s: GameState): number {
  const venues = index(s).venues.reduce((n, x) => n + (!isUsable(x) || offSeason(s, x) || (defOf(x).fair && !fairOn(s.time)) ? 0 : isTop(x) && !defOf(x).outdoor && defOf(x).category === 'entertainment' ? 3 : 1), 0);
  let n = 5 + (s.rating / 100) * (8 + venues * 7);
  n += (s.rating / 100) * 7 * index(s).structures.reduce((k, x) => k + (x.def === 'statue' && isTop(x) && isUsable(x) ? 1 : 0), 0);
  n *= pull(s) * classicPull(s) * mod(s, 'arrivals') * { spring: 1.05, summer: 1.2, autumn: 1, winter: 0.85 }[seasonAt(s)];
  n *= { clear: 1.1, cloudy: 1, fog: 0.9, rain: 0.7, storm: 0.35, snow: 0.8 }[s.weather];
  if ((s.reviewUntil ?? 0) > s.time) n *= 1.4;
  return s.festivalUntil > s.time ? n * 2.2 : n;
}
export function updateArrivals(s: GameState) {
  const m = minuteOf(s.time);
  if (m < 480 || m > 1110) return;
  if (visitorsNow(s) >= visitorLimit(s)) return;
  if (rand(s) < expectedVisitors(s) / 630) newVisitor(s);
}
