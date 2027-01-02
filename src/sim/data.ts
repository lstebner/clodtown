import { BUILD_SCALE, WAGES, WORLD } from './config';
import { allMixes } from './mixes';
import type { Category, Climate, Good, Landform, ModKey, Season, Shift, Tag, Paint, TransitKind } from './types';

export const GOODS: Record<Good, { name: string; price: number; food?: boolean; fruit?: boolean; /** Nobody trades in it until the town can build this. */ after?: string }> = {
  strawberry: { name: 'strawberries', price: 5, food: true, fruit: true },
  corn: { name: 'corn', price: 5, food: true },
  pumpkin: { name: 'pumpkins', price: 8, food: true, fruit: true },
  agave: { name: 'agave', price: 5 },
  apple: { name: 'apples', price: 6, food: true, fruit: true },
  timber: { name: 'timber', price: 7 },
  mushroom: { name: 'mushrooms', price: 6, food: true },
  wool: { name: 'wool', price: 8 },
  wheat: { name: 'wheat', price: 4, food: true },
  potato: { name: 'potatoes', price: 5, food: true },
  carrot: { name: 'carrots', price: 5, food: true },
  rice: { name: 'rice', price: 6, food: true },
  fish: { name: 'fish', price: 8, food: true },
  melon: { name: 'melons', price: 9, food: true, fruit: true },
  saffron: { name: 'saffron', price: 34 },
  grape: { name: 'grapes', price: 8 },
  coffee: { name: 'coffee', price: 10 },
  cocoa: { name: 'cocoa', price: 12 },
  orange: { name: 'oranges', price: 7, food: true, fruit: true },
  avocado: { name: 'avocados', price: 11, food: true },
  banana: { name: 'bananas', price: 4, food: true, fruit: true },
  peach: { name: 'peaches', price: 9, food: true, fruit: true },
  almond: { name: 'almonds', price: 14, food: true },
  maple: { name: 'maple syrup', price: 16 },
  olive: { name: 'olives', price: 8, food: true },
  lumber: { name: 'lumber', price: 19 },
  leather: { name: 'leather', price: 18 },
  compost: { name: 'compost', price: 15 },
  clothes: { name: 'clothes', price: 25 },
  wine: { name: 'wine', price: 30 },
  tins: { name: 'tinned fish', price: 21 },
  pineapple: { name: 'pineapples', price: 13, food: true, fruit: true },
  coconut: { name: 'coconuts', price: 12, food: true, fruit: true },
  cranberry: { name: 'cranberries', price: 12, food: true, fruit: true },
  crab: { name: 'crab', price: 18, food: true, after: 'crabber' },
  date: { name: 'dates', price: 15, food: true, fruit: true },
  salt: { name: 'salt', price: 9, after: 'saltworks' },
  stone: { name: 'stone', price: 6, after: 'mine' },
  gnome: { name: 'garden gnomes', price: 18, after: 'mine' },
  copper: { name: 'copper', price: 12, after: 'smith' },
  pots: { name: 'copper pots', price: 32, after: 'smith' },
  gem: { name: 'gems', price: 44, after: 'smith' },
};
export const ALL_GOODS = Object.keys(GOODS) as Good[];
/** Colours for walls and roofs. Only looks, so they are free and can be changed at any time. */
export const PAINTS: Paint[] = ['white', 'cream', 'yellow', 'orange', 'brick', 'red', 'pink', 'plum', 'navy', 'blue', 'teal', 'green', 'sage', 'wood', 'slate'];
const FOODS = ALL_GOODS.filter((g) => GOODS[g].food);
const FRUIT = ALL_GOODS.filter((g) => GOODS[g].fruit);
/** A jar or two on the shelf, so that people get to taste them. */
const TREATS: Good[] = ['agave', 'grape', 'coffee', 'cocoa', 'saffron', 'maple', 'tins'];

export interface CropDef { plant: number; rate: number; min: number; max: number; night: number; indoor?: boolean; /** Growth in rain and in snow, if unlike most crops. */ rain?: number; snow?: number; /** The only climate it grows in. Most of the rest need a mild one, and a few grow anywhere. */ climate?: Climate; /** Grows as well in a desert as anywhere, with nobody watering it. */ arid?: boolean; note: string }
/** plant and rate are 0.01-1, as in the design doc. night multiplies growth after dark. */
export const CROPS: Partial<Record<Good, CropDef>> = {
  strawberry: { plant: 0.4, rate: 0.55, min: 34, max: 54, night: 0.25, note: 'Quick and dependable' },
  corn: { plant: 0.3, rate: 0.42, min: 58, max: 85, night: 0.3, note: 'Slower, bigger harvests' },
  pumpkin: { plant: 0.6, rate: 0.34, min: 58, max: 88, night: 0.4, note: 'Slow and valuable' },
  agave: { plant: 0.7, rate: 0.45, min: 48, max: 75, night: 0.1, arid: true, note: 'Sun lover, for leather' },
  apple: { plant: 0.5, rate: 0.44, min: 44, max: 68, night: 0.3, note: 'Steady orchard fruit' },
  orange: { plant: 0.5, rate: 0.42, min: 48, max: 74, night: 0.15, note: 'Soaks up the sunshine' },
  avocado: { plant: 0.7, rate: 0.34, min: 50, max: 76, night: 0.4, note: 'In no hurry, and worth it' },
  banana: { plant: 0.3, rate: 0.4, min: 80, max: 106, night: 0.1, rain: 1, note: 'Big bunches, hates cold nights' },
  peach: { plant: 0.5, rate: 0.38, min: 54, max: 80, night: 0.2, rain: 0.4, note: 'Sweet, but sulks in the rain' },
  almond: { plant: 0.7, rate: 0.3, min: 50, max: 76, night: 0.4, note: 'Slow, and worth a lot' },
  maple: { plant: 0.6, rate: 0.32, min: 36, max: 54, night: 0.5, snow: 1.4, note: 'Runs fastest in the snow' },
  olive: { plant: 0.8, rate: 0.4, min: 48, max: 74, night: 0.4, rain: 0.8, note: 'Tough old trees, good on pizza' },
  timber: { plant: 0.8, rate: 0.38, min: 58, max: 82, night: 0.5, note: 'For the lumber mill' },
  mushroom: { plant: 0.3, rate: 0.48, min: 41, max: 61, night: 1.6, indoor: true, note: 'Loves the dark, ignores weather' },
  wool: { plant: 0.1, rate: 0.42, min: 37, max: 58, night: 0.6, note: 'Shear, wait, repeat' },
  wheat: { plant: 0.2, rate: 0.4, min: 78, max: 104, night: 0.3, note: 'Cheap, but there is a lot of it' },
  potato: { plant: 0.5, rate: 0.4, min: 54, max: 80, night: 0.4, snow: 0.6, note: 'Keeps growing under the snow' },
  carrot: { plant: 0.3, rate: 0.7, min: 30, max: 46, night: 0.3, note: 'The quickest crop there is' },
  rice: { plant: 0.7, rate: 0.37, min: 54, max: 80, night: 0.4, rain: 1.6, note: 'Loves the rain' },
  melon: { plant: 0.5, rate: 0.36, min: 60, max: 85, night: 0.4, note: 'Big fruit, bigger harvests' },
  saffron: { plant: 0.9, rate: 0.28, min: 24, max: 36, night: 0.3, note: 'Very slow, very precious' },
  grape: { plant: 0.6, rate: 0.42, min: 60, max: 90, night: 0.3, note: 'For the winery' },
  coffee: { plant: 0.6, rate: 0.44, min: 65, max: 95, night: 0.6, indoor: true, note: 'Under glass, rain or shine' },
  cocoa: { plant: 0.7, rate: 0.38, min: 65, max: 95, night: 0.6, indoor: true, note: 'Under glass, for the chocolatier' },
  pineapple: { plant: 0.6, rate: 0.36, min: 54, max: 80, night: 0.5, rain: 1.1, climate: 'tropical', note: 'Only grows in the tropics' },
  cranberry: { plant: 0.5, rate: 0.36, min: 54, max: 80, night: 0.5, rain: 1.3, snow: 0.8, climate: 'northern', note: 'Only grows up north, in a bog' },
  date: { plant: 0.6, rate: 0.36, min: 50, max: 74, night: 0.5, rain: 0.4, climate: 'desert', arid: true, note: 'Only grows in the desert, and never gets thirsty' },
  coconut: { plant: 0.4, rate: 0.38, min: 60, max: 86, night: 0.6, rain: 1, climate: 'tropical', note: 'Only grows in the tropics' },
};

/** Crops from the first town that can be grown in other climates as well. Whatever is grown under a roof doesn't care either way. */
const HARDY: Record<Exclude<Climate, 'mild'>, Good[]> = { tropical: ['corn', 'agave', 'rice', 'melon', 'orange', 'avocado', 'banana'], volcanic: ['potato', 'carrot', 'agave', 'saffron', 'grape', 'olive'], northern: ['potato', 'carrot', 'timber', 'apple', 'maple'], desert: ['agave', 'melon', 'saffron', 'olive', 'almond'] };
export const growsIn = (g: Good, climate: Climate) => { const c = CROPS[g]!; return c.climate ? c.climate === climate : climate === 'mild' || !!c.indoor || HARDY[climate].includes(g); };

