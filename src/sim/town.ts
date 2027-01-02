import { checkAchievements } from './achievements';
import { helpGuide } from './guide';
import { isCamp } from './camp';
import { drawOffer, paySponsors } from './cards';
import { DAY, DAYS_PER_MONTH, DRIVE_SPEED, HISTORY_DAYS, MARKET_FLOOR, WALK_SPEED, XP, MIDSUMMER, RAINBOW_LUCK } from './config';
import { ALL_GOODS, CARD, COMBOS, CROPS, FESTIVALS, FOREIGN_TOWNS, GOODS, LEVEL_UNLOCKS, MILESTONES, STRUCTURES, type Metric, type Milestone } from './data';
import { hash, menuNight, pitchIdeas } from './ideas';
import { outputOf } from './logistics';
import { trackPeak, xpFor, xpOf } from './level';
import { bankNight, canBorrow, isBehind } from './bank';
import { comboOf, coverGaps, jobHunt, jobSeekers, makePerson, sendCritic, settle, vacancy, rehouse } from './people';
import { plansLeft } from './plans';
import { closeTransitDay } from './transit';
import { announceFair, announceSeason, hasStation, payForCampaigns, updateTravel } from './travel';
import type { Emit, GameState, Weather } from './types';
import {
  advance, appealAt, cellPos, clamp, dayOf, defOf, earn, index, isBuilt, isDepot, log, makeTrip, minuteOf, mod, townBounds, pick, rand, randInt, rentOf, seasonAt, seasonOf, avenueName, clockText, rainbowNow, streetName, sunOf, islandOf } from './util';

// ---- weather
/** Fog takes some of the cloudy days in spring and autumn, so those are no wetter than before. */
function nextWeather(s: GameState) {
  const odds: Record<string, [Weather, number][]> = {
    spring: [['clear', 4], ['cloudy', 1.8], ['fog', 1.2], ['rain', 3]],
    summer: [['clear', 7], ['cloudy', 2], ['rain', 1], ['storm', 1]],
    autumn: [['clear', 3], ['cloudy', 2.4], ['fog', 1.6], ['rain', 3], ['storm', 1]],
    winter: [['clear', 3], ['cloudy', 4], ['snow', 2.5]],
    tropical: [['clear', 7], ['cloudy', 1.5], ['rain', 2.5], ['storm', 0.8]],
    northern: [['clear', 3.5], ['cloudy', 2.5], ['snow', 4]],
    desert: [['clear', 9], ['cloudy', 1.5], ['rain', 0.3]],
    volcanic: [['clear', 4], ['cloudy', 2], ['fog', 2.2], ['rain', 2], ['storm', 0.5]],
  };
  // Snow falls on a volcano like anywhere else. The rest of the year it mostly steams.
  const { climate } = islandOf(s), season = seasonAt(s), cold = season === 'winter', table = odds[climate === 'mild' || (climate === 'volcanic' && cold) || (climate === 'northern' && !cold) ? season : climate];
  let roll = rand(s) * table.reduce((n, [, w]) => n + w, 0);
  const was = s.weather;
  s.weather = table.find(([, w]) => (roll -= w) < 0)?.[0] ?? 'clear';
  s.weatherUntil = s.time + randInt(s, 180, s.weather === 'clear' ? 900 : 480);
  if ((was === 'rain' || was === 'storm') && s.weather !== 'rain' && s.weather !== 'storm') s.rainedUntil = s.time + 360;
  // The sun coming out soon after rain brings a rainbow. If it is dark by then, it waits for the morning.
  // Whether it is double comes from the seed and the time, so that it takes nothing from the luck everything else runs on.
  delete s.rainbow;
  if (s.weather === 'clear' && s.rainedUntil > s.time) {
    const m = minuteOf(s.time), sun = sunOf(s.time), from = m >= sun.rise && m < sun.set - 60 ? s.time : s.time - m + (m < sun.rise ? 0 : DAY) + sun.rise + RAINBOW_LUCK.dawn;
    s.rainbow = { from, until: from + RAINBOW_LUCK.lasts, ...(hash(`${s.seed}:rainbow:${from}`) < RAINBOW_LUCK.double && { double: true }) };
  }
}
/** Tells the town when one comes out. */
function noticeRainbow(s: GameState, emit: Emit) {
  const q = rainbowNow(s);
  if (!q || s.time !== q.from) return;
  log(s, q.double ? 'A double rainbow! All the way across the sky!' : "The rain has stopped, and there's a rainbow over town.", 'good');
  if (q.double) emit({ type: 'toast', text: 'Whoa, a double rainbow!', mood: 'good' });
}

