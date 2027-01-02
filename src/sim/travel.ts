import { CAMPAIGN_TOWN, DAY, DAYS_PER_MONTH, LEVEL_PRICE, LEVEL_SIZE, MAX_VISITORS, VISITORS_PER_DISTRICT, COMBO_BONUS } from './config';
import { CAMPAIGN, CAMPAIGNS, FAIRS, STRUCTURES, type CampaignDef, type LineKind, type StructureDef } from './data';
import { comboOf, makePerson } from './people';
import { landmarkDraw } from './utilities';
import type { Emit, GameState, Person, Point, Structure, Tag } from './types';
import { appealAt, dayOf, defOf, roadDist, doorOf, earn, index, isBuilt, isTop, isUsable, log, minuteOf, mod, offSeason, pick, rand, randInt, sample, seasonAt, seasonOf, tagsOf, think, islandOf, worksHere } from './util';

const staffed = (s: GameState, x: Structure) => (index(s).staff.get(x.id)?.length ?? 0) > 0;
const onDuty = (s: GameState, x: Structure) => (index(s).onDuty.get(x.id)?.length ?? 0) > 0;
const sizeOf = (x: Structure) => LEVEL_SIZE[x.level - 1];

// ---- the fairground: a different fair in the middle month of every season
export const fairOn = (t: number) => Math.floor(dayOf(t) / DAYS_PER_MONTH) % 3 === 1;
/** The fair that is on, or else the next one, and how many days until it opens. */
export function nextFair(t: number) {
  let days = 0;
  while (!fairOn(t + days * DAY)) days++;
  return { fair: FAIRS[seasonOf(t + days * DAY)], days };
}
/** Asked for every newcomer, so worked out once a tick, along with the lookups it is read from. */
interface Now { fair: boolean; ads: CampaignDef[]; inns: Structure[]; pull: number }
const known = new WeakMap<object, Now>();
function now(s: GameState): Now {
  const ix = index(s), hit = known.get(ix);
  if (hit) return hit;
  const on = new Set<string>(), inns: Structure[] = [];
  let fair = false, sights = 1;
  for (const x of ix.structures) {
    const d = defOf(x);
    if (d.landmark && !offSeason(s, x)) sights *= landmarkDraw(x);
    if (d.campaigns) { if (!campaignWait(s, x)) on.add(x.campaign!); } else if (d.rooms) { if (isUsable(x)) inns.push(x); } else if (d.fair && isUsable(x)) fair = fairOn(s.time);
  }
  const ads = CAMPAIGNS.filter((c) => on.has(c.id));
  const n = { fair, ads, inns, pull: ads.reduce((k, c) => k * c.draw, sights * (fair ? FAIRS[seasonOf(s.time)].draw : 1)) };
  known.set(ix, n);
  return n;
}
/** Whether a fair is on and the town has somewhere to hold it. */
export const fairHere = (s: GameState) => now(s).fair;
/** What a venue offers right now. A fairground changes with the season. */
export function venueOf(s: GameState, x: Structure): StructureDef['venue'] {
  const d = defOf(x);
  if (!d.fair) return d.venue;
  const { price, eat, fun } = nextFair(s.time).fair;
  return { ...d.venue!, price, eat, fun };
}

// ---- advertising
/** What a campaign costs a day. A bigger town pays more. */
export const campaignCost = (s: GameState, c: CampaignDef) => Math.round((c.cost * Math.max(1, (index(s).people.length - visitorsNow(s)) / CAMPAIGN_TOWN)) / 10) * 10;
/** Why an agency's campaign isn't running, or null if it is. */
export function campaignWait(s: GameState, x: Structure): string | null {
  if (!x.campaign) return 'No campaign chosen.';
  if (!staffed(s, x)) return 'It needs staff to run a campaign.';
  if (s.cash < 0) return 'The campaign is on hold while the treasury is empty.';
  return isUsable(x) ? null : 'Closed for now.';
}
/** Campaigns that are running. Two agencies with the same one don't add up. */
export const campaignsOn = (s: GameState) => now(s).ads;
/** How many times more people come because of advertising and fairs. */
export const pull = (s: GameState) => now(s).pull;
export function payForCampaigns(s: GameState) {
  for (const x of index(s).structures) if (defOf(x).campaigns && !campaignWait(s, x)) earn(s, -campaignCost(s, CAMPAIGN[x.campaign!]), x);
}

