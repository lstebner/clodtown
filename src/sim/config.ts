import type { Category, LandformKind, Shift, TransitKind } from './types';
/** Global tuning. 1 tick = 1 game minute. */
export const SAVE_VERSION = 19;
export const DAY = 1440;
export const TICKS_PER_SECOND = 10;
/** What the three speed buttons multiply that by. The first is the normal speed. */
export const SPEEDS = [0.6, 1, 8];
/** Cards to choose from at each level. */
export const HAND = 2;
/** How often one of them is a person, and how many packs there can be without one before the next is sure to have one. */
export const PERSON_CHANCE = 0.2;
export const PERSON_WAIT = 3;
/** How often a pack holds nothing but money, how many of those can come in a row, and what they are worth per town level. */
export const MONEY_CHANCE = 0.45;
export const MONEY_RUN = 2;
export const CARD_CASH = 150;
export const DAYS_PER_MONTH = 4;
/** Size of one district. The town starts with one. */
export const COLS = 10;
export const ROWS = 6;
/**
 * The frame that blocks are numbered in, which every island has to fit inside. How big an island really is, where its districts are and where people
 * arrive is in `ISLANDS`. Old Town is columns 0-9, rows 0-5.
 */
export const WORLD = { c0: 0, r0: -ROWS, cols: COLS * 2, rows: ROWS * 3 };
/** What the rights to the first, second, third... extra district cost. Its blocks are then developed one at a time. */
export const DISTRICT_PRICES = [10000, 18000, 30000, 45000, 60000];
/** What developing the first block costs, and how much more each one after it costs, wherever in the town it is. */
export const DEVELOP = { first: 200, step: 35 };
/** Natural lakes and mountains. clear: what getting rid of one block costs, before it can be developed. Nobody can afford to flatten a volcano. looks: what one adds to the looks of every block beside it. */
export const LANDFORMS: Record<LandformKind, { clear: number; looks: number }> = { lake: { clear: 12000, looks: 4 }, mountain: { clear: 20000, looks: 3 }, volcano: { clear: Infinity, looks: 4 }, dune: { clear: 7000, looks: 3 } };
/** The fewest and most blocks one covers, in Old Town and in the other districts. */
export const LANDFORM_SIZE = { home: [2, 3], away: [2, 5] } as const;
/**
 * Ships between islands. crossing: minutes at sea each way. half: it sails at once when this share of it is full. wait: how long it waits for more otherwise.
 * crates: shiploads a port will stack up. patience: how long it lies off a port that can't take it before it turns back.
 */