export type LineKind = 'train' | 'plane' | 'ship';
export interface StructureDef {
  id: string; name: string; category: Category; blurb: string;
  cost: number; build: number; upkeep: number; aura: number; jobs: number; shifts: Shift[];
  /** Pay for one shift. */
  wage: number;
  beds?: number; rent?: number;
  /** Highest level, if not MAX_LEVEL. */
  levels?: number;
  crops?: Good[];
  recipe?: { in: Good; inQty: number; out: Good; outQty: number; work: number };
  venue?: { tag: Tag; /** A two-in-one place is for a second kind of outing too. */ also?: Tag; price: number; seats: number; stay: number; eat: number; fun: number; uses?: Good[]; /** Sold as well, but only in small amounts. */ treats?: Good[]; free?: boolean };
  storage?: number; trucks?: number;
  /** Has to be on a block beside the sea. */
  coast?: boolean;
  /** Only open while there is snow, until the top level. The opposite of `outdoor`. */
  snowy?: boolean;
  /** Only works in this climate. */
  climate?: Climate;
  /** Has to be on a block beside one of these. A volcano is a kind of mountain. */
  beside?: 'mountain' | 'volcano' | 'dune';
  /** Has a ship that trades with the other islands. This is how much it carries. */
  port?: number;
  /** Sends boats out for something. `work` is the labour one trip takes, and `min` to `max` is what it brings back. */
  boats?: { good: Good; work: number; min: number; max: number };
  /** What can be dug up here, and where. The rest is as for boats. */
  digs?: { good: Good; work: number; min: number; max: number; climate?: Climate }[];
  /** Something guests bring in themselves, such as fish from a lake. */
  haul?: Good;
  /** Rooms where visitors stay the night, and what one costs. */
  rooms?: number; roomPrice?: number;
  /** Brings visitors in on a timetable. `people` is for one arrival at a rating of 50, `room` is how many more visitors the town can hold, and `wallet` multiplies their money. Those who come by ship sleep aboard. */
  line?: { by: LineKind; times: number[]; people: number; room: number; wallet: number };
  /** Runs advertising. */
  campaigns?: boolean;
  /** Hosts a different fair each season, and is an open field the rest of the time. */
  fair?: boolean;
  /** In the open air. It closes in storms and for the winter, until its top level puts a roof over it. */
  outdoor?: boolean;
  /** Residents who visit are this much happier for a couple of days. For places that are there for the town's good more than its income. */
  lift?: { label: string; value: number };
  /** Sells power to the county. `rate` is what a level 1 farm earns in an hour of full sun or a good wind. */
  power?: { from: 'sun' | 'wind'; rate: number; /** At the top level it keeps going all night, at this much of full power. */ night?: number };
  /** Residents a level 1 works gives clean water to. */
  water?: number;
  /** How many times as many visitors come, at each level. */
  landmark?: number[];
  /** Extra looks for each level after the first. */
  auraUp?: number;
  /** A town can only have one. */
  only?: boolean;
  /** Appears by itself. Never offered to build. */
  auto?: boolean;
  /** The two kinds of place that a resident's idea put together: the twist, then the main one. */
  parts?: [string, string];
}
const def = (d: Omit<StructureDef, 'upkeep' | 'aura' | 'jobs' | 'shifts' | 'wage'> & Partial<StructureDef>): StructureDef =>
  ({ upkeep: 5, aura: 0, jobs: 0, shifts: ['early', 'late'], wage: WAGES[d.category], ...d, build: Math.round((d.build * BUILD_SCALE) / 10) * 10 });