// ---- visitors
/** How many visitors the town has room for at once. */
export function visitorLimit(s: GameState) {
  return index(s).structures.reduce((n, x) => n + (isUsable(x) ? roomsOf(x) + Math.round((defOf(x).line?.room ?? 0) * sizeOf(x)) : 0), MAX_VISITORS + (s.districts.length - 1) * VISITORS_PER_DISTRICT);
}
export const visitorsNow = (s: GameState) => index(s).people.reduce((n, p) => n + +(p.kind === 'visitor'), 0);
/** Kinds of place a visitor may hope to find. */
export function wishable(s: GameState): Tag[] {
  // Blueprints are shared by every island, but nobody hopes for hot springs where there is no volcano.
  // In winter nobody comes hoping for somewhere that is closed until spring.
  const winter = seasonAt(s) === 'winter', ok = (d: StructureDef) => !d.fair && (!(d.outdoor || d.snowy) || winter !== !!d.outdoor || index(s).venues.some((x) => x.def === d.id && isUsable(x) && !offSeason(s, x)));
  return [...new Set(s.unlocked.map((d) => STRUCTURES[d]).filter((d) => d.venue && worksHere(s, d) && ok(d)).flatMap((d) => tagsOf(d.venue!)))];
}
/** Someone new in town, swayed by whatever advertising, fairs and hotels there are. Those with a cabin `aboard` a ship never want a room. */
export function newVisitor(s: GameState, wallet = 1, aboard = false): Person {
  const p = makePerson(s, 'visitor'), ads = campaignsOn(s);
  p.wallet = Math.round(p.wallet * ads.reduce((n, c) => n * (c.wallet ?? 1), wallet));
  for (const c of ads) if (c.wants && rand(s) < 0.5) {
    // Only what the town really has, or the advert would do more harm than good.
    const tags = [...new Set(index(s).venues.filter((x) => defOf(x).category === c.wants && !defOf(x).fair && isUsable(x) && !offSeason(s, x)).flatMap((x) => tagsOf(defOf(x).venue!)))];
    if (tags.length) { const t = pick(s, tags); p.wants = [t, ...p.wants.filter((q) => q !== t)]; }
  }
  if (fairHere(s) && rand(s) < 0.5) p.wants.unshift('fair');
  if (!aboard && now(s).inns.length && rand(s) < 0.5) {
    p.nights = randInt(s, 1, 2);
    p.wallet += Math.round(p.nights * randInt(s, 45, 95) * mod(s, 'wallet') * wallet);
  }
  s.stats.visitors++;
  return p;
}

// ---- hotels
export const roomsOf = (x: Structure) => Math.floor((defOf(x).rooms ?? 0) * sizeOf(x));
export const roomRate = (s: GameState, x: Structure) => Math.round((defOf(x).roomPrice ?? 0) * x.price * (1 + LEVEL_PRICE * (x.level - 1)) * mod(s, 'sale') * (comboOf(s, x) ? COMBO_BONUS : 1));
/** Rooms the staff on duty can look after, like seats in a shop. */
export const roomsOpen = (s: GameState, x: Structure) => Math.ceil(roomsOf(x) * Math.min(1, 0.5 + (index(s).onDuty.get(x.id)?.length ?? 0) / Math.max(1, defOf(x).jobs)));
export const bookedAt = (s: GameState, x: Structure) => index(s).booked.get(x.id) ?? 0;
/** Holds a room for a visitor, if there is one they can pay for. */
export function bookRoom(s: GameState, p: Person): Structure | null {
  let best: Structure | null = null, top = -Infinity;
  for (const x of now(s).inns) {
    if (!onDuty(s, x) || bookedAt(s, x) >= roomsOpen(s, x)) continue;
    const rate = roomRate(s, x);
    if (rate > p.wallet) continue;
    // Those who can afford better like better.
    const score = (p.wallet > rate * 2.5 ? rate * 0.12 : -rate * 0.05) - roadDist(s, p.pos, doorOf(x)) * 0.5 + appealAt(s, x.c, x.r) * 0.3 + rand(s) * 4;
    if (score > top) { top = score; best = x; }
  }
  if (!best) return null;
  p.room = best.id;
  index(s).booked.set(best.id, bookedAt(s, best) + 1);
  return best;
}
export function giveUpRoom(s: GameState, p: Person) {
  if (!p.room) return;
  const n = index(s).booked.get(p.room);
  if (n) index(s).booked.set(p.room, n - 1);
  p.room = undefined;
}
export function checkIn(s: GameState, p: Person, x: Structure, emit: Emit) {
  const rate = Math.min(p.wallet, roomRate(s, x)), dear = x.price > 1.1;
  p.wallet -= rate; s.stats.sales += rate;
  earn(s, rate, x);
  emit({ type: 'cash', at: doorOf(x), amount: rate });
  x.today.visits++; x.trash = Math.min(100, x.trash + 0.8 * mod(s, 'litter'));
  p.happiness = Math.max(0, Math.min(100, p.happiness + 3 + x.level * 2 - (dear ? 6 : 0)));
  if (dear && rand(s) < 0.4) think(s, p, `${x.name} is pricey.`, 'bad', `price-${x.id}`);
  const m = minuteOf(s.time);
  p.until = s.time - m + (m > 480 ? DAY : 0) + 480 + randInt(s, 0, 90);
}
/** A new day in town: fresh wishes, and perhaps another night. */
export function wakeGuest(s: GameState, p: Person) {
  const x = p.at ? s.structures[p.at] : undefined;
  giveUpRoom(s, p);
  p.nights = Math.max(0, (p.nights ?? 1) - 1);
  p.wants = sample(s, wishable(s), randInt(s, 2, 3));
  if (fairHere(s) && rand(s) < 0.5) p.wants.unshift('fair');
  if (!x) return;
  if (isTop(x) && x.def === 'motel') { p.hunger = 0; p.happiness = Math.min(100, p.happiness + 6); }
  if (isTop(x) && x.def === 'hotel' && !p.stayed) { p.nights++; p.wallet += Math.round(roomRate(s, x) * 1.8); }
  p.stayed = true;
  think(s, p, pick(s, [`Slept like a log at ${x.name}.`, `Breakfast at ${x.name}, then out again.`, 'Another day here! What next?']), 'good');
}

