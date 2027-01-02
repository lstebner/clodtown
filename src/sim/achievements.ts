/** Achievements: things for a town to be proud of. Each town starts its own set. They bring no money or XP, so nobody has to chase one. */
import { isCamp } from './camp';
import { notables } from './cards';
import { DAY } from './config';
import { CARDS, COMBOS, CROPS, DISTRICTS, FOREIGN_TOWNS, PLANS, STRUCTURE_LIST, partsOf } from './data';
import { isKnown, planState } from './plans';
import { crews } from './production';
import { campaignsOn, fairHere, lineWait, visitorNews } from './travel';
import type { Emit, GameState, Good, Person, Structure, TransitKind } from './types';
import { appealAt, auraOf, cell, clamp, deed, defOf, index, isBuilt, isTop, isUsable, log, neighbours, rainbowNow, seasonAt, seasonOf, seatsOf } from './util';
import { viewAt } from './wild';

export const FEAT_GROUPS = { town: 'Growing up', build: 'Card and scissors', near: 'Good neighbours', work: 'Farms and trade', people: 'The locals', visit: 'Wish you were here', ride: 'Getting around', odd: 'Little moments' } as const;
export type FeatGroup = keyof typeof FEAT_GROUPS;
export interface Achievement {
  id: string; group: FeatGroup; name: string; text: string;
  /** How far the town has got. It is done at `goal`, or at 1 if there is none to count towards. */
  now: (s: GameState) => number; goal?: number; /** Counted in dollars. */ money?: boolean;
  /** Blueprints it would give away. It stays a secret until the player can see all of them. */
  plans?: string[]; /** Any other reason to keep quiet about it. */ secret?: (s: GameState) => boolean;
}