const list: StructureDef[] = [
  def({ id: 'camp', name: 'Tent Camp', category: 'housing', blurb: 'People with nowhere to live.', cost: 0, build: 0, beds: 6, rent: 0, upkeep: 0, aura: -1, auto: true }),
  def({ id: 'house', name: 'Cottage', category: 'housing', blurb: 'Two beds, a hedge, good rent.', cost: 600, build: 300, beds: 2, rent: 20, aura: 1 }),
  def({ id: 'apartment', name: 'Apartments', category: 'housing', blurb: 'Six beds. The backbone of a town.', cost: 1300, build: 540, beds: 6, rent: 13, levels: 5 }),
  def({ id: 'highrise', name: 'Highrise', category: 'housing', blurb: 'Sixteen beds and a doorman.', cost: 4200, build: 1300, beds: 16, levels: 5, rent: 15, upkeep: 20 }),
  def({ id: 'villa', name: 'Garden Court', category: 'housing', blurb: 'Smart homes round a garden. High rent, and it lifts the area.', cost: 8500, build: 1100, beds: 10, rent: 30, aura: 4, upkeep: 25 }),
  def({ id: 'skyscraper', name: 'Skyscraper', category: 'housing', blurb: 'Forty-eight beds in the clouds.', cost: 16000, build: 2200, beds: 48, rent: 20, upkeep: 70 }),

  def({ id: 'farm', name: 'Farm', category: 'agriculture', blurb: 'Grows one field crop at a time.', cost: 800, build: 300, jobs: 2, shifts: ['early'], crops: ['strawberry', 'corn', 'pumpkin', 'agave', 'wheat', 'potato', 'carrot', 'rice', 'melon', 'saffron', 'pineapple', 'cranberry'], storage: 110, aura: 1 }),
  def({ id: 'treefarm', name: 'Tree Farm', category: 'agriculture', blurb: 'Fruit, nuts, timber, even syrup.', cost: 1000, build: 360, jobs: 2, shifts: ['early'], crops: ['timber', 'apple', 'orange', 'avocado', 'banana', 'peach', 'almond', 'maple', 'olive', 'coconut', 'date'], storage: 110, aura: 2 }),
  def({ id: 'mushroom', name: 'Mushroom Farm', category: 'agriculture', blurb: 'Grows through night and storm.', cost: 1000, build: 360, jobs: 2, shifts: ['early'], crops: ['mushroom'], storage: 110 }),
  def({ id: 'pasture', name: 'Sheep Farm', category: 'agriculture', blurb: 'Sheep. Wool. More sheep.', cost: 1100, build: 360, jobs: 2, shifts: ['early'], crops: ['wool'], storage: 110, aura: 1 }),
  def({ id: 'greenhouse', name: 'Greenhouse', category: 'agriculture', blurb: 'Exotic crops under glass, whatever the weather.', cost: 6500, build: 800, jobs: 4, wage: 36, shifts: ['early'], crops: ['coffee', 'cocoa'], storage: 200, upkeep: 20, aura: 1 }),
  def({ id: 'vineyard', name: 'Vineyard', category: 'agriculture', blurb: 'Rows of grapes. Lovely to live beside.', cost: 5500, build: 700, jobs: 3, wage: 32, shifts: ['early'], crops: ['grape'], storage: 200, upkeep: 10, aura: 4 }),
  def({ id: 'dock', name: 'Fishing Dock', category: 'agriculture', blurb: 'Boats go out empty and come back smelly.', cost: 1800, build: 480, jobs: 3, shifts: ['early'], coast: true, boats: { good: 'fish', work: 380, min: 7, max: 11 }, storage: 110 }),

  def({ id: 'mill', name: 'Lumber Mill', category: 'manufacturing', blurb: 'Timber to lumber, which everything you build needs.', cost: 1500, build: 600, jobs: 3, shifts: ['early'], recipe: { in: 'timber', inQty: 2, out: 'lumber', outQty: 2, work: 26 }, storage: 60, aura: -3 }),
  def({ id: 'leather', name: 'Leather Works', category: 'manufacturing', blurb: 'Agave to leather. No cows involved.', cost: 1500, build: 600, jobs: 3, shifts: ['early'], recipe: { in: 'agave', inQty: 2, out: 'leather', outQty: 2, work: 30 }, storage: 60, aura: -3 }),
  def({ id: 'compost', name: 'Compost Factory', category: 'manufacturing', blurb: 'Mushrooms to compost. Speeds up farms.', cost: 1300, build: 540, jobs: 2, shifts: ['early'], recipe: { in: 'mushroom', inQty: 2, out: 'compost', outQty: 2, work: 26 }, storage: 60, aura: -4 }),
  def({ id: 'textile', name: 'Clothing Factory', category: 'manufacturing', blurb: 'Wool to clothes.', cost: 1700, build: 600, jobs: 3, shifts: ['early'], recipe: { in: 'wool', inQty: 2, out: 'clothes', outQty: 2, work: 34 }, storage: 60, aura: -2 }),
  def({ id: 'crabber', name: 'Crab Dock', category: 'agriculture', blurb: 'Pots go down empty and come up cross.', cost: 3200, build: 600, jobs: 3, shifts: ['early'], coast: true, climate: 'northern', boats: { good: 'crab', work: 420, min: 6, max: 9 }, storage: 110 }),
  def({ id: 'saltworks', name: 'Salt Works', category: 'manufacturing', blurb: 'Sea goes in, sun comes out, salt stays put.', cost: 2200, build: 600, jobs: 3, shifts: ['early'], coast: true, climate: 'desert', digs: [{ good: 'salt', work: 480, min: 12, max: 18 }], storage: 110 }),
  def({ id: 'cannery', name: 'Cannery', category: 'manufacturing', blurb: 'Fish to tinned fish. Keep upwind.', cost: 1700, build: 600, jobs: 3, shifts: ['early'], recipe: { in: 'fish', inQty: 2, out: 'tins', outQty: 2, work: 30 }, storage: 60, aura: -3 }),
  def({ id: 'mine', name: 'Mine', category: 'manufacturing', blurb: "Digs under a mountain all day. The mountain hasn't noticed.", cost: 2400, build: 720, jobs: 4, shifts: ['early'], beside: 'mountain', digs: [{ good: 'stone', work: 560, min: 15, max: 21 }, { good: 'copper', work: 560, min: 11, max: 15, climate: 'volcanic' }, { good: 'gem', work: 560, min: 3, max: 5, climate: 'volcanic' }], storage: 110, aura: -3 }),
  def({ id: 'gnomery', name: 'Gnome Works', category: 'manufacturing', blurb: 'Stone in, garden gnomes out. Every one is different, sort of.', cost: 1700, build: 600, jobs: 3, shifts: ['early'], recipe: { in: 'stone', inQty: 2, out: 'gnome', outQty: 2, work: 30 }, storage: 60, aura: -1 }),
  def({ id: 'smith', name: 'Coppersmith', category: 'manufacturing', blurb: 'Copper to pots and pans. You can hear it from the pier.', cost: 6500, build: 800, jobs: 4, wage: 42, shifts: ['early'], recipe: { in: 'copper', inQty: 2, out: 'pots', outQty: 2, work: 30 }, storage: 120, upkeep: 12, aura: -2 }),
  def({ id: 'winery', name: 'Winery', category: 'manufacturing', blurb: 'Grapes to wine. Exports well.', cost: 7000, build: 900, jobs: 4, wage: 44, shifts: ['early'], recipe: { in: 'grape', inQty: 2, out: 'wine', outQty: 2, work: 28 }, storage: 140, upkeep: 16 }),

  def({ id: 'stand', name: "Farmer's Stand", category: 'food', blurb: 'Fresh produce, cheap and cheerful.', cost: 450, build: 150, jobs: 2, wage: 28, venue: { tag: 'produce', price: 11, seats: 6, stay: 20, eat: 50, fun: 4, uses: FOODS }, storage: 36, aura: 1 }),
  def({ id: 'diner', name: 'Restaurant', category: 'food', blurb: 'Sit-down meals from any produce.', cost: 1200, build: 480, jobs: 4, wage: 32, venue: { tag: 'meals', price: 21, seats: 12, stay: 55, eat: 85, fun: 14, uses: FOODS }, storage: 40, upkeep: 10 }),
  def({ id: 'bakery', name: 'Bakery', category: 'food', blurb: 'Wheat in, warm bread out. The whole street smells of it.', cost: 1400, build: 480, jobs: 3, wage: 32, venue: { tag: 'baked', price: 14, seats: 10, stay: 20, eat: 55, fun: 14, uses: ['wheat'] }, storage: 48, upkeep: 8, aura: 2 }),
  def({ id: 'sweets', name: 'Dessert Shop', category: 'food', blurb: 'Turns fruit into something worse for you.', cost: 1000, build: 420, jobs: 2, venue: { tag: 'sweets', price: 16, seats: 8, stay: 30, eat: 35, fun: 26, uses: FRUIT }, storage: 36, aura: 1 }),
  def({ id: 'juice', name: 'Juice Shop', category: 'food', blurb: 'Squeezed while you wait. Mind the pips.', cost: 900, build: 360, jobs: 2, wage: 28, venue: { tag: 'juice', price: 14, seats: 8, stay: 15, eat: 30, fun: 18, uses: ['orange', 'apple', 'peach', 'banana', 'strawberry', 'melon', 'carrot', 'pineapple', 'coconut', 'cranberry'] }, storage: 36, aura: 1 }),
  def({ id: 'salad', name: 'Salad Shop', category: 'food', blurb: 'Crunchy, colourful and gone by two.', cost: 1300, build: 450, jobs: 3, wage: 30, venue: { tag: 'salad', price: 18, seats: 12, stay: 30, eat: 70, fun: 10, uses: ['avocado', 'carrot', 'corn', 'apple', 'orange', 'mushroom', 'olive', 'almond', 'peach'] }, storage: 40, upkeep: 8, aura: 1 }),
  def({ id: 'pizza', name: 'Pizza Shop', category: 'food', blurb: 'Hot, cheesy and never cut evenly.', cost: 1700, build: 500, jobs: 3, wage: 32, venue: { tag: 'pizza', price: 19, seats: 14, stay: 35, eat: 75, fun: 22, uses: ['wheat', 'olive', 'mushroom'] }, storage: 44, upkeep: 10, aura: 1 }),
  def({ id: 'grocery', name: 'Grocery Store', category: 'food', blurb: 'Feeds a crowd at low prices.', cost: 1900, build: 660, jobs: 4, wage: 30, venue: { tag: 'groceries', price: 14, seats: 20, stay: 30, eat: 70, fun: 2, uses: FOODS, treats: TREATS }, storage: 80, upkeep: 14 }),
  def({ id: 'boutique', name: 'Boutique', category: 'food', blurb: 'Sells clothes and leather to people with money.', cost: 1500, build: 540, jobs: 2, wage: 32, venue: { tag: 'fashion', price: 44, seats: 8, stay: 40, eat: 0, fun: 34, uses: ['clothes', 'leather'] }, storage: 30, upkeep: 10, aura: 1 }),
  def({ id: 'cafe', name: 'Coffee House', category: 'food', blurb: 'Good coffee, bad poetry.', cost: 6000, build: 700, jobs: 4, wage: 30, venue: { tag: 'coffee', price: 24, seats: 26, stay: 35, eat: 35, fun: 30, uses: ['coffee'] }, storage: 90, upkeep: 20, aura: 1 }),
  def({ id: 'crabshack', name: 'Crab Shack', category: 'food', blurb: 'Bibs are free. You will need one.', cost: 2600, build: 560, jobs: 3, wage: 32, venue: { tag: 'seafood', price: 27, seats: 16, stay: 40, eat: 80, fun: 26, uses: ['crab'] }, storage: 40, upkeep: 12, aura: 1 }),
  def({ id: 'taffy', name: 'Taffy Shop', category: 'food', blurb: 'Salt water taffy. Your dentist sends their regards.', cost: 1900, build: 480, jobs: 2, wage: 30, venue: { tag: 'sweets', price: 23, seats: 12, stay: 25, eat: 25, fun: 36, uses: ['salt'] }, storage: 40, upkeep: 10, aura: 1 }),
  def({ id: 'catcafe', name: 'Cat Cafe', category: 'food', blurb: 'The coffee is fine. Nobody came for the coffee.', cost: 6500, build: 700, jobs: 3, wage: 30, venue: { tag: 'cats', price: 27, seats: 20, stay: 60, eat: 25, fun: 58, uses: ['coffee'] }, storage: 70, upkeep: 22, aura: 2 }),
  def({ id: 'chocolatier', name: 'Chocolatier', category: 'food', blurb: 'Tiny boxes, enormous prices.', cost: 7500, build: 800, jobs: 4, wage: 40, venue: { tag: 'sweets', price: 36, seats: 24, stay: 35, eat: 35, fun: 44, uses: ['cocoa'] }, storage: 90, upkeep: 24, aura: 2 }),
  def({ id: 'department', name: 'Department Store', category: 'food', blurb: 'Five floors of clothes and leather.', cost: 12000, build: 1400, jobs: 7, wage: 34, venue: { tag: 'fashion', price: 58, seats: 44, stay: 70, eat: 0, fun: 48, uses: ['clothes', 'leather'] }, storage: 140, upkeep: 45 }),
  def({ id: 'jeweler', name: 'Jewelry Store', category: 'food', blurb: 'Very small things in very big boxes.', cost: 11000, build: 900, jobs: 4, wage: 42, venue: { tag: 'fashion', price: 110, seats: 12, stay: 40, eat: 0, fun: 56, uses: ['gem'] }, storage: 40, upkeep: 30, aura: 2 }),
  def({ id: 'winebar', name: 'Rooftop Bar', category: 'food', blurb: 'Wine with a view, open late.', cost: 9000, build: 900, jobs: 5, wage: 38, shifts: ['late', 'early'], venue: { tag: 'nightlife', price: 44, seats: 34, stay: 80, eat: 35, fun: 62, uses: ['wine'] }, storage: 90, upkeep: 30 }),

  def({ id: 'park', name: 'Park', category: 'entertainment', blurb: 'Free, green, and good for the neighbours.', cost: 350, build: 150, venue: { tag: 'nature', price: 0, seats: 16, stay: 50, eat: 0, fun: 26, free: true }, aura: 5, upkeep: 4 }),
  def({ id: 'lake', name: 'Lake', category: 'entertainment', blurb: 'Swim in summer, skate in winter, fish in between. Trucks sell the catch.', cost: 1400, build: 480, venue: { tag: 'nature', price: 0, seats: 30, stay: 70, eat: 0, fun: 45, free: true }, haul: 'fish', storage: 60, aura: 6, upkeep: 6 }),
  def({ id: 'statue', name: 'Statue', category: 'entertainment', blurb: 'Nobody agrees on who it is.', cost: 1800, build: 300, upkeep: 2, aura: 7, auraUp: 2 }),
  def({ id: 'monument', name: 'Grand Monument', category: 'entertainment', blurb: 'Enormous, expensive and on every postcard. One to a town.', cost: 45000, build: 3200, upkeep: 80, aura: 8, auraUp: 1, landmark: [1.15, 1.25, 1.5], only: true }),
  def({ id: 'skatepark', name: 'Skate Park', category: 'entertainment', blurb: 'Free ramps for anyone with a board.', cost: 800, build: 240, venue: { tag: 'skate', price: 0, seats: 18, stay: 60, eat: 0, fun: 42, free: true }, outdoor: true, upkeep: 6, aura: -1 }),
  def({ id: 'putt', name: 'Putt-Putt', category: 'entertainment', blurb: 'Nine tiny holes and one windmill.', cost: 1700, build: 540, jobs: 2, wage: 28, venue: { tag: 'golf', price: 16, seats: 18, stay: 70, eat: 0, fun: 56 }, outdoor: true, upkeep: 10, aura: 2 }),
  def({ id: 'pool', name: 'Public Pool', category: 'entertainment', blurb: 'Cheap swims that keep the whole town cheerful.', cost: 2800, build: 780, jobs: 3, wage: 32, venue: { tag: 'swim', price: 6, seats: 34, stay: 90, eat: 0, fun: 66 }, outdoor: true, lift: { label: 'Went swimming', value: 8 }, upkeep: 24, aura: 2 }),
  def({ id: 'arcade', name: 'Arcade', category: 'entertainment', blurb: 'Bleeps, bloops, pocket change.', cost: 1100, build: 420, jobs: 2, wage: 28, shifts: ['late', 'early'], venue: { tag: 'games', price: 15, seats: 12, stay: 60, eat: 0, fun: 55 }, upkeep: 10 }),
  def({ id: 'records', name: 'Record Store', category: 'entertainment', blurb: 'Dusty crates, strong opinions.', cost: 1900, build: 560, jobs: 2, wage: 32, venue: { tag: 'records', price: 16, seats: 10, stay: 45, eat: 0, fun: 44 }, upkeep: 12, aura: 1 }),
  def({ id: 'karts', name: 'Go-Karts', category: 'entertainment', blurb: 'Loud laps and bumped elbows.', cost: 4200, build: 960, jobs: 3, wage: 34, venue: { tag: 'karts', price: 15, seats: 20, stay: 45, eat: 0, fun: 68 }, outdoor: true, upkeep: 34, aura: -3 }),
  def({ id: 'cinema', name: 'Movie Theater', category: 'entertainment', blurb: 'Two hours in the dark with popcorn.', cost: 2200, build: 720, jobs: 3, wage: 30, shifts: ['late', 'early'], venue: { tag: 'movies', price: 22, seats: 24, stay: 110, eat: 8, fun: 72 }, upkeep: 18, aura: 1 }),
  def({ id: 'sports', name: 'Sports Complex', category: 'entertainment', blurb: 'Big crowds, big noise.', cost: 3600, build: 1000, jobs: 5, wage: 38, shifts: ['late', 'early'], venue: { tag: 'sports', price: 28, seats: 44, stay: 120, eat: 10, fun: 80 }, upkeep: 30, aura: -1 }),
  def({ id: 'casino', name: 'Casino', category: 'entertainment', blurb: 'The house usually wins. You are the house.', cost: 4000, build: 1000, jobs: 5, wage: 42, shifts: ['late', 'early'], venue: { tag: 'gambling', price: 40, seats: 26, stay: 90, eat: 0, fun: 62 }, upkeep: 34, aura: -4 }),
  def({ id: 'aquarium', name: 'Aquarium', category: 'entertainment', blurb: 'A fishtank inside your fishtank.', cost: 13000, build: 1400, jobs: 5, wage: 42, venue: { tag: 'nature', price: 34, seats: 50, stay: 80, eat: 0, fun: 66 }, upkeep: 50, aura: 4 }),
  def({ id: 'golf', name: 'Golf Club', category: 'entertainment', blurb: 'One hole, played very slowly by people with money.', cost: 15000, build: 1500, jobs: 5, wage: 40, venue: { tag: 'golf', price: 46, seats: 24, stay: 150, eat: 0, fun: 74 }, outdoor: true, upkeep: 90, aura: 5 }),
  def({ id: 'zoo', name: 'Zoo', category: 'entertainment', blurb: 'An elephant, a giraffe and a gift shop.', cost: 24000, build: 2200, jobs: 8, wage: 38, venue: { tag: 'animals', price: 30, seats: 90, stay: 150, eat: 10, fun: 90 }, outdoor: true, upkeep: 130, aura: 2 }),
  def({ id: 'concert', name: 'Concert Hall', category: 'entertainment', blurb: 'Sold-out nights and long ovations.', cost: 18000, build: 1800, jobs: 7, wage: 50, shifts: ['late', 'early'], venue: { tag: 'music', price: 48, seats: 80, stay: 140, eat: 0, fun: 85 }, upkeep: 70, aura: 2 }),
  def({ id: 'themepark', name: 'Theme Park', category: 'entertainment', blurb: 'Coasters, queues and candy floss.', cost: 32000, build: 2800, jobs: 10, wage: 36, venue: { tag: 'rides', price: 62, seats: 130, stay: 180, eat: 20, fun: 100 }, upkeep: 130, aura: -2 }),
  def({ id: 'fairground', name: 'Fairground', category: 'entertainment', blurb: 'An open field, with a new fair every season.', cost: 4800, build: 600, venue: { tag: 'fair', price: 18, seats: 60, stay: 100, eat: 25, fun: 70 }, fair: true, upkeep: 20, aura: 2 }),
  def({ id: 'motel', name: 'Motel', category: 'entertainment', blurb: 'Visitors stay the night, then spend again in the morning.', cost: 3200, build: 700, jobs: 3, wage: 32, shifts: ['late', 'early'], rooms: 14, roomPrice: 36, upkeep: 18, aura: -1 }),
  def({ id: 'hotel', name: 'Grand Hotel', category: 'entertainment', blurb: 'Fifty rooms, a lobby and a bell to ring.', cost: 15000, build: 1500, jobs: 8, wage: 38, shifts: ['late', 'early'], rooms: 50, roomPrice: 74, upkeep: 70, aura: 3 }),

  def({ id: 'resort', name: 'Beach Resort', category: 'entertainment', blurb: 'Huts on stilts, a hammock each, no clocks. One to a town.', cost: 28000, build: 2000, jobs: 8, wage: 38, shifts: ['late', 'early'], rooms: 40, roomPrice: 96, coast: true, climate: 'tropical', landmark: [1.3, 1.45, 1.7], only: true, upkeep: 90, aura: 4 }),

  def({ id: 'skilodge', name: 'Ski Lodge', category: 'entertainment', blurb: 'Down the mountain, back up, cocoa, repeat. One to a town.', cost: 48000, build: 2400, jobs: 8, wage: 38, venue: { tag: 'ski', price: 46, seats: 80, stay: 150, eat: 0, fun: 96 }, climate: 'northern', beside: 'mountain', snowy: true, landmark: [1.4, 1.6, 1.9], only: true, lift: { label: 'Went down the big slope', value: 10 }, upkeep: 120, aura: 4 }),
  def({ id: 'rally', name: 'Dune Rally', category: 'entertainment', blurb: 'Up the dune, over the dune, mostly into the dune. One to a town.', cost: 40000, build: 2200, jobs: 7, wage: 38, venue: { tag: 'rally', price: 42, seats: 70, stay: 100, eat: 0, fun: 94 }, climate: 'desert', beside: 'dune', landmark: [1.35, 1.5, 1.8], only: true, lift: { label: 'Went flying off a dune', value: 9 }, upkeep: 110, aura: 2 }),
  def({ id: 'springs', name: 'Hot Springs', category: 'entertainment', blurb: 'The volcano heats it for free. One to a town.', cost: 30000, build: 2000, jobs: 6, wage: 38, venue: { tag: 'swim', price: 36, seats: 60, stay: 110, eat: 0, fun: 92 }, climate: 'volcanic', beside: 'volcano', landmark: [1.3, 1.45, 1.7], only: true, lift: { label: 'Soaked in the hot springs', value: 10 }, upkeep: 90, aura: 4 }),

  def({ id: 'depot', name: 'Distribution Center', category: 'infrastructure', blurb: 'Three warehouses in one, with nine trucks.', cost: 9000, build: 1100, jobs: 18, wage: 34, storage: 1200, trucks: 9, upkeep: 40, aura: -3 }),
  def({ id: 'warehouse', name: 'Warehouse', category: 'infrastructure', blurb: 'Trucks and shelves. Nothing moves without one.', cost: 1000, build: 360, jobs: 6, wage: 32, storage: 320, trucks: 3, aura: -1 }),
  def({ id: 'builders', name: 'Construction Co', category: 'infrastructure', blurb: 'More building sites at once, and faster work on all of them.', cost: 1400, build: 480, jobs: 4, wage: 44, shifts: ['early'], aura: -2 }),
  def({ id: 'agency', name: 'Advertising Agency', category: 'infrastructure', blurb: 'Tells the world about your town, for a daily fee.', cost: 3000, build: 600, jobs: 3, wage: 46, shifts: ['early'], campaigns: true, upkeep: 14 }),
  def({ id: 'station', name: 'Train Station', category: 'infrastructure', blurb: 'Trains full of visitors, exports from the platform, and bigger orders.', cost: 14000, build: 1500, jobs: 6, wage: 40, line: { by: 'train', times: [540, 720, 900, 1050], people: 10, room: 60, wallet: 1 }, upkeep: 60, aura: -1 }),
  def({ id: 'cruise', name: 'Cruise Terminal', category: 'infrastructure', blurb: 'One enormous ship, full of people in sun hats. One to a town.', cost: 32000, build: 2400, jobs: 8, wage: 44, coast: true, line: { by: 'ship', times: [570, 930], people: 40, room: 80, wallet: 1.6 }, only: true, upkeep: 140, aura: -1 }),
  def({ id: 'port', name: 'Cargo Port', category: 'infrastructure', blurb: 'A crane, a stack of crates and a ship for the other islands. One to a town.', cost: 12000, build: 1100, jobs: 5, wage: 40, shifts: ['early', 'late'], coast: true, port: 96, storage: 240, only: true, upkeep: 40, aura: -2 }),
  def({ id: 'airport', name: 'Airport', category: 'infrastructure', blurb: 'Visitors from far away, with money to spend. One to a town.', cost: 60000, build: 3400, jobs: 14, wage: 48, line: { by: 'plane', times: [600, 840, 1020], people: 24, room: 100, wallet: 2.5 }, only: true, upkeep: 260, aura: -5 }),
  def({ id: 'solar', name: 'Solar Farm', category: 'infrastructure', blurb: 'Sells power to the county. It likes a clear day.', cost: 6000, build: 700, power: { from: 'sun', rate: 34 }, upkeep: 8 }),
  def({ id: 'suntower', name: 'Sun Tower', category: 'infrastructure', blurb: 'A ring of mirrors and one very hot tower. Needs desert sun.', cost: 26000, build: 1600, climate: 'desert', power: { from: 'sun', rate: 150, night: 0.35 }, upkeep: 30, aura: 1 }),
  def({ id: 'wind', name: 'Wind Farm', category: 'infrastructure', blurb: 'Sells power to the county. The worse the weather, the better.', cost: 10000, build: 1000, power: { from: 'wind', rate: 15 }, upkeep: 20, aura: -2 }),
  def({ id: 'water', name: 'Water Works', category: 'infrastructure', blurb: 'Clean water, which people only notice when they have it.', cost: 9000, build: 1100, jobs: 4, wage: 44, water: 150, upkeep: 50, aura: -2 }),
  def({ id: 'fire', name: 'Fire Station', category: 'infrastructure', blurb: 'On call day and night.', cost: 1200, build: 480, jobs: 2, wage: 48, trucks: 1, upkeep: 12 }),
  def({ id: 'dump', name: 'Garbage Dump', category: 'infrastructure', blurb: 'Smells, but the rest of town will not.', cost: 900, build: 300, jobs: 2, wage: 38, shifts: ['early'], trucks: 1, aura: -6 }),
];
/** Everything that can stand in a town, including every two-in-one place that someone might think of. */
export const STRUCTURES: Record<string, StructureDef> = Object.fromEntries([...list, ...allMixes(list)].map((d) => [d.id, d]));
/** What the blueprints lead to. Two-in-one places are not here, because only a resident can come up with one. */
export const STRUCTURE_LIST = list.filter((d) => !d.auto);
/** The kinds of place something is: itself, or its two halves. */
export const partsOf = (def: string): readonly string[] => STRUCTURES[def]?.parts ?? [def];
export const START_UNLOCKED = ['house', 'apartment', 'farm', 'stand', 'diner', 'park', 'arcade', 'warehouse'];
export const START_CROPS: Good[] = ['strawberry', 'corn', 'apple', 'timber', 'mushroom', 'wool'];