// ---- trains, planes and ships
/** When they come in, in minutes of the day. The top level adds the last one. */
export const timesOf = (x: Structure) => { const t = defOf(x).line!.times; return isTop(x) ? t : t.slice(0, -1); };
const STORM: Record<LineKind, string | null> = { train: null, plane: 'Flights are grounded by the storm.', ship: 'Too rough for the ship. It will wait out the storm at sea.' };
/** Why nothing is coming in, or null if it is running. */
export function lineWait(s: GameState, x: Structure): string | null {
  if (!isUsable(x)) return 'Closed for now.';
  if (!staffed(s, x)) return 'It needs staff before anything can stop here.';
  return s.weather === 'storm' ? STORM[defOf(x).line!.by] : null;
}
/** Visitors on each arrival. Short of staff, it can't handle as many. */
export const ridersOf = (s: GameState, x: Structure) => Math.round(defOf(x).line!.people * (0.4 + 0.6 * Math.min(1, (index(s).staff.get(x.id)?.length ?? 0) / defOf(x).jobs)) * sizeOf(x) * (0.5 + s.rating / 100) * mod(s, 'arrivals') * pull(s));
/** The next arrival today, or the first one tomorrow. */
export const nextLine = (s: GameState, x: Structure) => timesOf(x).find((t) => t > minuteOf(s.time)) ?? timesOf(x)[0];
export function updateTravel(s: GameState, emit: Emit) {
  const m = minuteOf(s.time);
  if (m % 30) return;
  for (const x of index(s).structures) {
    const line = defOf(x).line;
    if (!line || !timesOf(x).includes(m) || lineWait(s, x)) continue;
    const n = Math.min(ridersOf(s, x), visitorLimit(s) - visitorsNow(s));
    for (let i = 0; i < n; i++) {
      const p = newVisitor(s, line.wallet, line.by === 'ship');
      p.via = x.id; p.pos = doorOf(x); p.until = s.time + 1 + i;
    }
    if (n <= 0) continue;
    x.today.visits += n; s.rev++;
    emit({ type: 'pop', at: doorOf(x), text: `+${n}` });
  }
}
/** Where a depot's exports leave town: the gate, or a train station if that is nearer. Place 0 is the gate. */
export function exitFor(s: GameState, from: Point): number {
  let best = 0, near = roadDist(s, from, islandOf(s).gate);
  for (const x of index(s).structures) if (x.def === 'station' && !lineWait(s, x)) { const d = roadDist(s, from, doorOf(x)); if (d < near) { near = d; best = x.id; } }
  return best;
}
export const hasStation = (s: GameState) => index(s).structures.some((x) => x.def === 'station' && !lineWait(s, x));
export function announceFair(s: GameState, emit: Emit) {
  if (!fairHere(s) || fairOn(s.time - DAY)) return;
  const { name, text } = FAIRS[seasonOf(s.time)];
  log(s, `The ${name} has come to the fairground for a month. ${text}`, 'good');
  emit({ type: 'toast', text: `The ${name} is open`, mood: 'good' });
}
/** Says when open-air places close for the winter, and when they open again. */
export function announceSeason(s: GameState) {
  const winter = seasonAt(s) === 'winter';
  if (winter === (seasonAt(s, s.time - DAY) === 'winter')) return;
  for (const x of index(s).structures) if (defOf(x).snowy && isBuilt(x) && !isTop(x)) log(s, winter ? `The snow is here, and ${x.name} is open!` : `The snow has melted. ${x.name} is closed until next winter.`, winter ? 'good' : 'meh');
  const n = index(s).structures.filter((x) => defOf(x).outdoor && isBuilt(x) && !isTop(x)).length, many = n === 1 ? 'An outdoor place has' : `${n} outdoor places have`;
  if (n) log(s, winter ? `${many} closed for the winter.` : `${many} opened again for the spring.`, winter ? 'meh' : 'good');
}
/** Where visitors come from, for the noticeboard. Per day, if today stays as it is. */
export function visitorNews(s: GameState) {
  const by = (kind: LineKind) => index(s).structures.reduce((n, x) => n + (defOf(x).line?.by === kind && !lineWait(s, x) ? ridersOf(s, x) * timesOf(x).length : 0), 0);
  const { inns } = now(s);
  return { trains: by('train'), flights: by('plane'), ships: by('ship'), now: visitorsNow(s), limit: visitorLimit(s), rooms: inns.reduce((n, x) => n + roomsOf(x), 0), booked: inns.reduce((n, x) => n + bookedAt(s, x), 0), ads: campaignsOn(s), fair: fairHere(s) };
}
