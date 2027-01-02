export type Good =
  | 'strawberry' | 'corn' | 'pumpkin' | 'agave' | 'apple' | 'timber' | 'mushroom' | 'wool'
  | 'wheat' | 'potato' | 'carrot' | 'rice' | 'fish' | 'melon' | 'saffron' | 'grape' | 'coffee' | 'cocoa' | 'orange' | 'avocado' | 'banana' | 'peach' | 'almond' | 'maple' | 'olive'
  | 'lumber' | 'leather' | 'compost' | 'clothes' | 'wine' | 'tins'
  | 'pineapple' | 'coconut' | 'cranberry' | 'crab' | 'date' | 'salt'
  | 'stone' | 'gnome' | 'copper' | 'pots' | 'gem';
export type Tag =
  | 'produce' | 'meals' | 'sweets' | 'groceries' | 'fashion'
  | 'games' | 'movies' | 'sports' | 'gambling' | 'nature'
  | 'coffee' | 'nightlife' | 'music' | 'rides' | 'fair'
  | 'swim' | 'skate' | 'golf' | 'baked' | 'records' | 'karts' | 'animals' | 'juice' | 'salad' | 'cats' | 'pizza' | 'seafood' | 'ski' | 'rally';
export type Category = 'housing' | 'agriculture' | 'manufacturing' | 'food' | 'entertainment' | 'infrastructure';
export type Weather = 'clear' | 'cloudy' | 'fog' | 'rain' | 'storm' | 'snow';
/** What the weather is like all year. Mild has four seasons, and the tropics have one. A volcano has the same four, with a lot more mist. In a desert it is always summer, and hardly ever rains. */
export type Climate = 'mild' | 'tropical' | 'volcanic' | 'northern' | 'desert';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Shift = 'early' | 'late';
/** What was here before the town. */
export type LandformKind = 'lake' | 'mountain' | 'volcano' | 'dune';
/** `cells` are the blocks it still covers. */
export interface Landform { kind: LandformKind; name: string; cells: number[] }
export type Mood = 'good' | 'bad' | 'meh';
export type ModKey =
  | 'growth' | 'yield' | 'build' | 'walk' | 'truck' | 'arrivals' | 'wallet'
  | 'sale' | 'export' | 'happy' | 'land' | 'fire' | 'litter' | 'upkeep' | 'luck';
export type Stock = Partial<Record<Good, number>>;

export interface Point { x: number; y: number }
export interface Trip { pts: Point[]; len: number; d: number; speed: number }

/** goods is the value of goods sent out minus goods received: bookkeeping, not cash. */
export interface Ledger { in: number; out: number; goods: number; visits: number }
export type Paint =
  | 'white' | 'cream' | 'yellow' | 'orange' | 'brick' | 'red' | 'pink'
  | 'plum' | 'navy' | 'blue' | 'teal' | 'green' | 'sage' | 'wood' | 'slate';
export type PaintPart = 'wall' | 'trim';
export type Coat = Partial<Record<PaintPart, Paint>>;
export type FarmPhase = 'till' | 'plant' | 'grow' | 'harvest';
export interface Farm { crop: Good; phase: FarmPhase; progress: number; harvests: number; compost: boolean }

export interface Structure {
  id: number; def: string; c: number; r: number; name: string; level: number;
  buildLeft: number; buildTotal: number;
  /** Open positions, which the player can lower. */
  slots: number;
  price: number;
  stock: Stock;
  farm?: Farm;
  progress: number;
  trash: number;
  /** How far a fire has spread, in minutes of burning in dry weather; 0 means no fire. A crew at work brings it back down. */
  fire: number;
  /** Wrecked by fire, and closed until the player pays for repairs. */
  ruined?: boolean;
  repairLeft: number;
  /** Lumber still to arrive before building or upgrading can go ahead. */
  lumberDue: number;
  upgrading: boolean;
  /** Minutes of upgrading left, once the lumber is here, and how many there were. */
  workLeft?: number; workTotal?: number;
  /** A crew has started here, so it keeps its crew until it is finished. */
  begun?: boolean;
  /** Its place in the line for a crew. The lowest goes first. */
  turn?: number;
  /** Built without buying any lumber. */
  homemade?: boolean;
  /** Waits for the town's own lumber instead of buying it. */
  waits?: boolean;
  /** What an advertising agency is running. */
  campaign?: string;
  /** Colours the player chose, instead of the ones it came with. */
  paint?: Coat;
  /** What a camp is being turned into. */
  becomes?: string;
  today: Ledger; last: Ledger; total: number;
  /** At a cargo port: goods waiting to be shipped out. What has come in is in `stock`. */
  crates?: Stock;
  /** What a mine is digging for. */
  dig?: Good;
  ship?: Voyage;
}
/** A cargo port's ship. port: at home. out: on its way there. there: at the other island. back: on its way home. */
export interface Voyage {
  leg: 'port' | 'out' | 'there' | 'back'; since: number; /** When it gets where it is going. */ due: number;
  /** Which town it is going to, counting the first as 0. */
  to: number; cargo: Stock;
}