export interface Specialty { name: string; text: string }
const SPECIAL: Record<string, Specialty> = {
  house: { name: 'Roof garden', text: 'Everyone living here is happier.' },
  weather: { name: 'All-weather growing', text: 'Snow and rain no longer slow this farm.' },
  lamps: { name: 'Grow lights', text: 'Crops here grow 25% faster.' },
  factory: { name: 'Night machines', text: 'Keeps working slowly when nobody is on shift.' },
  food: { name: 'Critically acclaimed', text: 'Attracts critics. A rave review fills the town for a day.' },
  fun: { name: 'Destination', text: 'Draws as many visitors to town as three ordinary places.' },
  solar: { name: 'Clever panels', text: 'Never drops below half power while the sun is up.' },
  wind: { name: 'Taller towers', text: 'Always finds a good breeze.' },
  water: { name: 'Irrigation', text: 'Crops outdoors grow 20% faster while it is dry.' },
  statue: { name: 'Local legend', text: 'Visitors come to see it, as they would a shop.' },
  monument: { name: 'World famous', text: 'Brings half as many visitors again.' },
  golf: { name: 'Covered range', text: 'Heated bays keep it open all winter, and through storms.' },
  zoo: { name: 'Winter house', text: 'A glasshouse keeps it open all winter, and through storms.' },
  outdoor: { name: 'A roof at last', text: 'Stays open all winter, and through storms.' },
  depot: { name: 'Express fleet', text: 'Trucks from here drive 40% faster.' },
  builders: { name: 'Master builders', text: 'Each crew member counts double.' },
  fire: { name: 'Fire safety', text: 'Nothing within three blocks ever catches fire.' },
  motel: { name: 'Breakfast included', text: 'Guests start the day fed and in a better mood.' },
  hotel: { name: 'Five stars', text: 'Guests stay an extra night, and bring the money for it.' },
  agency: { name: 'Prime time', text: 'Can run a TV spot, the biggest campaign there is.' },
  station: { name: 'Express line', text: 'One more train every day.' },
  airport: { name: 'Second runway', text: 'One more flight every day.' },
  cruise: { name: 'Second sailing', text: 'One more ship every day.' },
  port: { name: 'Storm-proof ship', text: 'Sails in any weather.' },
  resort: { name: 'Paradise', text: 'Brings far more visitors to the island.' },
  mine: { name: 'Lucky strike', text: 'One load in five is twice the size.' },
  springs: { name: 'Bucket list', text: 'Brings far more visitors to the island.' },
  skilodge: { name: 'Snow cannons', text: 'Open all year, snow or no snow.' },
  crabber: { name: 'Storm boats', text: 'Goes out in any weather.' },
  saltworks: { name: 'Fancy flakes', text: 'One load in five is twice the size.' },
  rally: { name: 'Night rally', text: 'Brings far more visitors to the island.' },
  suntower: { name: 'Hot salt', text: 'Stores the heat, and keeps making power all night.' },
  dock: { name: 'Storm boats', text: 'Goes out fishing in any weather.' },
  dump: { name: 'Recycling plant', text: 'No smell at all, so neighbours stop minding.' },
};
/** What a structure gains at the top level. */
export function specialtyOf(d: StructureDef): Specialty {
  if (SPECIAL[d.id] && d.id !== 'house') return SPECIAL[d.id];
  if (d.outdoor) return SPECIAL.outdoor;
  if (d.beds) return SPECIAL.house;
  if (d.crops) return CROPS[d.crops[0]]!.indoor ? SPECIAL.lamps : SPECIAL.weather;
  if (d.recipe) return SPECIAL.factory;
  if (d.trucks) return SPECIAL.depot;
  return d.category === 'food' ? SPECIAL.food : SPECIAL.fun;
}

