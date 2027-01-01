export type Good =
  | 'strawberry' | 'corn' | 'pumpkin' | 'agave' | 'apple' | 'timber' | 'mushroom' | 'wool'
  | 'wheat' | 'potato' | 'carrot' | 'rice' | 'fish' | 'melon' | 'saffron' | 'grape' | 'coffee' | 'cocoa'
  | 'lumber' | 'leather' | 'compost' | 'clothes' | 'wine';
export type Tag =
  | 'produce' | 'meals' | 'sweets' | 'groceries' | 'fashion'
  | 'games' | 'movies' | 'sports' | 'gambling' | 'nature'
  | 'coffee' | 'nightlife' | 'music' | 'rides' | 'fair'
  | 'swim' | 'skate' | 'golf' | 'baked' | 'records' | 'karts' | 'animals';
export type Category = 'housing' | 'agriculture' | 'manufacturing' | 'food' | 'entertainment' | 'infrastructure';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Shift = 'early' | 'late';
export type Mood = 'good' | 'bad' | 'meh';
export type ModKey =
  | 'growth' | 'yield' | 'build' | 'walk' | 'truck' | 'arrivals' | 'wallet'
  | 'sale' | 'export' | 'happy' | 'land';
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
  /** Minutes this has been burning; 0 means no fire. */
  fire: number;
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
  /** Waits for the town's own lumber instead of buying it. */
  waits?: boolean;
  /** What an advertising agency is running. */
  campaign?: string;
  /** Colours the player chose, instead of the ones it came with. */
  paint?: Coat;
  /** What a camp is being turned into. */
  becomes?: string;
  today: Ledger; last: Ledger; total: number;
}

export type Doing = 'idle' | 'work' | 'drive' | 'sleep' | 'visit' | 'home' | 'stroll' | 'leave';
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

export type JobKind = 'deliver' | 'pickup' | 'export';
/** Moving goods from one place to another. Place 0 is the town gate. */
export interface Job { id: number; kind: JobKind; from: number; to: number; good: Good; qty: number; vehicle: number | null; loaded: boolean }

export type VehicleKind = 'truck' | 'fire' | 'garbage' | 'bus' | 'supplier';
export type VehicleState = 'idle' | 'toSource' | 'loading' | 'toDest' | 'unloading' | 'toHome';
export interface Vehicle {
  id: number; kind: VehicleKind; home: number; state: VehicleState; pos: Point; trip: Trip | null;
  job: number | null; target: number | null; good: Good | null; cargo: number; crew: number[]; timer: number; load: number;
  /** Share of full speed right now, 0 to 1. Eases down behind ducks. */
  pace?: number;
  /** What the town paid for a supplier's load, for refunds. */
  value?: number;
}

export type SceneKind = 'busker' | 'ducks' | 'balloon';
export interface Scene { id: number; kind: SceneKind; pos: Point; trip: Trip | null; until: number }

export interface Order { id: number; town: string; good: Good; qty: number; got: number; reward: number; expires: number; accepted: boolean; /** A bigger order, which only comes to towns with a train station. */ rail?: boolean }
/** left includes the fee; behind is what has been missed so far. */
export interface Loan { id: number; amount: number; left: number; daily: number; behind: number }
export interface Offer { id: number; reason: string; cards: string[] }
export interface LogEntry { t: number; text: string; mood: Mood }
export interface Day { day: number; in: number; out: number; pop: number; cash: number }