export type Doing = 'idle' | 'work' | 'drive' | 'sleep' | 'visit' | 'home' | 'stroll' | 'leave' | /** Trying out an idea in somebody's kitchen. */ 'tinker';
export interface Thought { t: number; text: string; mood: Mood }
export interface Person {
  /** A critic, and the place they have come to judge. */
  critic?: number;
  /** Nights a visitor still hopes to stay, the hotel holding a room for them, and whether they have stayed one already. */
  nights?: number; room?: number; stayed?: boolean;
  /** The station or airport they came through, and will leave by. */
  via?: number;
  /** The kind of place that last lifted their mood, and when that wears off. */
  lift?: { def: string; until: number };
  /** Taking the bus or subway: walking to the stop while there is a trip, then waiting since then, then in a car. */
  ride?: { legs: Leg[]; since: number; car?: number; /** Already found one full. */ missed?: boolean };
  /** What they are having on this visit: an invention, or whatever good was on the shelf. */
  having?: { good?: Good; made?: number };
  /** The dye of the last invention they bought to wear. */
  wears?: Good;
  id: number; name: string; kind: 'visitor' | 'resident'; star?: string;
  wallet: number; likes: Tag[]; dislikes: Tag[]; jobLike: Category; jobDislike: Category;
  home: number | null; job: number | null; shift: Shift;
  /** The player chose this job, so the town won't move them. */
  pinned?: boolean;
  hunger: number; fun: number; happiness: number;
  pos: Point;
  /** The structure they are inside, or null when out on the street. */
  at: number | null;
  doing: Doing; target: number | null; trip: Trip | null; until: number;
  workFrom: number | null;
  wants: Tag[]; friends: number[]; thoughts: Thought[]; arrived: number;
}

/** ship: to the port, for another island. */
export type JobKind = 'deliver' | 'pickup' | 'export' | 'ship';
/** Moving goods from one place to another. Place 0 is the town gate. */
export interface Job { id: number; kind: JobKind; from: number; to: number; good: Good; qty: number; vehicle: number | null; loaded: boolean; /** The player asked for this sale, so it doesn't wait its turn. */ now?: boolean }

export type VehicleKind = 'truck' | 'fire' | 'garbage' | 'bus' | 'supplier';
export type VehicleState = 'idle' | 'toSource' | 'loading' | 'toDest' | 'unloading' | 'toHome';
export interface Vehicle {
  id: number; kind: VehicleKind; home: number; state: VehicleState; pos: Point; trip: Trip | null;
  job: number | null; target: number | null; good: Good | null; cargo: number; crew: number[]; timer: number; load: number;
  /** Share of full speed right now, 0 to 1. Eases down behind the cow. */
  pace?: number;
  /** What the town paid for a supplier's load, for refunds. */
  value?: number;
}