export const TAG_NAMES: Record<Tag, string> = {
  produce: 'fresh produce', meals: 'a proper meal', sweets: 'dessert', groceries: 'groceries', fashion: 'new clothes',
  games: 'arcade games', movies: 'a movie', sports: 'a game to watch', gambling: 'a night at the casino', nature: 'some greenery',
  coffee: 'decent coffee', nightlife: 'a drink with a view', music: 'live music', rides: 'a rollercoaster', fair: 'the fair',
  swim: 'a swim', skate: 'some skating', golf: 'a round of golf', baked: 'fresh bread', records: 'some new records', karts: 'a few laps', animals: 'the animals',
  juice: 'a cold juice', salad: 'a good salad', cats: 'a cuddle with a cat', pizza: 'a slice of pizza', seafood: 'some crab', ski: 'a day on the slopes', rally: 'a spin over the dunes',
};
export const ALL_TAGS = Object.keys(TAG_NAMES) as Tag[];

export interface Combo { id: string; a: string; b: string; name: string }
export const COMBOS: Combo[] = [
  { id: 'fresh', a: 'farm', b: 'stand', name: 'Farm Fresh' },
  { id: 'pie', a: 'treefarm', b: 'sweets', name: 'Pie on the Sill' },
  { id: 'date', a: 'diner', b: 'cinema', name: 'Dinner and a Movie' },
  { id: 'picnic', a: 'park', b: 'grocery', name: 'Picnic Supplies' },
  { id: 'sugar', a: 'arcade', b: 'sweets', name: 'Sugar Rush' },
  { id: 'dock', a: 'mill', b: 'warehouse', name: 'Loading Dock' },
  { id: 'runway', a: 'boutique', b: 'textile', name: 'Factory Outlet' },
  { id: 'soil', a: 'compost', b: 'mushroom', name: 'Circle of Life' },
  { id: 'strip', a: 'casino', b: 'diner', name: 'The Strip' },
  { id: 'catch', a: 'lake', b: 'diner', name: 'Catch of the Day' },
  { id: 'ticket', a: 'themepark', b: 'chocolatier', name: 'Golden Ticket' },
  { id: 'encore', a: 'concert', b: 'winebar', name: 'Encore' },
  { id: 'retail', a: 'cafe', b: 'department', name: 'Retail Therapy' },
  { id: 'beans', a: 'greenhouse', b: 'cafe', name: 'Bean to Cup' },
  { id: 'terroir', a: 'vineyard', b: 'winery', name: 'Estate Bottled' },
  { id: 'reef', a: 'aquarium', b: 'park', name: 'Nature Trail' },
  { id: 'halftime', a: 'sports', b: 'stand', name: 'Half-time Snacks' },
  { id: 'breakfast', a: 'motel', b: 'diner', name: 'Bed and Breakfast' },
  { id: 'nightcap', a: 'hotel', b: 'winebar', name: 'Nightcap' },
  { id: 'floss', a: 'fairground', b: 'sweets', name: 'Candy Floss' },
  { id: 'cone', a: 'pool', b: 'sweets', name: 'Ice Cream Weather' },
  { id: 'kickflip', a: 'skatepark', b: 'arcade', name: 'After School' },
  { id: 'bun', a: 'bakery', b: 'cafe', name: 'Coffee and a Bun' },
  { id: 'merch', a: 'records', b: 'concert', name: 'Merch Table' },
  { id: 'pit', a: 'karts', b: 'diner', name: 'Pit Stop' },
  { id: 'nineteenth', a: 'golf', b: 'winebar', name: 'Nineteenth Hole' },
  { id: 'dayout', a: 'zoo', b: 'park', name: 'Family Day Out' },
  { id: 'squeeze', a: 'treefarm', b: 'juice', name: 'Freshly Squeezed' },
  { id: 'crunch', a: 'sports', b: 'salad', name: 'Healthy Habits' },
  { id: 'birds', a: 'park', b: 'catcafe', name: 'Bird Watching' },
  { id: 'slices', a: 'arcade', b: 'pizza', name: 'Pizza Party' },
  { id: 'tinned', a: 'dock', b: 'cannery', name: 'Fresh off the Boat' },
  { id: 'dutyfree', a: 'cruise', b: 'boutique', name: 'Duty Free' },
];

export interface Fair { name: string; text: string; price: number; eat: number; fun: number; /** How many times more visitors come to town. */ draw: number }
export const FAIRS: Record<Season, Fair> = {
  spring: { name: 'Flower Show', text: 'Prize blooms and polite applause.', price: 14, eat: 15, fun: 60, draw: 1.25 },
  summer: { name: 'Country Fair', text: 'Rides, ribbons and a very large pig.', price: 26, eat: 35, fun: 90, draw: 1.5 },
  autumn: { name: 'Pumpkin Fair', text: 'Pie by the slice, as many as you like.', price: 20, eat: 80, fun: 55, draw: 1.3 },
  winter: { name: 'Winter Lights', text: 'Warm drinks under a thousand bulbs.', price: 18, eat: 40, fun: 70, draw: 1.35 },
};
export interface CampaignDef { id: string; name: string; text: string; /** Per day, in a small town. */ cost: number; draw: number; wallet?: number; /** Half of those who come want this kind of place first. */ wants?: Category; /** Agency level it takes. */ level: number }
/** Different campaigns multiply. The same one twice does nothing more. */
export const CAMPAIGNS: CampaignDef[] = [
  { id: 'flyers', name: 'Flyers', text: 'A few more of everyone.', cost: 60, draw: 1.15, level: 1 },
  { id: 'magazine', name: 'Food magazine', text: 'They come hungry, and ready to shop.', cost: 160, draw: 1.2, wants: 'food', level: 1 },
  { id: 'dayout', name: 'Family day out', text: 'They come for the fun.', cost: 160, draw: 1.2, wants: 'entertainment', level: 1 },
  { id: 'radio', name: 'Radio jingle', text: 'Many more people, and a tune nobody can forget.', cost: 420, draw: 1.35, level: 2 },
  { id: 'brochure', name: 'Travel brochure', text: 'A better-off crowd, with 40% more to spend.', cost: 420, draw: 1.1, wallet: 1.4, level: 2 },
  { id: 'tv', name: 'TV spot', text: 'Everyone has seen it. Everyone is coming.', cost: 1500, draw: 1.7, level: 3 },
];
export const CAMPAIGN: Record<string, CampaignDef> = Object.fromEntries(CAMPAIGNS.map((c) => [c.id, c]));