export const SHIP = { crossing: 360, half: 0.5, wait: 240, crates: 1.5, patience: DAY };
export const START_CASH = 5500;
/** In a new town the first few buildings go up in at most this many minutes. */
export const QUICK_BUILDS = 4;
export const QUICK_BUILD_TIME = 90;
/** How long a rainbow stays, how long after sunrise one shows if the rain stopped overnight, and how many of them are double. */
export const RAINBOW_LUCK = { lasts: 200, dawn: 20, double: 1 / 8 };
export const WALK_SPEED = 0.05;
export const DRIVE_SPEED = 0.15;
/** What a shift pays, by kind of work. A structure can set its own `wage` instead. */
export const WAGES: Record<Category, number> = { housing: 0, agriculture: 30, manufacturing: 38, food: 32, entertainment: 36, infrastructure: 38 };
/** Notable people cost more. */
export const STAR_PAY = 1.3;
/** Days of history kept for charts: ten years. */
export const HISTORY_DAYS = 480;
export const RENT_BASE = 1;
/** Where a structure gains its specialty. Most stop here; a structure can set its own `levels`. */
export const MAX_LEVEL = 3;
/** Size at each level, as a multiple of level 1. The last two are only for big housing. */
export const LEVEL_SIZE = [1, 1.5, 2, 3, 4];
/** Price of levels 2 to 5, as a share of building new. */
export const UPGRADE_COST = [0.6, 1, 1.4, 1.8];
/** Stretches every listed building time. Apartments then take about two real minutes at 1x. */
export const BUILD_SCALE = 2.2;
/** Time for levels 2 to 5, as a share of building new. */
export const UPGRADE_TIME = [0.5, 0.7, 0.85, 1];
/** Building sites the town can work on at once. Each Construction Co adds this many more, plus one per level. */
export const CREWS = 2;
export const CREWS_PER_COMPANY = 1;
/** Extra charged per level, for tickets and meals, and for rent. */
export const LEVEL_PRICE = 0.15;
export const LEVEL_RENT = 0.2;
/** How many blocks further people will go for each level. */
export const LEVEL_PULL = 6;
/** How much each home level lifts the blocks around it. */
export const LEVEL_AURA = 2;
/** Selling this many dollars of one good abroad would halve its price. It recovers over a few days. */
export const MARKET_DEPTH = 9000;
export const MARKET_FLOOR = 0.4;
/** Goods sold automatically wait while their price is below this share of normal, unless the warehouse is this full. */
export const FAIR_PRICE = 0.8;
export const FILLING_UP = 0.7;
/** Above this share of normal, a price is called high. */
export const HIGH_PRICE = 1.08;
export const CRITIC_CHANCE = 0.12;
export const MAX_VISITORS = 140;
export const VISITORS_PER_DISTRICT = 50;
/** Residents a town can have before advertising starts to cost more. */
export const CAMPAIGN_TOWN = 60;
/** People cycle when a trip is longer than this many blocks. */
export const BIKE_FROM = 7;
export const BIKE_SPEED = 2.4;
/** Average sunrise and sunset, in minutes, and how far midsummer and midwinter move them. */
export const SUN = { rise: 360, set: 1200, riseShift: 75, setShift: 90 };
/** The longest day of the year. The shortest is half a year later. */
export const MIDSUMMER = 14;
/** Turning a camp into apartments, as a share of building them new. The campers pitch in. */
export const CAMP_PRICE = 0.75;
/** Chance that a job seeker comes even though there is no bed free. */
export const CAMP_CHANCE = 0.25;
/** Share of the building price given back on demolition, and how much that goes up with each level after the first. */
export const REFUND = 0.3;
export const REFUND_STEP = 0.1;
/** The same for a place wrecked by fire, whatever its level. */
export const RUIN_REFUND = 0.1;
/** What mending a wrecked place costs, as a share of its building price, and how much that goes up with each level after the first. */
export const REPAIR = 0.15;
export const REPAIR_STEP = 0.05;
/** Minutes a fire burns before it wrecks a place. Rain slows it to half speed. */
export const BURN_TIME = 240;
/** Minutes a crew needs to put out a fire it reaches at once, and one it only just reaches in time. */
export const HOSE_TIME = [30, 90];
export const COMBO_BONUS = 1.2;
/** How much happier clean water makes a resident, when there is enough for everyone. */
export const CLEAN_WATER = 5;
/** How long a visit to somewhere with a `lift`, such as the pool, keeps a resident happier. */
export const LIFT_DAYS = 2;
/** How keen residents are to go back once that wears off. For scale, a place they like scores 5, and each block away costs 0.5. */
export const LIFT_PULL = 7;
export const SHIFTS: Record<Shift, { start: number; end: number; sleep: number; wake: number }> = {
  early: { start: 8 * 60, end: 16 * 60, sleep: 22 * 60, wake: 6 * 60 },
  late: { start: 14 * 60, end: 22 * 60, sleep: 0, wake: 8 * 60 },
};
export const GROW_EVERY = 10;
/** Growth per successful roll is rate * GROW_AMOUNT percent. */
export const GROW_AMOUNT = 4;
export const TILL_TIME = 60;
export const MAX_PLANTING_TIME = 240;
export const HARVEST_TIME = 100;
export const TRUCK_CAP = 24;
export const LOAD_TIME = 14;
/** This share of every listed price is paid in lumber, valued at LUMBER_PRICE each. */
export const LUMBER_SHARE = 0.3;
/** What bought lumber costs before the market moves it. Well above the export price. */
export const LUMBER_PRICE = 30;
export const LUMBER_KEEP = 60;
/** XP for everything that brings any; dollars is how much in sales or exports earns 1 XP. */
export const XP = { resident: 20, building: 15, upgrade: 15, goal: 40, district: 150, dollars: 50 };
/** Level 2 takes LEVEL_BASE XP, and each level after that takes LEVEL_STEP more. */
export const LEVEL_BASE = 120;
export const LEVEL_STEP = 30;
/** Past this level, each one takes LEVEL_STEEP more on top. A big town's sales would otherwise earn a level or two a day. */
export const LEVEL_TOWN = 25;
export const LEVEL_STEEP = 200;
/**
 * credit: the rating a town starts with, out of 100. dear and cheap: interest at a rating of 0 and of 100. It is charged daily, and a year is
 * only 48 days, so even the cheap end is far more than a real loan costs.
 * least: what the bank lends at a rating of 0. most: how much a rating of 100 adds to that. each: what every resident adds.
 * gain: the most the rating can rise when a loan is paid off early. slip: how much it falls each day a loan is late.
 */