export type TransitKind = 'bus' | 'subway';
/** Stands on a street corner. `today` and `last` count the people who got on. */
export interface Stop { id: number; kind: TransitKind; x: number; y: number; today: number; last: number }
/** rides: people who got on. in: their fares. out: what it cost to run, which is paid at midnight. left: people who gave up waiting or found no room. */
export interface LineDay { rides: number; in: number; out: number; left: number }
export interface Line { id: number; kind: TransitKind; colour: number; name: string; /** In the order they are called at. Every vehicle goes to the end and back, unless it is a loop. */ stops: number[]; /** Joins the last stop to the first. Everything then goes round one way: 1 in the order of `stops`, -1 against it. */ loop?: 1 | -1; /** Buses or trains. */ cars: number; today: LineDay; last: LineDay }
/** A bus or train. `to` is the stop it is heading for, or standing at. */
export interface Car { id: number; line: number; to: number; dir: 1 | -1; pos: Point; trip: Trip | null; until: number; pace?: number }
export interface Transit {
  /** What the town has the blueprints for. */
  open: TransitKind[];
  /** Goes up whenever a line changes. */
  rev: number;
  stops: Record<number, Stop>; lines: Line[]; cars: Car[]; fares: Record<TransitKind, number>;
  /** People who would have ridden at the usual fare, today and yesterday. */
  dear: Record<TransitKind, number>; dearLast: Record<TransitKind, number>;
}
/** One ride, from getting on to getting off. */
export interface Leg { line: number; from: number; to: number }

export type SceneKind = 'busker' | 'cow' | 'balloon';
export interface Scene { id: number; kind: SceneKind; pos: Point; trip: Trip | null; until: number }

export interface Order { id: number; town: string; good: Good; qty: number; got: number; reward: number; expires: number; accepted: boolean; /** A bigger order, which only comes to towns with a train station. */ rail?: boolean }
/** Everything borrowed is one debt. */
export interface Bank {
  /** Whole dollars, with the interest so far. */
  owed: number;
  /** When it should be paid off by. */
  due: number;
  /** The most that has been owed overnight since the town was last clear. 0 until the first midnight. */
  peak: number;
  /** The credit score, 0 to 100. */
  credit: number;
}
/** Something a creative resident enjoyed, which may come back to them later. */
export interface Loved { t: number; /** The kind of place, which one it was, and its name. */ def: string; x: number; at: string; good?: Good; /** What they pictured it as. */ form?: string; /** An invention, rather than a plain good. */ made?: number }
/** Something a resident came up with: ingredients, and what they were turned into. */
export interface Invention {
  id: number; name: string; form: string; goods: Good[];
  /** Who thought of it. The name is kept for when they have left. */
  by: number; byName: string; /** What put it in their head. */ why: string; born: number;
  /** The invention it was based on. */
  from?: number;
  /** How good it is in this town: 0 is a random mixture, 1 is good and 2 is superb. */
  quality: number;
  /** Where it is sold, by structure. `share` is how many of the guests there order it. */
  menus: Record<number, { since: number; sold: number; share: number }>;
  /** Residents who love it, and how many times each has had it. */
  fans: Record<number, number>; best: number; orders: number;
  /** Every place that has ever sold it, so that none takes it up twice. */
  been?: number[];
  /** When it came off the last menu, or became one of the town's classics. */
  gone?: number; classic?: number;
  /** Nobody at the tasting liked it. */
  flop?: boolean;
}
/** An idea somebody is working on. `goes` is how many more evenings in the kitchen it needs. */
export interface Project { by: number; at: number; form: string; goods: Good[]; why: string; from?: number; goes: number; since: number }
/** An idea for a new kind of place, waiting for the player's answer. */
export interface Pitch { by: number; byName: string; def: string; why: string; until: number }
export interface Ideas {
  made: Invention[]; /** Every mixture anyone has tried, so that nobody tries it again. */ tried: string[];
  /** What each creative resident has enjoyed lately, newest last. */
  loved: Record<number, Loved[]>;
  /** How often each of them goes to each kind of place, and everyone together under 0. Older visits fade. */
  haunts: Record<number, Record<string, number>>;
  project?: Project; /** Nobody starts on anything new before then. */ rest: number;
  pitch?: Pitch; nextPitch: number; /** Two-in-one places that were pitched, and what the player said. */ pitched: { def: string; by: string; t: number; yes: boolean }[];
}
export interface Offer { id: number; reason: string; cards: string[]; /** Unwrapped, so the player has seen what is inside. */ open?: boolean; /** What its money cards are based on, set when it was dealt. */ cash?: number }
export interface LogEntry { t: number; text: string; mood: Mood; /** Shown on its own when it happened, so it only goes on the noticeboard. */ quiet?: boolean }
export interface Day { day: number; in: number; out: number; pop: number; cash: number }