/** Seven trees of blueprints. */
export const BRANCHES = { homes: 'Homes', crops: 'Crops', goods: 'Goods', shops: 'Food and shops', fun: 'Fun', services: 'Services', tourism: 'Tourism' } as const;
export type Branch = keyof typeof BRANCHES;
export interface PlanDef {
  id: string; name: string; branch: Branch; text: string; unlock?: string[]; crop?: Good[]; transit?: TransitKind;
  /** The blueprint it grows out of. */
  after?: string;
  /** Lowest town level. */
  level?: number;
  /** Not chosen: every town starts with it, or gets it at its level. */
  free?: boolean;
  /** Comes with the first island that has this climate, or with the first of any kind. Until then nothing is said about it. */
  isle?: Climate | 'any';
}
/** Listed so that each one comes after the one it grows out of. Every structure is in exactly one. */
export const PLANS: PlanDef[] = [
  { id: 'homes', branch: 'homes', name: 'Four Walls', text: 'Somewhere to live.', unlock: ['house', 'apartment'], free: true },
  { id: 'highrise', branch: 'homes', after: 'homes', name: 'Going Up', text: 'Sixteen beds on one block.', unlock: ['highrise'], level: 5 },
  { id: 'villa', branch: 'homes', after: 'highrise', name: 'Good Address', text: 'High rent, and it lifts its neighbours.', unlock: ['villa'], level: 11 },
  { id: 'sky', branch: 'homes', after: 'highrise', name: 'Skyline', text: 'Forty-eight beds on one block.', unlock: ['skyscraper'], level: 13 },

  { id: 'farm', branch: 'crops', name: 'First Furrow', text: 'Strawberries and corn to begin with.', unlock: ['farm'], free: true },
  { id: 'pumpkin', branch: 'crops', after: 'farm', name: 'Prize Pumpkins', text: 'A slow, valuable crop for your farms.', crop: ['pumpkin'] },
  { id: 'melon', branch: 'crops', after: 'pumpkin', name: 'Melon Madness', text: 'Heavy harvests, and shops love them.', crop: ['melon'], level: 9 },
  { id: 'saffron', branch: 'crops', after: 'melon', name: 'Red Gold', text: 'Slow, and worth a fortune abroad.', crop: ['saffron'], level: 15 },
  { id: 'orange', branch: 'crops', after: 'farm', name: 'Orange You Glad', text: 'Sunny fruit for your tree farms.', crop: ['orange'], level: 3 },
  { id: 'avocado', branch: 'crops', after: 'orange', name: 'Holy Guacamole', text: 'Slow to ripen, but other towns pay well for it.', crop: ['avocado'], level: 7 },
  { id: 'banana', branch: 'crops', after: 'orange', name: 'Going Bananas', text: 'Cheap, cheerful and there are loads of them.', crop: ['banana'], level: 5 },
  { id: 'peach', branch: 'crops', after: 'avocado', name: 'Peachy Keen', text: 'Peaches and almonds. They are cousins, you know.', crop: ['peach', 'almond'], level: 9 },
  { id: 'maple', branch: 'crops', after: 'orange', name: 'Sticky Business', text: 'A tree crop that loves the snow.', crop: ['maple'], level: 10 },
  { id: 'wheat', branch: 'crops', after: 'farm', name: 'Amber Waves', text: 'Low price, enormous harvests.', crop: ['wheat'], level: 3 },
  { id: 'bakery', branch: 'crops', after: 'wheat', name: 'Daily Bread', text: 'Turns your wheat into something people queue for.', unlock: ['bakery'], level: 3 },
  { id: 'roots', branch: 'crops', after: 'wheat', name: 'Root Cellar', text: 'Potatoes grow even in snow, and carrots are quick.', crop: ['potato', 'carrot'], level: 4 },
  { id: 'rice', branch: 'crops', after: 'roots', name: 'Rainy Season', text: 'It grows fastest in the rain.', crop: ['rice'], level: 6 },

  { id: 'bog', branch: 'crops', name: 'Bog Standard', text: 'Cranberries. They only grow up north.', crop: ['cranberry'], isle: 'northern', free: true },
  { id: 'tropics', branch: 'crops', name: 'Island Time', text: 'Pineapples and coconuts. They only grow in the tropics.', crop: ['pineapple', 'coconut'], isle: 'tropical', free: true },

  { id: 'dates', branch: 'crops', name: 'Hot Date', text: 'Dates for your tree farms. They only grow in the desert.', crop: ['date'], isle: 'desert', free: true },

  { id: 'timber', branch: 'goods', name: 'Timber Trade', text: 'Your own lumber, which everything you build needs.', unlock: ['treefarm', 'mill'], level: 2, free: true },
  { id: 'fungi', branch: 'goods', name: 'Fun with Fungi', text: 'Compost speeds up crops.', unlock: ['mushroom', 'compost'] },
  { id: 'wool', branch: 'goods', name: 'Dyed in the Wool', text: 'Wool to clothes, and somewhere to sell them.', unlock: ['pasture', 'textile', 'boutique'] },
  { id: 'agave', branch: 'goods', after: 'wool', name: 'Desert Leather', text: 'Comes with agave seeds. Boutiques sell leather too.', unlock: ['leather'], crop: ['agave'] },
  { id: 'fishing', branch: 'goods', name: 'Gone Fishing', text: 'Boats for the coast, and a cannery for the catch.', unlock: ['dock', 'cannery'], level: 5 },
  { id: 'crabs', branch: 'goods', name: 'In a Pinch', text: 'Crab boats for cold water, and somewhere to eat what they catch.', unlock: ['crabber', 'crabshack'], isle: 'northern', free: true },
  { id: 'salt', branch: 'goods', name: 'Worth Its Salt', text: 'Salt from the sea, and a shop that turns it into taffy.', unlock: ['saltworks', 'taffy'], isle: 'desert', free: true },
  { id: 'port', branch: 'goods', name: 'Ship Shape', text: 'Goods for your other islands.', unlock: ['port'], isle: 'any', free: true },
  { id: 'mining', branch: 'goods', after: 'fishing', name: 'Can You Dig It', text: 'A mine beside a mountain, and something silly to carve.', unlock: ['mine', 'gnomery'], level: 8 },
  { id: 'copper', branch: 'goods', name: 'Heavy Metal', text: 'Copper from under a volcano, hammered into pots.', unlock: ['smith'], isle: 'volcanic', free: true },
  { id: 'department', branch: 'goods', after: 'agave', name: 'Five Floors Up', text: 'Sells clothes and leather to a crowd.', unlock: ['department'], level: 14 },

  { id: 'stand', branch: 'shops', name: 'Fresh Today', text: 'Sells what your farms grow.', unlock: ['stand'], free: true },
  { id: 'sweets', branch: 'shops', after: 'stand', name: 'Sweet Tooth', text: 'Turns fruit into money.', unlock: ['sweets'] },
  { id: 'juice', branch: 'shops', after: 'stand', name: 'Main Squeeze', text: 'A quick stop for fruit and carrots.', unlock: ['juice'], level: 3 },
  { id: 'coffee', branch: 'shops', after: 'sweets', name: 'Flat White', text: 'Comes with coffee to grow under glass.', unlock: ['greenhouse', 'cafe'], crop: ['coffee'], level: 12 },
  { id: 'cats', branch: 'shops', after: 'coffee', name: 'Nine Lives', text: 'Coffee, with company.', unlock: ['catcafe'], level: 13 },
  { id: 'cocoa', branch: 'shops', after: 'coffee', name: 'Bean Counter', text: 'Comes with cocoa for your greenhouses.', unlock: ['chocolatier'], crop: ['cocoa'], level: 14 },
  { id: 'diner', branch: 'shops', name: 'Table for Two', text: 'Sit-down meals from any produce.', unlock: ['diner'], free: true },
  { id: 'salad', branch: 'shops', after: 'diner', name: 'Crunch Time', text: 'A light lunch, straight from the farm.', unlock: ['salad'], level: 4 },
  { id: 'pizza', branch: 'shops', after: 'diner', name: 'Slice of Life', text: 'Comes with olives for your tree farms.', unlock: ['pizza'], crop: ['olive'], level: 6 },
  { id: 'grocery', branch: 'shops', after: 'diner', name: 'Aisle Five', text: 'Feeds a big town cheaply.', unlock: ['grocery'] },
  { id: 'wine', branch: 'shops', after: 'grocery', name: 'Fine Vintage', text: 'From the vine to a glass with a view.', unlock: ['vineyard', 'winery', 'winebar'], crop: ['grape'], level: 15 },

  { id: 'gems', branch: 'shops', name: 'Rock Stars', text: 'Somewhere to sell what sparkles.', unlock: ['jeweler'], isle: 'volcanic', free: true },

  { id: 'arcade', branch: 'fun', name: 'Insert Coin', text: 'Bleeps, bloops, pocket change.', unlock: ['arcade'], free: true },
  { id: 'cinema', branch: 'fun', after: 'arcade', name: 'Now Showing', text: 'Draws an evening crowd.', unlock: ['cinema'] },
  { id: 'concert', branch: 'fun', after: 'cinema', name: 'Standing Ovation', text: 'Eighty seats a night.', unlock: ['concert'], level: 16 },
  { id: 'sports', branch: 'fun', after: 'arcade', name: 'Home Team', text: 'Huge crowds.', unlock: ['sports'], level: 6 },
  { id: 'theme', branch: 'fun', after: 'sports', name: 'Hold On Tight', text: 'The biggest draw there is.', unlock: ['themepark'], level: 18 },
  { id: 'putt', branch: 'fun', after: 'arcade', name: 'Mind the Windmill', text: 'Small, cheerful and closed in winter.', unlock: ['putt'], level: 4 },
  { id: 'karts', branch: 'fun', after: 'putt', name: 'Full Throttle', text: 'Fast, loud and closed in winter.', unlock: ['karts'], level: 8 },
  { id: 'golf', branch: 'fun', after: 'putt', name: 'Fore!', text: 'A few rich guests at a time, and lovely to live beside.', unlock: ['golf'], level: 14 },
  { id: 'records', branch: 'fun', after: 'arcade', name: 'Side B', text: 'Small, and good company for live music.', unlock: ['records'], level: 5 },
  { id: 'casino', branch: 'fun', after: 'arcade', name: 'High Stakes', text: 'Very profitable, poor neighbour.', unlock: ['casino'], level: 7 },
  { id: 'park', branch: 'fun', name: 'Green Space', text: 'Free, and good for the neighbours.', unlock: ['park'], free: true },
  { id: 'statue', branch: 'fun', after: 'park', name: 'Cast in Bronze', text: 'Makes everything around it look better.', unlock: ['statue'], level: 6 },
  { id: 'monument', branch: 'fun', after: 'statue', name: 'Wonder of the World', text: 'Costs a fortune, and brings the world to see it.', unlock: ['monument'], level: 22 },
  { id: 'skate', branch: 'fun', after: 'park', name: 'Drop In', text: 'Free fun, but not in winter.', unlock: ['skatepark'], level: 3 },
  { id: 'pool', branch: 'fun', after: 'park', name: 'Making a Splash', text: 'Makes little money, but a swim cheers people up for days.', unlock: ['pool'], level: 5 },
  { id: 'lake', branch: 'fun', after: 'park', name: 'Still Waters', text: 'Swim, skate or fish.', unlock: ['lake'], level: 3, free: true },
  { id: 'zoo', branch: 'fun', after: 'lake', name: 'Feeding Time', text: 'A big day out, but not in winter.', unlock: ['zoo'], level: 17 },
  { id: 'aquarium', branch: 'fun', after: 'lake', name: 'Deep Blue', text: 'A paying crowd and a pretty neighbour.', unlock: ['aquarium'], level: 13 },

  { id: 'warehouse', branch: 'services', name: 'On the Road', text: 'Trucks and shelves.', unlock: ['warehouse'], free: true },
  { id: 'depot', branch: 'services', after: 'warehouse', name: 'Big Logistics', text: 'Nine trucks and huge shelves.', unlock: ['depot'], level: 11 },
  { id: 'buses', branch: 'services', after: 'warehouse', name: 'Next Stop', text: 'Lay out your own bus lines.', transit: 'bus', level: 9 },
  { id: 'subway', branch: 'services', after: 'buses', name: 'Mind the Gap', text: 'Fast trains under everything. It costs a fortune to dig.', transit: 'subway', level: 19 },
  { id: 'crew', branch: 'services', name: 'Hard Hats', text: 'More sites at once, built faster.', unlock: ['builders'], level: 4, free: true },
  { id: 'fire', branch: 'services', name: 'Hook and Ladder', text: 'On call day and night.', unlock: ['fire'], level: 4, free: true },
  { id: 'dump', branch: 'services', name: 'Out of Sight', text: 'Keeps the streets clean.', unlock: ['dump'], level: 5, free: true },
  { id: 'water', branch: 'services', after: 'dump', name: 'On Tap', text: 'Clean water makes residents happier.', unlock: ['water'], level: 13 },
  { id: 'solar', branch: 'services', name: 'Bright Idea', text: 'Money from sunshine, with nobody to pay.', unlock: ['solar'], level: 9 },
  { id: 'wind', branch: 'services', after: 'solar', name: 'Second Wind', text: 'Money from bad weather.', unlock: ['wind'], level: 12 },

  { id: 'suntower', branch: 'services', name: 'Smoke and Mirrors', text: 'More power than any solar farm, minus the smoke.', unlock: ['suntower'], isle: 'desert', free: true },

  { id: 'motel', branch: 'tourism', name: 'Room for the Night', text: 'Visitors stay over and spend again the next day.', unlock: ['motel'], level: 4 },
  { id: 'hotel', branch: 'tourism', after: 'motel', name: 'Ring for Service', text: 'Fifty rooms for people with money.', unlock: ['hotel'], level: 12 },
  { id: 'agency', branch: 'tourism', name: 'Spread the Word', text: 'Pay for campaigns, from flyers to a TV spot.', unlock: ['agency'], level: 6 },
  { id: 'fair', branch: 'tourism', name: 'All the Fun', text: 'A different fair every season.', unlock: ['fairground'], level: 7 },
  { id: 'station', branch: 'tourism', name: 'All Aboard', text: 'Trains bring visitors and bigger orders.', unlock: ['station'], level: 10 },
  { id: 'cruise', branch: 'tourism', after: 'station', name: 'Ship Ahoy', text: 'A shipload of visitors at a time. One to a town.', unlock: ['cruise'], level: 15 },
  { id: 'resort', branch: 'tourism', name: 'Do Not Disturb', text: 'A resort on the beach, if the beach is tropical.', unlock: ['resort'], isle: 'tropical', free: true },
  { id: 'ski', branch: 'tourism', name: 'All Downhill', text: 'A ski lodge, if you have a mountain and a long winter.', unlock: ['skilodge'], isle: 'northern', free: true },
  { id: 'rally', branch: 'tourism', name: 'Sand in Everything', text: 'Buggies, if you have a dune to drive them off.', unlock: ['rally'], isle: 'desert', free: true },
  { id: 'springs', branch: 'tourism', name: 'In Hot Water', text: 'A long soak beside a volcano.', unlock: ['springs'], isle: 'volcanic', free: true },
  { id: 'airport', branch: 'tourism', after: 'station', name: 'Cleared for Landing', text: 'Flights full of big spenders. One to a town.', unlock: ['airport'], level: 20 },
];
export const PLAN: Record<string, PlanDef> = Object.fromEntries(PLANS.map((p) => [p.id, p]));