export const BANK = { credit: 20, dear: 0.03, cheap: 0.01, least: 1000, most: 25000, each: 100, gain: 10, slip: 3 };
/** How long the town has to pay back what it borrows: one season. */
export const LOAN_DAYS = DAYS_PER_MONTH * 3;
export const DEFAULT_KEEP = 24;

export interface TransitDef {
  /** Prices of a stop, a block of tunnel, and each bus or train after the first, and what one costs to run for a day. */
  stop: number; tunnel: number; car: number; run: number;
  /** Blocks a minute, and minutes spent at each stop. */
  speed: number; dwell: number;
  seats: number;
  /** Fewest blocks between two stops, and how far people will walk to one. */
  gap: number; reach: number;
  /** What people think is a normal fare. */
  fare: number;
  /** Most lines, and most vehicles on one line. */
  lines: number; most: number;
}
export const TRANSIT: Record<TransitKind, TransitDef> = {
  bus: { stop: 400, tunnel: 0, car: 2500, run: 70, speed: 0.26, dwell: 2, seats: 24, gap: 2, reach: 3, fare: 3, lines: 6, most: 8 },
  subway: { stop: 9000, tunnel: 1200, car: 12000, run: 260, speed: 0.6, dwell: 2, seats: 90, gap: 3, reach: 4, fare: 3, lines: 4, most: 8 },
};
/** How people weigh up a ride. Effort is counted in minutes of walking. */
export const RIDE = {
  /** Running hours, and the last minute of the day anyone sets out for a stop. */
  from: 5 * 60, last: 23 * 60,
  /** Nobody takes a bus for fewer blocks than this. */
  least: 3,
  /** How tiring a minute of each is, next to a minute of walking. Boarding is added once for each ride. */
  waiting: 0.6, riding: 0.4, cycling: 1.5, boarding: 12,
  /** How much harder walking is in rain and snow. */
  wet: 1.4,
  /** Dollars a minute of effort is worth, how much more freely visitors spend, and the largest share of a wallet that goes on a fare. */
  value: 0.09, holiday: 1.3, share: 0.15,
  /** Minutes people wait before giving up, and the highest fare. */
  patience: 100, most: 12,
};

// ---- inventions
/** The most of an ingredient that a shop orders at once, if it isn't what the shop usually sells. */
export const SMALL_LOAD = 8;
export const IDEAS = {
  /** Share of residents who can't leave things alone. */
  creative: 0.1,
  /** How many enjoyed things they remember, and for how many minutes. */
  memory: 12, fades: 6 * DAY,
  /** Chance that something they enjoy sets off an idea, and how many they turn over before settling on one. */
  spark: 0.3, tries: 20,
  /** Chance of going ahead with something silly, and how good the best idea has to look otherwise. */
  brave: 0.03, worth: 0.35,
  /** Evenings of tinkering, when to give up on it, and the quiet spell afterwards. */
  goes: 2, giveUp: 5 * DAY, rest: 1.2 * DAY,
  /** People at a tasting, and how much they have to like it on average. */
  tasters: 5, pass: 0.25,
  /** Above `love` someone becomes a fan. Tastes differ by this much either way. */
  love: 0.8, range: 1.2,
  /** Inventions a place has room for, what they cost compared with the usual, and how long a new one is given to catch on. */
  perShop: 3, price: 1.15, trial: 5,
  /** It is dropped below `dull`, and may spread above `hit`. */
  dull: 0.05, hit: 0.15, spread: 0.15,
  /** Days on sale before it can be a classic, and the share of residents who have to love it. Each classic brings in more visitors, up to a limit. */
  classicDays: 36, classicFans: 0.12, classicPull: 0.03, classicMost: 0.15,
  /** At most this many take after the same one, and this many share an ancestor. */
  kids: 2, family: 4,
  /** At most this many on sale with exactly the same things in them, and how long an inventor leaves between ideas. */
  same: 2, breather: 4 * DAY,
  /** How many inventions nobody sells any more to remember. */
  past: 30,
} as const;
/** Pitches for two-in-one places: the first day anyone makes one, the days between them, how many more that becomes with each yes, and how long the player has to answer. */
export const PITCH = { first: 24, gap: 9, more: 4, wait: 6, most: 12 } as const;
/** How much likelier people are to pick a place that no other town has. */
export const NOVELTY = 2;