// ---- rating
export function ratingParts(s: GameState) {
  const ix = index(s);
  const res = ix.people.filter((p) => p.kind === 'resident');
  const built = ix.structures.filter(isBuilt);
  const happy = res.length ? res.reduce((n, p) => n + p.happiness, 0) / res.length : 50;
  const variety = new Set(built.filter((x) => !isCamp(x)).map((x) => x.def)).size;
  const looks = built.length ? built.reduce((n, x) => n + appealAt(s, x.c, x.r), 0) / built.length : 0;
  const mess = built.length ? built.reduce((n, x) => n + Math.max(0, x.trash - 40), 0) / built.length : 0;
  return [
    { label: 'Happy residents', value: happy * 0.35, max: 35 },
    { label: 'Happy visitors', value: s.visitorSat * 0.35, max: 35 },
    { label: 'Variety', value: Math.min(20, variety * 1.4), max: 20 },
    { label: 'Looks', value: clamp(looks, -5, 10), max: 10 },
    { label: 'Litter', value: -clamp(mess * 0.3, 0, 10), max: 0 },
    ...(isBehind(s) ? [{ label: 'Overdue loan', value: -6, max: 0 }] : []),
  ];
}

// ---- milestones and levels
const residents = (s: GameState) => index(s).people.filter((p) => p.kind === 'resident').length;
/** Islands share these, so a goal is for all of them together. Only the rating is the town's own. */
export function metric(s: GameState, m: Metric): number {
  if (m === 'rating') return s.rating;
  return m === 'pop' ? residents(s) + (s.kin?.pop ?? 0) : s.stats[m] + (s.kin?.stats[m] ?? 0);
}
/** Later goals: each step is bigger than the last, so a large town doesn't rush through them. */
const far = (from: number, step: number, k: number) => { const n = from + step * k * (1 + k * 0.25), unit = from < 1000 ? 5 : 1000; return Math.round(n / unit) * unit; };
export function milestoneAt(i: number): Milestone {
  if (i < MILESTONES.length) return MILESTONES[i];
  const n = i - MILESTONES.length, k = Math.floor(n / 3) + 1;
  return [
    { metric: 'pop' as const, target: far(40, 15, k), text: `Reach ${far(40, 15, k)} residents`, cash: 1000 + k * 200 },
    { metric: 'sales' as const, target: far(15000, 20000, k), text: `Earn $${far(15000, 20000, k).toLocaleString('en-US')} in sales`, cash: 1000 + k * 200 },
    { metric: 'exports' as const, target: far(5000, 8000, k), text: `Export $${far(5000, 8000, k).toLocaleString('en-US')} of goods`, cash: 1000 + k * 200 },
  ][n % 3];
}
/** The first three unfinished goals, so one slow goal never blocks the rest. */
export function activeGoals(s: GameState): { i: number; goal: Milestone; now: number }[] {
  const out = [];
  for (let i = 0; out.length < 3; i++) if (!s.goalsDone.includes(i)) {
    const goal = milestoneAt(i);
    out.push({ i, goal, now: Math.min(goal.target, metric(s, goal.metric)) });
  }
  return out;
}
function checkGoals(s: GameState, emit: Emit) {
  const hit = activeGoals(s).find((q) => q.now >= q.goal.target);
  if (!hit) return;
  const m = hit.goal;
  s.goalsDone.push(hit.i);
  earn(s, m.cash);
  log(s, `Goal reached: ${m.text}. +$${m.cash} and ${XP.goal} XP.`, 'good');
  emit({ type: 'toast', text: `Goal reached: +$${m.cash}, +${XP.goal} XP`, mood: 'good' });
}
/** Every level brings a card and, while there are any left to earn, a blueprint, and the early ones bring basic structures too. */
function checkLevel(s: GameState, emit: Emit) {
  trackPeak(s);
  if (xpOf(s) < xpFor(s.level + 1)) return;
  const more = s.blueprints < plansLeft(s);
  s.level++; if (more) s.blueprints++;
  const news = (LEVEL_UNLOCKS[s.level] ?? []).filter((u) => !s.unlocked.includes(u));
  s.unlocked.push(...news);
  drawOffer(s, `Level ${s.level}`);
  log(s, `${s.town} reached level ${s.level}! Pick a card${more ? ' and a blueprint' : ''}.${news.length ? ` You can now build: ${news.map((u) => STRUCTURES[u].name).join(', ')}.` : ''}`, 'good');
  emit({ type: 'level', level: s.level });
}