export interface GameState {
  version: number; seed: number; rng: number; nextId: number; rev: number;
  town: string; time: number; cash: number;
  weather: Weather; weatherUntil: number; rainedUntil: number;
  /** The last rainbow, or the next one if the rain stopped at night. It only shows while the sun is out: see `rainbowNow`. */
  rainbow?: { from: number; until: number; double?: boolean };
  /** Which of `ISLANDS` the town is on. Missing for the first one, because towns are older than islands. */
  island?: string;
  /** Kept by the first town only, once there is a second. */
  world?: World;
  /** What a town needs to know about the others. Worked out again all the time, so it isn't saved. */
  kin?: Kin;
  /** How much of each good the town would like other islands to keep it supplied with. */
  shipIn?: Stock;
  /** Districts the town has the rights to, by id. */
  districts: string[];
  /** Blocks that have been developed, so they can be built on and have roads around them. */
  owned: boolean[];
  /** Lakes and mountains. Their blocks can't be built on until somebody pays to clear them. */
  wild: Landform[];
  structures: Record<number, Structure>; people: Record<number, Person>;
  vehicles: Record<number, Vehicle>; jobs: Job[]; scenes: Scene[];
  unlocked: string[]; crops: Good[]; perks: string[]; taken: string[]; waitingStars: string[];
  /** Blueprints the town may still choose. One comes with each level. */
  blueprints: number;
  /** Packs dealt since the last one with a person in it, and since the last one with anything but money. */
  dry?: { person: number; perk: number };
  /** Money cards that pay a little each midnight. */
  sponsors?: { daily: number; days: number }[];
  offers: Offer[]; goalsDone: number[]; level: number; peakPop: number;
  /** XP given to towns that passed level 25 before later levels took more, so that they keep their level and carry on from it. */
  headStart?: number;
  /** Real cash in and out of the town today. */
  flow: { in: number; out: number };
  orders: Order[]; market: Record<Good, number>; keep: Record<Good, number>;
  /** Goods that only leave town for an order, or when the player sells them. */
  hold?: Good[];
  combos: string[];
  buzz: Record<string, { text: string; n: number; mood: Mood }>;
  log: LogEntry[]; history: Day[];
  rating: number; visitorSat: number; /** Names for the roads: every street from north to south, then every avenue from west to east. */ streets: string[]; festivalUntil: number; /** A rave review brings extra visitors until then. */ reviewUntil?: number; brokeDays: number; /** Present while a new player is being shown around. */ guide?: { met: boolean; /** Steps the county has already paid towards. */ helped: string[]; /** Parts of the screen that have turned up, and 'steps' once those are done. */ seen?: string[]; /** Tips the player has had. */ told?: string[] }; /** Fast buildings left. */ quick?: number; bank: Bank;
  stats: { visitors: number; sales: number; exports: number; deliveries: number; built: number; harvests: number; upgrades: number; /** Cash in and out over the town's life. Loans and grants are not income. */ earned: number; spent: number; /** Items sent abroad. */ goods: number };
  /** The days those last figures are counted from. Later than 0 in towns that began before they existed. */
  counted: { cash: number; goods: number };
  best: { day: number; net: number } | null;
  /** New sites wait for the town's own lumber instead of buying what is missing. */
  waitLumber?: boolean;
  /** Goods other towns asked for lately, newest first. */
  asked: Good[];
  /** Buses and the subway, once there are any. */
  transit?: Transit;
  /** What residents have come up with by themselves. Missing until somebody creative has enjoyed something. */
  ideas?: Ideas;
  /** Achievements the town has, and when it got each. Missing in towns from before there were any, until they are first looked at. */
  achieved?: Record<string, number>;
  /** Things achievements ask about that leave no other trace, such as 'crop:corn' once some has been brought in. */
  deeds?: string[];
  /** When the player last changed anything in town. */
  touched?: number;
}