/** Keeps an answer until a building changes. For anything slow that depends on nothing else. */
function settled(f: (s: GameState) => number) {
  const last = new WeakMap<GameState, { rev: number; n: number }>();
  return (s: GameState) => { let q = last.get(s); if (q?.rev !== s.rev) last.set(s, q = { rev: s.rev, n: f(s) }); return q.n; };
}
/** What one town can have without another island. The rest can't all stand in one place, and mustn't be given away by a number. */
const NEARBY = STRUCTURE_LIST.map((d) => d.id).filter((d) => !PLANS.some((p) => p.isle && p.unlock?.includes(d))), LOCAL_CROPS = (Object.keys(CROPS) as Good[]).filter((g) => !CROPS[g]!.climate);
const built = (s: GameState) => index(s).structures.filter((x) => isBuilt(x) && !isCamp(x));
const homes = (s: GameState) => built(s).filter((x) => defOf(x).beds);
const residents = (s: GameState) => index(s).people.filter((p) => p.kind === 'resident');
const most = <T>(all: readonly T[], f: (v: T) => number) => all.reduce((n, v) => Math.max(n, f(v)), 0);
/** How many different things of one kind the town has done, such as crops brought in. */
const done = (s: GameState, kind: string) => s.deeds?.reduce((n, d) => n + +d.startsWith(`${kind}:`), 0) ?? 0;
const did = (s: GameState, what: string) => +!!s.deeds?.includes(what);
/** What each kind of place goes well with, and the combo that makes. */
const PARTNERS = new Map<string, Map<string, string>>();
for (const { id, a, b } of COMBOS) for (const [p, q] of [[a, b], [b, a]]) PARTNERS.set(p, (PARTNERS.get(p) ?? new Map<string, string>()).set(q, id));
/** How many combos a place is part of, with everything around it. */
function combosAt(s: GameState, x: Structure) {
  const found = new Set<string>(), own = partsOf(x.def).flatMap((d) => PARTNERS.get(d) ?? []);
  if (own.length) for (const n of neighbours(s, x.c, x.r)) if (isBuilt(n)) for (const d of partsOf(n.def)) for (const m of own) { const id = m.get(d); if (id) found.add(id); }
  return found.size;
}
/** The most homes side by side along one street, each with walls painted a colour of its own. */
function rainbowRow(s: GameState) {
  const { grid } = index(s);
  return most(homes(s), (x) => {
    const seen = new Set<string>();
    for (let c = x.c; ; c++) {
      const q = grid.get(cell(c, x.r)), colour = q && isBuilt(q) && defOf(q).beds && !isCamp(q) ? q.paint?.wall : undefined;
      // The blocks are numbered row by row, so the end of one row would run on into the next.
      if (!q || q.r !== x.r || !colour || seen.has(colour)) return seen.size;
      seen.add(colour);
    }
  });
}
const inDreamJob = (p: Person, x: Structure) => p.jobLike === defOf(x).category;
const lines = (s: GameState, kind?: TransitKind) => s.transit?.lines.filter((l) => l.stops.length > 1 && (!kind || l.kind === kind)) ?? [];
const running = (s: GameState, def: string) => index(s).structures.some((x) => x.def === def && !lineWait(s, x));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'pop-100', group: 'town', name: 'Triple Digits', text: 'Reach 100 residents.', goal: 100, now: (s) => s.peakPop },
  { id: 'pop-500', group: 'town', name: 'Getting Crowded', text: 'Reach 500 residents.', goal: 500, now: (s) => s.peakPop },
  { id: 'pop-1000', group: 'town', name: 'The Big Smoke', text: 'Reach 1,000 residents.', goal: 1000, now: (s) => s.peakPop },
  { id: 'district', group: 'town', name: 'Elbow Room', text: 'Buy a second district.', now: (s) => +(s.districts.length > 1) },
  { id: 'districts', group: 'town', name: 'Edge of the Map', text: 'Buy every district.', goal: DISTRICTS.length, now: (s) => s.districts.length },
  { id: 'rating', group: 'town', name: 'Talk of the County', text: 'Get a town rating of 85.', goal: 85, now: (s) => s.rating },
  { id: 'cash', group: 'town', name: 'Rainy Day Fund', text: 'Have $250,000 put by.', goal: 250000, money: true, now: (s) => s.cash },
  { id: 'credit', group: 'town', name: 'Good as Gold', text: 'Earn an excellent credit score.', goal: 80, now: (s) => s.bank.credit },

  { id: 'lumber', group: 'build', name: 'Do It Yourself', text: 'Build something without importing any lumber for it.', now: (s) => +built(s).some((x) => x.homemade) },
  { id: 'top', group: 'build', name: 'Third Time Lucky', text: 'Get any building to level 3.', now: (s) => +index(s).structures.some(isTop) },
  { id: 'sites', group: 'build', name: 'Busy Bees', text: 'Have six crews hard at work at once.', goal: 6, now: (s) => crews(s).active.length },
  { id: 'row', group: 'build', name: 'Rainbow Row', text: 'Line up five homes along a street, each painted a different colour.', goal: 5, now: rainbowRow },
  { id: 'every', group: 'build', name: 'One of Everything', text: 'Have one of every building, all standing at once.', goal: NEARBY.length, now: settled((s) => new Set(built(s).filter((x) => NEARBY.includes(x.def)).map((x) => x.def)).size) },
  { id: 'plans', group: 'build', name: 'Nothing Up Our Sleeve', text: 'Collect every blueprint.', goal: PLANS.filter((p) => !p.isle).length, now: (s) => PLANS.filter((p) => !p.isle && isKnown(s, p)).length },
  { id: 'dreamt', group: 'build', name: 'Two for One', text: 'Build a place that one of your residents dreamed up.', secret: (s) => !s.ideas?.pitch && !s.ideas?.pitched.length, now: (s) => +built(s).some((x) => defOf(x).parts) },

  { id: 'combos', group: 'near', name: 'Perfect Pairs', text: 'Find 5 combos.', goal: 5, now: (s) => s.combos.length },
  { id: 'combos-all', group: 'near', name: 'Made for Each Other', text: 'Find every combo.', goal: COMBOS.length, now: (s) => s.combos.length },
  { id: 'triangle', group: 'near', name: 'Love Triangle', text: 'Put one place where it makes two different combos at once.', now: settled((s) => +built(s).some((x) => combosAt(s, x) > 1)) },
  { id: 'looks', group: 'near', name: 'Best Spot in Town', text: 'Give a home looks of +15.', goal: 15, now: (s) => most(homes(s), (x) => appealAt(s, x.c, x.r)) },
  { id: 'eyesores', group: 'near', name: 'Not in My Backyard', text: 'Have eight places with bad looks, none of them next to a home.', goal: 8, now: settled((s) => built(s).filter((x) => auraOf(x) < 0 && !neighbours(s, x.c, x.r).some((n) => defOf(n).beds)).length) },
  { id: 'view', group: 'near', name: 'Room with a View', text: 'Build a home beside a lake or mountain that was here before you.', now: (s) => +homes(s).some((x) => viewAt(s, x.c, x.r) > 0) },

  { id: 'crops', group: 'work', name: 'A Bit of Everything', text: 'Bring in a harvest of every crop there is.', goal: LOCAL_CROPS.length, now: (s) => LOCAL_CROPS.filter((g) => s.deeds?.includes(`crop:${g}`)).length },
  { id: 'compost', group: 'work', name: 'Black Gold', text: 'Grow a crop in compost.', now: (s) => +index(s).structures.some((x) => x.farm?.compost) },
  { id: 'habit', group: 'work', name: 'Creature of Habit', text: 'Harvest the same crop ten times in a row on one farm.', goal: 10, now: (s) => most(index(s).structures, (x) => x.farm?.harvests ?? 0) },
  { id: 'towns', group: 'work', name: 'Pen Pals', text: 'Fill an order for every town that writes to you.', goal: FOREIGN_TOWNS.length, now: (s) => done(s, 'order') },
  { id: 'sell', group: 'work', name: 'Perfect Timing', text: 'Sell 50 of something in one go while its price is high.', now: (s) => did(s, 'sell') },

  { id: 'notables', group: 'people', name: 'Friends in High Places', text: 'Have 4 notable people living in town.', goal: 4, now: (s) => notables(s).filter((q) => q.state === 'here').length },
  { id: 'notables-all', group: 'people', name: "Who's Who", text: 'Collect every notable person.', goal: CARDS.filter((c) => c.person).length, now: (s) => notables(s).filter((q) => q.state !== 'unknown').length },
  { id: 'happy', group: 'people', name: 'Happy Place', text: 'Have 250 overjoyed residents at the same time.', goal: 250, now: (s) => residents(s).filter((p) => p.happiness > 80).length },
  { id: 'hands', group: 'people', name: 'All Hands', text: 'Have at least 100 residents, and nobody out of work.', now: (s) => { const all = residents(s); return +(all.length >= 100 && all.every((p) => p.job)); } },
  { id: 'dream', group: 'people', name: 'Dream Team', text: 'Staff a place with six people or more, all in their dream job.', now: (s) => +built(s).some((x) => { const team = index(s).staff.get(x.id) ?? []; return team.length >= 6 && team.every((p) => inDreamJob(p, x)); }) },
  { id: 'camp', group: 'people', name: 'Happy Campers', text: 'Turn a tent camp into proper homes.', now: (s) => did(s, 'camp') },
  { id: 'idea', group: 'people', name: 'Eureka!', text: 'Have a resident invent something people like.', now: (s) => +!!s.ideas?.made.some((d) => !d.flop) },
  { id: 'classic', group: 'people', name: 'Just Like Grandma Made', text: 'Have an invention become a town classic.', now: (s) => +!!s.ideas?.made.some((d) => d.classic) },

  { id: 'visitors', group: 'visit', name: 'Word Gets Around', text: 'Welcome 1,000 visitors.', goal: 1000, now: (s) => s.stats.visitors },
  { id: 'visitors-50k', group: 'visit', name: 'On Every Postcard', text: 'Welcome 50,000 visitors.', goal: 50000, now: (s) => s.stats.visitors },
  { id: 'critic', group: 'visit', name: 'Five Stars', text: 'Get a rave review from a critic.', now: (s) => +!!s.reviewUntil },
  { id: 'price', group: 'visit', name: 'Worth Every Penny', text: 'Pack out a place with 10 seats or more while its prices are high.', now: (s) => +index(s).venues.some((x) => x.price > 1.1 && !defOf(x).venue!.free && isUsable(x) && seatsOf(s, x) >= 10 && (index(s).guests.get(x.id) ?? 0) >= seatsOf(s, x)) },
  { id: 'winter', group: 'visit', name: 'Summer in January', text: 'Keep an outdoor attraction open in winter.', now: (s) => +(seasonAt(s) === 'winter' && index(s).structures.some((x) => defOf(x).outdoor && isTop(x) && isUsable(x))) },
  { id: 'rooms', group: 'visit', name: 'No Vacancy', text: 'Fill every hotel room in town.', plans: ['motel'], now: (s) => { const { rooms, booked } = visitorNews(s); return +(rooms > 0 && booked >= rooms); } },
  { id: 'ads', group: 'visit', name: "Can't Miss Us", text: 'Run three different adverts at once.', plans: ['agency'], goal: 3, now: (s) => campaignsOn(s).length },
  { id: 'fairs', group: 'visit', name: "Fair's Fair", text: 'Host a fair in every season.', plans: ['fair'], goal: 4, now: (s) => done(s, 'fair') },

  { id: 'bus', group: 'ride', name: 'Hop On', text: 'Open a bus route.', plans: ['buses'], now: (s) => +!!lines(s, 'bus').length },
  { id: 'change', group: 'ride', name: 'Change Here', text: 'Have two lines share a stop.', plans: ['buses'], now: (s) => { const all = lines(s).flatMap((l) => l.stops); return +(new Set(all).size < all.length); } },
  { id: 'fares', group: 'ride', name: 'Ticket to Riches', text: 'Make $500 in a day from one line, after running costs.', plans: ['buses'], goal: 500, money: true, now: (s) => most(lines(s), (l) => l.last.in - l.last.out) },
  { id: 'subway', group: 'ride', name: 'Going Underground', text: 'Open a subway line.', plans: ['subway'], now: (s) => +!!lines(s, 'subway').length },
  { id: 'modes', group: 'ride', name: 'Planes, Trains and Buses', text: 'Have a bus route, a subway line, a train station and an airport, all running.', plans: ['subway', 'station', 'airport'], goal: 4, now: (s) => +!!lines(s, 'bus').length + +!!lines(s, 'subway').length + +running(s, 'station') + +running(s, 'airport') },

  { id: 'fire', group: 'odd', name: 'To the Rescue', text: 'Put out a fire before it wrecks the place.', now: (s) => did(s, 'fire') },
  { id: 'watch', group: 'odd', name: 'Fishtank', text: 'Watch two whole days go by without changing a thing.', now: (s) => +(s.touched !== undefined && s.time - s.touched >= 2 * DAY) },
  { id: 'cow', group: 'odd', name: 'Over the Rainbow', text: 'See the Rainbow Cow out under a real rainbow.', now: (s) => +(!!rainbowNow(s) && s.scenes.some((q) => q.kind === 'cow')) },
];
export const ACHIEVEMENT: Record<string, Achievement> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