export interface CardDef {
  id: string; name: string; kind: 'perk' | 'notable' | 'money'; text: string; mods: Partial<Record<ModKey, number>>; person?: string;
  /** How much of the pack's worth it pays: somewhere from low to high, at once or spread over some days. */
  cash?: { low: number; high: number; days?: number };
}
/** What each perk changes, for showing totals. */
export const MOD_NAMES: Record<ModKey, string> = {
  growth: 'Crop growth', yield: 'Harvest size', build: 'Building speed', walk: 'Walking speed', truck: 'Truck loads', arrivals: 'Visitors', wallet: "Visitors' money",
  sale: 'Shop and ticket prices', export: 'Export prices', happy: 'Resident happiness', land: 'Land prices',
  fire: 'Fires', litter: 'Litter', upkeep: 'Running costs', luck: 'Money cards',
};
/** Multipliers, except happy, which is added. A town can hold many copies of a perk, but there is only one of each person. */
export const CARDS: CardDef[] = [
  { id: 'p-growth', kind: 'perk', name: 'Green Thumb', text: 'Crops grow 20% faster.', mods: { growth: 1.2 } },
  { id: 'p-yield', kind: 'perk', name: 'Bumper Crop', text: 'Harvests are 20% bigger.', mods: { yield: 1.2 } },
  { id: 'p-walk', kind: 'perk', name: 'Comfy Shoes', text: 'Everyone walks 25% faster.', mods: { walk: 1.25 } },
  { id: 'p-truck', kind: 'perk', name: 'Bigger Trucks', text: 'Trucks carry 50% more.', mods: { truck: 1.5 } },
  { id: 'p-billboard', kind: 'perk', name: 'Highway Billboard', text: '25% more visitors.', mods: { arrivals: 1.25 } },
  { id: 'p-wallet', kind: 'perk', name: 'Upmarket Crowd', text: 'Visitors bring 20% more money.', mods: { wallet: 1.2 } },
  { id: 'p-export', kind: 'perk', name: 'Trade Winds', text: 'Exports pay 20% more.', mods: { export: 1.2 } },
  { id: 'p-happy', kind: 'perk', name: 'Block Parties', text: 'Every resident is a little happier.', mods: { happy: 6 } },
  { id: 'p-land', kind: 'perk', name: 'Friendly Surveyor', text: 'Land costs 40% less.', mods: { land: 0.6 } },
  { id: 'n-mayor', kind: 'notable', name: 'Mayor Pudding', person: 'Mayor Pudding', text: 'Shakes every hand. Residents are happier.', mods: { happy: 5 } },
  { id: 'n-farmer', kind: 'notable', name: 'Old Greta', person: 'Old Greta', text: 'Talks to plants. They listen: 15% faster growth.', mods: { growth: 1.15 } },
  { id: 'n-chef', kind: 'notable', name: 'Chef Marzipan', person: 'Chef Marzipan', text: 'Food and fun sell for 10% more.', mods: { sale: 1.1 } },
  { id: 'n-dj', kind: 'notable', name: 'DJ Gravel', person: 'DJ Gravel', text: 'People travel to hear it: 15% more visitors.', mods: { arrivals: 1.15 } },
  { id: 'n-foreman', kind: 'notable', name: 'Two-Hammers Lou', person: 'Two-Hammers Lou', text: 'Building goes 40% faster.', mods: { build: 1.4 } },
  { id: 'n-bees', kind: 'notable', name: 'Auntie Bumble', person: 'Auntie Bumble', text: 'Brings forty hives and no spare veils. Harvests are 15% bigger.', mods: { yield: 1.15 } },
  { id: 'n-coach', kind: 'notable', name: 'Coach Whistle', person: 'Coach Whistle', text: 'Nobody dawdles any more. Everyone walks 15% faster.', mods: { walk: 1.15 } },
  { id: 'n-trucker', kind: 'notable', name: 'Big Rig Mabel', person: 'Big Rig Mabel', text: 'Can fit anything in anything. Trucks carry 25% more.', mods: { truck: 1.25 } },
  { id: 'n-duchess', kind: 'notable', name: 'Duchess of Crumb', person: 'Duchess of Crumb', text: 'Has wealthy friends to stay. Visitors bring 15% more money.', mods: { wallet: 1.15 } },
  { id: 'n-captain', kind: 'notable', name: 'Captain Barnacle', person: 'Captain Barnacle', text: 'Knows every port. Exports pay 15% more.', mods: { export: 1.15 } },
  { id: 'n-maps', kind: 'notable', name: 'Professor Contour', person: 'Professor Contour', text: 'Has drawn the forest twice. Land costs 20% less.', mods: { land: 0.8 } },
  { id: 'n-chief', kind: 'notable', name: 'Chief Ember', person: 'Chief Ember', text: 'Checks every toaster in town. Half as many fires.', mods: { fire: 0.5 } },
  { id: 'n-broom', kind: 'notable', name: 'Dusty Broom', person: 'Dusty Broom', text: 'Up before the birds. Litter builds up 30% slower.', mods: { litter: 0.7 } },
  { id: 'n-tools', kind: 'notable', name: 'Nana Spanner', person: 'Nana Spanner', text: 'Mends it before it breaks. Buildings cost 20% less to run.', mods: { upkeep: 0.8 } },
  { id: 'n-opera', kind: 'notable', name: 'Madame Encore', person: 'Madame Encore', text: 'Sings with the windows open. Happier residents and 8% more visitors.', mods: { happy: 3, arrivals: 1.08 } },
  { id: 'n-clover', kind: 'notable', name: 'Lucky Clover', person: 'Lucky Clover', text: 'Finds coins everywhere. Money cards are worth 50% more.', mods: { luck: 1.5 } },
  { id: 'm-grant', kind: 'money', name: 'County Grant', text: 'Money right away.', mods: {}, cash: { low: 1, high: 1 } },
  { id: 'm-sponsor', kind: 'money', name: 'Local Sponsor', text: 'More money, a little each night.', mods: {}, cash: { low: 1.6, high: 1.6, days: 8 } },
  { id: 'm-envelope', kind: 'money', name: 'Sealed Envelope', text: 'It could be a lot, or not.', mods: {}, cash: { low: 0.5, high: 2 } },
];
export const CARD: Record<string, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export type Metric = 'pop' | 'built' | 'visitors' | 'sales' | 'exports' | 'deliveries' | 'rating' | 'harvests';
export interface Milestone { metric: Metric; target: number; text: string; cash: number }
/** Worked through in order. After the last one, milestones are generated. */
export const MILESTONES: Milestone[] = [
  { metric: 'built', target: 1, text: 'Build something', cash: 200 },
  { metric: 'harvests', target: 1, text: 'Bring in the first harvest', cash: 200 },
  { metric: 'deliveries', target: 1, text: 'Complete a truck delivery', cash: 300 },
  { metric: 'sales', target: 300, text: "Earn $300 in sales", cash: 300 },
  { metric: 'pop', target: 10, text: 'Reach 10 residents', cash: 300 },
  { metric: 'visitors', target: 60, text: 'Welcome 60 visitors', cash: 300 },
  { metric: 'pop', target: 16, text: 'Reach 16 residents', cash: 400 },
  { metric: 'exports', target: 1500, text: 'Export $1,500 of goods', cash: 400 },
  { metric: 'built', target: 12, text: 'Build 12 structures', cash: 500 },
  { metric: 'pop', target: 25, text: 'Reach 25 residents', cash: 600 },
  { metric: 'rating', target: 70, text: 'Reach a town rating of 70', cash: 600 },
  { metric: 'sales', target: 15000, text: 'Earn $15,000 in sales', cash: 800 },
  { metric: 'pop', target: 40, text: 'Reach 40 residents', cash: 1000 },
  { metric: 'visitors', target: 800, text: 'Welcome 800 visitors', cash: 1000 },
];