/** The other islands' towns, in the order they were bought, and which town the player is looking at. 0 is the first. */
export interface World { at: number; isles: GameState[] }
export interface Kin {
  /** The first town. Whatever happens once a night for the whole world happens there. */
  first: boolean;
  /** Every town's name, in order. */
  names: string[];
  /** What the others add up to. */
  xp: number; pop: number; stats: { built: number; visitors: number; sales: number; exports: number; deliveries: number; harvests: number };
  /** Notable people who live on another island. */
  stars: string[];
  /** Which of the towns this one is, in the order of `names`. */
  me: number;
  /** Other towns' ships that are on their way here, at the port, or just leaving. */
  calls: { from: number; ship: Voyage }[];
  /** What the others want from this town right now. */
  asks: Stock;
}

/** fresh: founders arrive with tents and the player builds everything. settled: a home and a farm are already there. */
export type Opening = 'fresh' | 'settled';

export type SimEvent =
  | { type: 'cash'; at: Point; amount: number }
  | { type: 'pop'; at: Point; text: string }
  | { type: 'level'; level: number }
  | { type: 'achievement'; ids: string[] }
  | { type: 'toast'; text: string; mood: Mood; /** The island it happened on, if the player is looking at another. */ from?: string };

export type Command =
  | { type: 'build'; def: string; c: number; r: number }
  | { type: 'buyLand'; c: number; r: number }
  /** Drains or flattens one block of a lake or mountain. */
  | { type: 'clearLand'; c: number; r: number }
  | { type: 'buyDistrict'; id: string }
  | { type: 'demolish'; id: number }
  | { type: 'repair'; id: number }
  | { type: 'upgrade'; id: number; /** What to turn a camp into. */ to?: string }
  | { type: 'setWaitLumber'; wait: boolean }
  | { type: 'importLumber'; id: number }
  | { type: 'buildFirst'; id: number }
  | { type: 'setPrice'; id: number; price: number }
  | { type: 'setSlots'; id: number; slots: number }
  | { type: 'setCrop'; id: number; crop: Good }
  | { type: 'setDig'; id: number; good: Good }
  | { type: 'setCampaign'; id: number; campaign: string | null }
  | { type: 'rename'; id: number; name: string }
  | { type: 'paint'; id: number; part: PaintPart; /** Null goes back to what it came with. */ colour: Paint | null }
  | { type: 'paintAll'; id: number; /** Gives every other structure of this type the same colours. */ }
  | { type: 'renameTown'; name: string }
  | { type: 'meet'; person: number }
  /** The player has read a tip. */
  | { type: 'heardGuide'; id: string }
  | { type: 'endGuide' }
  | { type: 'assignJob'; person: number; job: number | null }
  | { type: 'evict'; person: number }
  | { type: 'invite'; person: number }
  | { type: 'unwrap'; offer: number }
  | { type: 'pickCard'; offer: number; card: string }
  | { type: 'choosePlan'; plan: string }
  | { type: 'setKeep'; good: Good; keep: number }
  | { type: 'autoSell'; good: Good; on: boolean }
  | { type: 'sellGoods'; good: Good; qty: number }
  | { type: 'stopSale'; good: Good }
  | { type: 'buyLumber'; qty: number }
  | { type: 'borrow'; amount: number }
  | { type: 'repay'; /** Anything over what is owed is ignored. */ amount: number }
  | { type: 'openLine'; kind: TransitKind }
  | { type: 'buildStop'; kind: TransitKind; /** Null starts a new line. */ line: number | null; x: number; y: number }
  | { type: 'joinLine'; stop: number; line: number }
  | { type: 'leaveLine'; stop: number; line: number }
  | { type: 'demolishStop'; id: number }
  | { type: 'closeLine'; id: number }
  | { type: 'renameLine'; id: number; name: string }
  | { type: 'setCars'; id: number; cars: number }
  | { type: 'setLoop'; id: number; /** Which way round, or 0 to go there and back. */ loop: 1 | -1 | 0 }
  | { type: 'setFare'; kind: TransitKind; fare: number }
  | { type: 'renameInvention'; id: number; name: string }
  | { type: 'answerPitch'; yes: boolean }
  | { type: 'buyIsland'; island: string; name: string }
  /** Look at another town. 0 is the first. */
  | { type: 'goTo'; town: number }
  | { type: 'setShipIn'; good: Good; /** 0 for none. */ qty: number }
  | { type: 'acceptOrder'; id: number }
  | { type: 'declineOrder'; id: number };
export type Result = { ok: true; id?: number } | { ok: false; error: string };
export type Emit = (e: SimEvent) => void;