function findCombos(s: GameState, emit: Emit) {
  for (const x of index(s).structures) {
    const id = comboOf(s, x);
    if (!id || s.combos.includes(id)) continue;
    s.combos.push(id);
    const c = COMBOS.find((q) => q.id === id)!;
    log(s, `Combo found: ${c.name}! ${STRUCTURES[c.a].name} and ${STRUCTURES[c.b].name} make great neighbours.`, 'good');
    emit({ type: 'toast', text: `Combo found: ${c.name}`, mood: 'good' });
  }
}

// ---- street life
function owned(s: GameState) {
  const cells = s.owned.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  const at = cellPos(pick(s, cells));
  return { x: at.c, y: at.r + 1 };
}
const COW_SPEED = WALK_SPEED * 0.4;
export function startEvent(s: GameState, kind: 'bus' | 'busker' | 'cow' | 'balloon') {
  if (kind === 'bus') {
    const id = s.nextId++, pos = { ...islandOf(s).gate };
    s.vehicles[id] = { id, kind: 'bus', home: 0, state: 'toDest', pos, trip: makeTrip(s, pos, owned(s), DRIVE_SPEED), job: null, target: null, good: null, cargo: 0, crew: [], timer: 0, load: randInt(s, 7, 13) };
    log(s, 'A tour bus is pulling into town.', 'good');
  } else if (kind === 'busker') {
    const pos = owned(s);
    s.scenes.push({ id: s.nextId++, kind, pos, trip: null, until: s.time + 240 });
    log(s, `A busker is setting up on the corner of ${streetName(s, pos.y)} and ${avenueName(s, pos.x)}.`, 'good');
  } else if (kind === 'cow') {
    const a = owned(s), b = owned(s);
    s.scenes.push({ id: s.nextId++, kind, pos: a, trip: makeTrip(s, a, b, COW_SPEED), until: s.time + 400 });
    log(s, `The Rainbow Cow is out for a wander near ${streetName(s, a.y)}. Trucks will wait.`, 'good');
  } else {
    const b = townBounds(s), y = b.r0 + rand(s) * (b.r1 - b.r0);
    const from = islandOf(s).c0 - 1, pts = [{ x: from, y }, { x: b.c1 + 1, y: clamp(y + rand(s) * 3 - 1.5, b.r0, b.r1) }];
    s.scenes.push({ id: s.nextId++, kind, pos: pts[0], trip: { pts, len: b.c1 + 1 - from + Math.abs(pts[1].y - y), d: 0, speed: 0.02 }, until: s.time + 2400 });
    log(s, 'A hot air balloon is drifting over town.', 'good');
  }
}
function updateScenes(s: GameState) {
  for (const q of s.scenes) {
    // The cow has nowhere to be, so she picks another corner until she has had enough.
    if (q.trip && advance(q)) { if (q.kind === 'cow') q.trip = makeTrip(s, q.pos, owned(s), COW_SPEED); else q.until = s.time; }
    if (q.kind === 'busker') for (const p of index(s).people) {
      if (p.trip && Math.abs(p.pos.x - q.pos.x) + Math.abs(p.pos.y - q.pos.y) < 0.5) {
        p.fun = Math.max(0, p.fun - 1.2); p.happiness = Math.min(100, p.happiness + 0.15);
        if (p.thoughts[0]?.text !== 'Lovely street music!') p.thoughts.unshift({ t: s.time, text: 'Lovely street music!', mood: 'good' });
      }
    }
  }
  if (s.scenes.some((q) => q.until <= s.time)) s.scenes = s.scenes.filter((q) => q.until > s.time);
}