const goalOf = (a: Achievement) => a.goal ?? 1;
export interface Feat { a: Achievement; /** When the town got it. 0 if that was before anyone was counting. */ at?: number; /** Nothing may be said about it yet. */ secret: boolean; now: number; goal: number }
export const hasFeat = (s: GameState, id: string) => s.achieved?.[id] !== undefined;
/** Every achievement there is, and how the town is doing with each. */
export const feats = (s: GameState): Feat[] => ACHIEVEMENTS.map((a) => {
  const at = s.achieved?.[a.id], secret = at === undefined && (!!a.plans?.some((p) => planState(s, p) === 'later') || !!a.secret?.(s)), goal = goalOf(a);
  return { a, at, secret, goal, now: at !== undefined ? goal : secret ? 0 : clamp(Math.floor(a.now(s)), 0, goal) };
});
/** The ones the town has, newest first. */
export const featsWon = (s: GameState) => ACHIEVEMENTS.filter((a) => hasFeat(s, a.id)).sort((a, b) => s.achieved![b.id] - s.achieved![a.id]);

/** Every ten minutes, looks for anything new. Once the town has one it keeps it, whatever happens later. */
export function checkAchievements(s: GameState, emit: Emit) {
  if (fairHere(s)) deed(s, `fair:${seasonOf(s.time)}`);
  // A town from before there were any gets everything it has already earned, in one go and without a fuss.
  const old = !s.achieved, won = (s.achieved ??= {});
  if (old) {
    s.touched = s.time;
    for (const x of index(s).structures) for (const g of Object.keys(CROPS) as Good[]) if (x.stock[g] || (x.farm?.crop === g && x.farm.harvests)) deed(s, `crop:${g}`);
  }
  const ids = ACHIEVEMENTS.filter((a) => won[a.id] === undefined && a.now(s) >= goalOf(a)).map((a) => a.id);
  if (!ids.length) return;
  for (const id of ids) won[id] = old ? 0 : s.time;
  log(s, ids.length > 1 ? `${ids.length} achievements for ${s.town}!` : `Achievement: ${ACHIEVEMENT[ids[0]].name}.`, 'good', true);
  emit({ type: 'achievement', ids });
}