/** Structures that come with a level by themselves. */
export const LEVEL_UNLOCKS: Record<number, string[]> = {};
for (const p of PLANS) if (p.free && p.level) (LEVEL_UNLOCKS[p.level] ??= []).push(...p.unlock!);

export interface District { id: string; name: string; dc: number; dr: number; /** Any one of these must be bought first. */ needs: string[]; /** Where it is, on an island whose districts aren't all the same size. The far ends are not included. */ area?: { c0: number; c1: number; r0: number; r1: number } }
/** Position in whole districts from Old Town. The west side is the road out of town. */
export const DISTRICTS: District[] = [
  { id: 'north', name: 'North', dc: 0, dr: -1, needs: ['home'] },
  { id: 'northeast', name: 'Northeast', dc: 1, dr: -1, needs: ['north', 'east'] },
  { id: 'home', name: 'Old Town', dc: 0, dr: 0, needs: [] },
  { id: 'east', name: 'East', dc: 1, dr: 0, needs: ['home'] },
  { id: 'south', name: 'South', dc: 0, dr: 1, needs: ['home'] },
  { id: 'southeast', name: 'Southeast', dc: 1, dr: 1, needs: ['south', 'east'] },
];
/** A piece of land with sea all round it, for one town. A district that reaches past its edge is cut off there, so a small island can be part of one. */
export interface Island {
  c0: number; r0: number; cols: number; rows: number;
  /** Which of those blocks are land, one line for each row, if it isn't a rectangle. Every other character than # is sea. There must be no bays narrower than three blocks. */
  shape?: string[];
  /** Those that need nothing bought first belong to the town from the start. */
  districts: District[];
  /** Blocks developed at the start. Both ends are included. */
  start: { c0: number; c1: number; r0: number; r1: number };
  /** How big its districts are, if not the usual size. */
  plot?: { cols: number; rows: number };
  /** Where people and goods arrive, at a corner on the west or south coast. */
  gate: { x: number; y: number };
  climate: Climate;
  /** People arrive by boat here, rather than over a bridge. */
  pier?: boolean;
  /** The lakes and mountains on it, where they aren't left to chance. */
  wild?: Landform[];
  /** Blueprints it brings along, besides those for its climate. */
  brings?: string[];
  /** What it is called on the chart, and what buying it costs. The first island isn't for sale. */
  name?: string; about?: string; price?: number;
}
/** A town's save says which of these it is on. Never change the size of one that is in use without moving the towns already there. */
export const ISLANDS: Record<string, Island> = {
  home: { ...WORLD, districts: DISTRICTS, start: { c0: 0, c1: 4, r0: 1, r1: 4 }, gate: { x: 0, y: 3 }, climate: 'mild' },
  tropical: {
    c0: 0, r0: -1, cols: 7, rows: 8, shape: ['.#####.', ...Array(6).fill('#######'), '.#####.'], districts: [{ id: 'home', name: 'Old Town', dc: 0, dr: 0, needs: [], area: { c0: 0, c1: 7, r0: -1, r1: 7 } }],
    start: { c0: 0, c1: 2, r0: 1, r1: 3 }, gate: { x: 0, y: 2 },
    climate: 'tropical', pier: true, name: 'Coconut Cay', about: 'Warm all year, with a beach on every side.', price: 150000,
  },
  volcanic: {
    c0: 0, r0: 0, cols: 10, rows: 6, districts: [{ id: 'home', name: 'Old Town', dc: 0, dr: 0, needs: [] }], start: { c0: 0, c1: 2, r0: 1, r1: 3 }, gate: { x: 0, y: 2 },
    climate: 'volcanic', pier: true, name: 'Ember Isle', about: "A real volcano! It hasn't gone off in ages. Probably fine.", price: 400000, brings: ['mining', 'roots'],
    wild: [{ kind: 'volcano', name: 'Grumbling Greta', cells: [[4, 2], [5, 2], [4, 3], [5, 3]].map(([c, r]) => (r - WORLD.r0) * WORLD.cols + c - WORLD.c0) }],
  },
  // The biggest. Its pier points south, towards the first island, and the town starts in the middle with a district to buy on either side.
  northern: {
    c0: 0, r0: 0, cols: 18, rows: 8, plot: { cols: 6, rows: 8 }, start: { c0: 8, c1: 10, r0: 5, r1: 7 }, gate: { x: 9, y: 8 },
    districts: [{ id: 'home', name: 'Old Town', dc: 1, dr: 0, needs: [] }, { id: 'west', name: 'West End', dc: 0, dr: 0, needs: ['home'] }, { id: 'east', name: 'East End', dc: 2, dr: 0, needs: ['home'] }],
    climate: 'northern', pier: true, name: 'Winterwick', about: 'Enormous, and winter lasts half the year. Bring spare socks.', price: 750000, brings: ['roots'],
  },
  // Taller than wide, with broad shoulders, a horn in the east and a cape in the south. Its pier points west, towards the first island.
  desert: {
    c0: 0, r0: -4, cols: 12, rows: 13, start: { c0: 0, c1: 2, r0: -1, r1: 1 }, gate: { x: 0, y: 0 },
    shape: [
      '..#######...',
      '.##########.',
      '###########.',
      '###########.',
      '############',
      '############',
      '.###########',
      '....########',
      '....#######.',
      '....#######.',
      '....######..',
      '.....#####..',
      '.....####...',
    ],
    districts: [
      { id: 'home', name: 'Old Town', dc: 0, dr: 0, needs: [], area: { c0: 0, c1: 6, r0: -4, r1: 3 } },
      { id: 'east', name: 'Horn', dc: 1, dr: 0, needs: ['home'], area: { c0: 6, c1: 12, r0: -4, r1: 3 } },
      { id: 'south', name: 'Cape', dc: 0, dr: 1, needs: ['home', 'east'], area: { c0: 4, c1: 12, r0: 3, r1: 9 } },
    ],
    climate: 'desert', pier: true, name: 'Dunesland', about: "Hot, dry and mostly sand. You'll be finding it in your shoes for years.", price: 600000, brings: ['agave', 'water'],
  },
};

export const FIRST_NAMES = 'Ada Bo Cleo Dov Edie Fitz Gus Hana Ines Jory Kit Lark Milo Nell Otis Pia Quill Rosa Sol Tam Uma Vic Wren Xan Yuki Zed Bea Cal Dot Emi Flo Gil Huck Ivy Jun Koa Lou Mab Ned Opal Pip Remy Sage Teo Ursa Vera Walt Yara Zola Ash Birdie Cosmo Dune'.split(' ');
export const LAST_NAMES = 'Applewhite Barrow Crumb Dapple Elmsworth Finch Gravel Hollis Inkwell Juniper Kettle Lumley Mossop Nettles Oakes Pocket Quimby Rook Sprocket Thistle Underhill Vole Wick Yarrow Zimmer Button Cobble Dumpling Fennel Goose Hatch Marrow Pickle Tumble Plum Biscuit'.split(' ');
/** Enough for every road on the biggest map. None is also a resident's surname. */
export const ROAD_NAMES = 'Maple Clover Bramble Foxglove Lantern Teapot Marigold Cider Buttermilk Pebble Willow Magpie Copper Orchard Sparrow Nutmeg Chestnut Lavender Harbor Gable Acorn Bluebell Hopscotch Tinker Rosehip Cinder Meadow Heron Sorrel Velvet Treacle Dandelion Sycamore Windmill Gingham Mulberry Kestrel Pepper Sundial Starling Cobbler Primrose Honeycomb Walnut Bellflower'.split(' ');
/** Enough for every lake and mountain a map can have. */
export const LAKE_NAMES = 'Loon Lake,Lake Dibble,Lake Wobbegong,Mirror Lake,Soggy Bottom,Duckweed Pond,Lake Gurgle,Lake Tiddler,Teaspoon Lake,Otter Lake,Lake Plop,Moonpuddle,Lake Hush,Big Splash'.split(',');
export const MOUNTAIN_NAMES = 'Mount Crumpet,Mount Biggish,The Old Molar,Mount Grumble,Nosebleed Peak,Mount Wheeze,Bald Gerald,Mount Meringue,Goat Hill,Mount Pudding,Sleepy Giant,Mount Oof,The Pointy One,Mount Maybe'.split(',');
/** What lakes and dunes are called in a desert. */
export const OASIS_NAMES = 'The Last Drop,Camel Cove,Mirage Lake,Puddle of Hope,Thirsty Pool,The Good Puddle'.split(',');
export const DUNE_NAMES = 'Big Sandy,The Sneaky One,Mount Sift,Old Slidey,The Long Nap,Grit Hill,Sir Sandsalot,The Hourglass,Sand in My Shoe,Dusty Dave,The Shifter,Lumpy Ridge'.split(',');
export const FOREIGN_TOWNS = ['Oakvale', 'Port Mallow', 'Grimsby Flats', 'New Turnip', 'Saltmarsh', 'Lower Wobble', 'Fennimore'];
export const FESTIVALS = { spring: 'Blossom Fair', summer: 'Lantern Night', autumn: 'Harvest Festival', winter: 'Frost Market' };