// ---- foreign orders
export function offerOrder(s: GameState) {
  const all = index(s).structures.filter(isBuilt), makes = [...new Set(all.map(outputOf))].filter((g) => g !== null);
  if (!all.some(isDepot)) return;
  // Never two open orders for one good, and nothing asked for lately unless there is no other choice.
  const open = makes.filter((g) => !s.orders.some((o) => o.good === g)), fresh = open.filter((g) => !s.asked.includes(g));
  const from = fresh.length ? fresh : open;
  if (!from.length) return;
  // Goods the town has on its shelves are likelier, so most orders can be filled.
  const odds = from.map((g) => 1 + Math.min(3, all.reduce((n, x) => n + (isDepot(x) || outputOf(x) === g ? x.stock[g] ?? 0 : 0), 0) / 24));
  let roll = rand(s) * odds.reduce((a, b) => a + b, 0);
  const good = from.find((_, i) => (roll -= odds[i]) < 0) ?? from[0], rail = hasStation(s) && rand(s) < 0.5, qty = (rail ? randInt(s, 8, 20) : randInt(s, 2, 5)) * 12;
  const town = pick(s, FOREIGN_TOWNS.filter((t) => !s.orders.some((o) => o.town === t)));
  s.asked = [good, ...s.asked.filter((g) => g !== good)].slice(0, 3);
  s.orders.push({ id: s.nextId++, town, good, qty, got: 0, reward: Math.round((qty * GOODS[good].price * (rail ? 1.5 : 1.2)) / 10) * 10, expires: s.time + DAY * (rail ? 8 : 5), accepted: false, ...(rail ? { rail } : {}) });
  log(s, `${town} wants ${rail ? 'a trainload: ' : ''}${qty} ${GOODS[good].name}. See the Trade board.`, 'meh');
}