export interface GameState {
  version: number; seed: number; rng: number; nextId: number; rev: number;
  town: string; time: number; cash: number;
  weather: Weather; weatherUntil: number; rainedUntil: number;
  /** Districts the town has the rights to, by id. */
  districts: string[];
  /** Blocks that have been developed, so they can be built on and have roads around them. */
  owned: boolean[];
  structures: Record<number, Structure>; people: Record<number, Person>;
  vehicles: Record<number, Vehicle>; jobs: Job[]; scenes: Scene[];
  unlocked: string[]; crops: Good[]; perks: string[]; taken: string[]; waitingStars: string[];
  /** Blueprints the town may still choose. One comes with each level. */
  blueprints: number;
  offers: Offer[]; goalsDone: number[]; level: number; peakPop: number;
  /** XP given to towns that passed level 25 before later levels took more, so that they keep their level and carry on from it. */
  headStart?: number;
  /** Real cash in and out of the town today. */
  flow: { in: number; out: number };
  orders: Order[]; market: Record<Good, number>; keep: Record<Good, number>;
  combos: string[];
  buzz: Record<string, { text: string; n: number; mood: Mood }>;
  log: LogEntry[]; history: Day[];
  rating: number; visitorSat: number; /** Names for the roads: every street from north to south, then every avenue from west to east. */ streets: string[]; festivalUntil: number; /** A rave review brings extra visitors until then. */ reviewUntil?: number; brokeDays: number; /** Present while a new player is being shown around. */ guide?: { met: boolean; /** Steps the county has already paid towards. */ helped: string[] }; /** Fast buildings left. */ quick?: number; loans: Loan[];
  stats: { visitors: number; sales: number; exports: number; deliveries: number; built: number; harvests: number; upgrades: number; /** Cash in and out over the town's life. Loans and grants are not income. */ earned: number; spent: number; /** Items sent abroad. */ goods: number };
  /** The days those last figures are counted from. Later than 0 in towns that began before they existed. */
  counted: { cash: number; goods: number };
  best: { day: number; net: number } | null;
  /** New sites wait for the town's own lumber instead of buying what is missing. */
  waitLumber?: boolean;
  /** Goods other towns asked for lately, newest first. */
  asked: Good[];
}

/** fresh: founders arrive with tents and the player builds everything. settled: a home and a farm are already there. */
export type Opening = 'fresh' | 'settled';

export type SimEvent =
  | { type: 'cash'; at: Point; amount: number }
  | { type: 'pop'; at: Point; text: string }
  | { type: 'level'; level: number }
  | { type: 'toast'; text: string; mood: Mood };

export type Command =
  | { type: 'build'; def: string; c: number; r: number }
  | { type: 'buyLand'; c: number; r: number }
  | { type: 'buyDistrict'; id: string }
  | { type: 'demolish'; id: number }
  | { type: 'upgrade'; id: number; /** What to turn a camp into. */ to?: string }
  | { type: 'setWaitLumber'; wait: boolean }
  | { type: 'importLumber'; id: number }
  | { type: 'buildFirst'; id: number }
  | { type: 'setPrice'; id: number; price: number }
  | { type: 'setSlots'; id: number; slots: number }
  | { type: 'setCrop'; id: number; crop: Good }
  | { type: 'setCampaign'; id: number; campaign: string | null }
  | { type: 'rename'; id: number; name: string }
  | { type: 'paint'; id: number; part: PaintPart; /** Null goes back to what it came with. */ colour: Paint | null }
  | { type: 'paintAll'; id: number; /** Gives every other structure of this type the same colours. */ }
  | { type: 'renameTown'; name: string }
  | { type: 'meet'; person: number }
  | { type: 'endGuide' }
  | { type: 'assignJob'; person: number; job: number | null }
  | { type: 'evict'; person: number }
  | { type: 'invite'; person: number }
  | { type: 'pickCard'; offer: number; card: string }
  | { type: 'choosePlan'; plan: string }
  | { type: 'setKeep'; good: Good; keep: number }
  | { type: 'buyLumber'; qty: number }
  | { type: 'borrow'; amount: number }
  | { type: 'repay'; id: number }
  | { type: 'acceptOrder'; id: number }
  | { type: 'declineOrder'; id: number };
export type Result = { ok: true; id?: number } | { ok: false; error: string };
export type Emit = (e: SimEvent) => void;