// ---- clockwork
function daily(s: GameState, emit: Emit) {
  // The bank, sponsors and prices are the same for every island, so they only happen in the first town.
  const ix = index(s), first = s.kin?.first ?? true;
  for (const x of ix.structures) {
    if (!isBuilt(x)) continue;
    if (x.ruined) continue; // nothing to run, and no rent for living in it
    earn(s, -Math.round(defOf(x).upkeep * x.level * mod(s, 'upkeep')), x);
    for (const p of ix.homes.get(x.id) ?? []) {
      const rent = Math.min(Math.floor(p.wallet), rentOf(x));
      if (rent > 0) { p.wallet -= rent; earn(s, rent, x); }
    }
  }
  payForCampaigns(s);
  closeTransitDay(s);
  if (first) paySponsors(s);
  s.history.push({ day: dayOf(s.time) - 1, in: Math.round(s.flow.in), out: Math.round(s.flow.out), pop: residents(s), cash: Math.round(s.cash) });
  if (s.history.length > HISTORY_DAYS) s.history.shift();
  const net = Math.round(s.flow.in - s.flow.out);
  if (!s.best || net > s.best.net) s.best = { day: dayOf(s.time) - 1, net };
  s.flow = { in: 0, out: 0 };
  menuNight(s, emit);
  for (const x of ix.structures) { x.last = x.today; x.today = { in: 0, out: 0, goods: 0, visits: 0 }; }
  for (const k of Object.keys(s.buzz)) if ((s.buzz[k].n *= 0.45) < 1) delete s.buzz[k];
  // Until the town knows about something, nobody asks what it costs.
  if (first) for (const g of ALL_GOODS) if ((!CROPS[g]?.climate || s.crops.includes(g)) && (!GOODS[g].after || s.unlocked.includes(GOODS[g].after))) s.market[g] = clamp(s.market[g] + (rand(s) - 0.5) * 0.24 + (1 - s.market[g]) * 0.25, MARKET_FLOOR, 1.5);

  if (first) bankNight(s, emit);
  helpGuide(s, emit);

  // Going broke is a setback, never the end. The bank comes first; the grant is the last resort.
  if (first) s.brokeDays = s.cash < 0 ? s.brokeDays + 1 : 0;
  if (first && s.brokeDays && s.cash + canBorrow(s) >= 500) {
    log(s, 'The town is out of money. The bank is willing to lend.', 'bad');
    emit({ type: 'toast', text: 'Out of money. The bank may lend you some', mood: 'bad' });
  } else if (first && s.brokeDays >= 2) {
    const grant = Math.round(700 - s.cash);
    s.cash += grant; s.brokeDays = 0;
    log(s, `The county stepped in with a $${grant} relief grant.`, 'good');
    emit({ type: 'toast', text: `County relief grant: +$${grant}`, mood: 'good' });
  }
  announceFair(s, emit);
  announceSeason(s);
  const day = dayOf(s.time), turn = (day - MIDSUMMER) % (DAYS_PER_MONTH * 12), sun = sunOf(s.time);
  if (turn === 0) log(s, `The longest day of the year. The sun sets at ${clockText(sun.set)}.`, 'good');
  if (Math.abs(turn) === DAYS_PER_MONTH * 6) log(s, `The shortest day of the year. It will be dark by ${clockText(sun.set)}.`, 'meh');
  if (day % (DAYS_PER_MONTH * 3) === DAYS_PER_MONTH + 1) {
    s.festivalUntil = s.time + DAY;
    const name = FESTIVALS[seasonOf(s.time)];
    log(s, `It's the ${name}! Expect a crowd.`, 'good');
    emit({ type: 'toast', text: `Today is the ${name}`, mood: 'good' });
  }
}

function hourly(s: GameState, emit: Emit) {
  const h = minuteOf(s.time) / 60;
  jobHunt(s);
  coverGaps(s);
  rehouse(s);
  if (h >= 8 && h <= 17) jobSeekers(s, emit);
  findCombos(s, emit);
  const target = clamp(ratingParts(s).reduce((n, p) => n + p.value, 0), 0, 100);
  s.rating += (target - s.rating) * 0.12;
  if (s.waitingStars.length) {
    const home = vacancy(s);
    if (home) {
      const id = s.waitingStars.shift()!, p = makePerson(s, 'resident', CARD[id].person);
      p.star = id; p.wallet = 200; p.happiness = 85;
      settle(s, p, home);
      s.perks.push(id);
      emit({ type: 'toast', text: `${p.name} has arrived!`, mood: 'good' });
    }
  }
  s.orders = s.orders.filter((o) => {
    if (o.expires > s.time) return true;
    if (o.accepted) log(s, `${o.town}'s order ran out of time. They still paid market price for ${o.got}.`, 'meh');
    return false;
  });
  pitchIdeas(s, emit);
  if (h === 10) sendCritic(s);
  if (h === 9 && s.orders.length < (hasStation(s) ? 3 : 2) && rand(s) < 0.4) offerOrder(s);
  if (h >= 9 && h <= 17 && rand(s) < 0.09 && !s.scenes.length) {
    const kinds = ['busker', 'cow', 'balloon', ...(s.rating > 45 ? ['bus', 'bus'] : [])] as const;
    startEvent(s, pick(s, kinds) as 'bus');
  }
}

export function updateTown(s: GameState, emit: Emit) {
  if (s.time >= s.weatherUntil) nextWeather(s);
  noticeRainbow(s, emit);
  updateScenes(s);
  updateTravel(s, emit);
  if (s.time % 10 === 0) { checkGoals(s, emit);
  checkLevel(s, emit); checkAchievements(s, emit); }
  if (s.time % 60 === 0) hourly(s, emit);
  if (s.time % DAY === 0) daily(s, emit);
}
