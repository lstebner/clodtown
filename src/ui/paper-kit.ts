/** The papercraft look: colours, cut-out drawings, the two paper materials, and a builder that folds card into models.
    Units: a block is PITCH wide, and y is up. Nothing here knows about the town. */
import { cowCell, paintCow, type CowView } from './Cow';
import { NOTABLE_IDS, notablePieces } from './notables';
import * as T from 'three';
import { PITCH } from './paper-size';

export const PAPER = {
  brick: '#dd7a5c', cream: '#f6e8c8', red: '#c9544a', blue: '#5b90b8', teal: '#5bb3a4', wood: '#c19a6b', barn: '#cf5a48', metal: '#b8c7d1',
  plum: '#9674b0', white: '#fdfaf1', soil: '#a97c58', dark: '#4a4c60', yellow: '#f3c553', sand: '#f3e3b6', orange: '#ee8d3c', green: '#4f9768',
  leaf: '#6fb562', pink: '#eaa0ae', navy: '#40527f', sage: '#a8c3a0', peach: '#f0b48a', slate: '#7f8ba0', glass: '#a9d5e2', walk: '#efe6d2', road: '#7d8191', kraft: '#cda67a',
};
export type Colour = string;
export const tint = (hex: string, k: number) => {
  const c = new T.Color(hex), o = { h: 0, s: 0, l: 0 };
  c.getHSL(o);
  return `#${c.setHSL(o.h, o.s, Math.min(1, Math.max(0, o.l + k))).getHexString()}`;
};
/** Repeatable randomness, so a model always folds the same way. */
export function dice(seed: number) {
  let n = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}

// ---- cut-outs: every drawing in the game, on one sheet
type Path = Path2D;
type Layer = [Colour, (p: Path) => void];
export interface Cell { u: number; v: number; w: number; h: number; /** Width over height. */ ratio: number }
/** The sheet of cut-outs. Any phone that can run the game can take one this tall. */
const WIDE = 2048, TALL = 3072;
/** Notable people to a row on the sheet. */
export const STAR_ROW = 8;
const blobs = (list: [number, number, number][]) => (p: Path) => { for (const [x, y, r] of list) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); } };
const oval = (x: number, y: number, a: number, b: number, turn = 0) => (p: Path) => { p.moveTo(x + a * Math.cos(turn), y + a * Math.sin(turn)); p.ellipse(x, y, a, b, turn, 0, 7); };
const poly = (...q: number[]) => (p: Path) => { for (let i = 0; i < q.length; i += 2) p[i ? 'lineTo' : 'moveTo'](q[i], q[i + 1]); p.closePath(); };
const rects = (...q: number[]) => (p: Path) => { for (let i = 0; i < q.length; i += 4) p.rect(q[i], q[i + 1], q[i + 2], q[i + 3]); };
const all = (...f: ((p: Path) => void)[]) => (p: Path) => { for (const g of f) g(p); };
const LEAVES = ['#8fce74', '#6fb562', '#efa04c', '#e8eff0'], LEAVES2 = ['#f3b6c6', '#93c95f', '#dd7146', '#dfe9ec'], NEEDLES = ['#5aa06f', '#4f9768', '#4a8a63', '#8fb7a5'];

function drawTree(leaf: string, bare: boolean): Layer[] {
  const crown: [number, number, number][] = [[70, 48, 38], [38, 82, 31], [102, 82, 31], [70, 94, 34]];
  if (bare) return [['#a87b50', all(rects(64, 60, 13, 124), poly(66, 120, 30, 70, 38, 66, 74, 106), poly(70, 100, 108, 54, 114, 60, 76, 112), poly(66, 80, 52, 34, 60, 32, 76, 78))], [leaf, blobs([[34, 64, 13], [112, 54, 14], [56, 28, 13], [84, 62, 9]])]];
  return [['#a87b50', rects(63, 110, 15, 74)], [leaf, blobs(crown)], [tint(leaf, 0.07), blobs([[60, 40, 18], [36, 76, 13], [88, 74, 15]])]];
}
const palm = (way: number): Layer[] => { const x = (n: number) => 70 + way * n; return [['#b08f5e', poly(x(-10), 186, x(8), 186, x(13), 62, x(3), 62)], ['#4f9f5a', all(oval(x(-20), 62, 34, 9, -0.5 * way), oval(x(38), 60, 34, 9, 0.5 * way), oval(x(-20), 40, 34, 9, 0.3 * way), oval(x(38), 40, 34, 9, -0.3 * way))], ['#6cbd6a', all(oval(x(-6), 76, 9, 26, 0.45 * way), oval(x(26), 76, 9, 26, -0.45 * way), oval(x(8), 30, 9, 26))], ['#7a4e2d', blobs([[x(2), 64, 7], [x(15), 66, 7]])]]; };
const pine = (c: string): Layer[] => [['#8d6440', rects(63, 150, 14, 36)], [c, all(poly(70, 8, 108, 76, 32, 76), poly(70, 44, 118, 120, 22, 120), poly(70, 84, 128, 162, 12, 162))], [tint(c, 0.07), poly(70, 8, 70, 76, 32, 76)]];
const HAIR = ['#4a2f27', '#e0b05a', '#2a2430', '#b5532f'], SKIN = ['#f2c39b', '#f6d1ae', '#8a5a3c', '#c98d62'];
function drawPerson(shirt: string, look: number, visitor: boolean, back = false): Layer[] {
  const out: Layer[] = [['#4a4c60', rects(20, 64, 9, 25, 34, 64, 9, 25)], [shirt, poly(22, 38, 41, 38, 49, 71, 14, 71)]];
  // From behind there is only hair, and visitors carry a rucksack.
  if (back) out.push(...(visitor ? [[tint(shirt, -0.12), rects(23, 43, 17, 20)] as Layer] : []), [SKIN[look], rects(27, 34, 9, 7)], [HAIR[look], blobs([[31.5, 23, 17], [31.5, 27, 14]])]);
  else out.push([HAIR[look], blobs([[31.5, 23, 17]])], [SKIN[look], blobs([[31.5, 27, 13]])], ['#33283a', blobs([[27, 27, 1.8], [36, 27, 1.8]])]);
  if (visitor) out.push(['#f7ecd0', all(oval(31.5, 15, 21, 4.5), rects(21, 4, 21, 11))], [tint(shirt, -0.08), rects(21, 11, 21, 4)]);
  return out;
}
const leafy = (c: string) => all(oval(22, 104, 19, 11, 0.5), oval(74, 104, 19, 11, -0.5), oval(48, 96, 13, 20));
const bush = (leaf: string, fruit: string, r = 8): Layer[] => [[leaf, blobs([[48, 86, 30], [24, 104, 20], [72, 104, 20]])], [fruit, blobs([[36, 78, r], [60, 84, r], [46, 102, r], [24, 104, r], [74, 106, r]])]];
const ground = (leaf: string, fruit: string): Layer[] => [[leaf, leafy(leaf)], [fruit, oval(48, 110, 30, 21)], [tint(fruit, -0.07), oval(48, 110, 11, 20)], ['#5d8a45', rects(44, 82, 7, 12)]];
const stalk = (stem: string, head: string, w: number): Layer[] => [[stem, all(rects(45, 30, 7, 102), poly(48, 112, 12, 62, 20, 58, 48, 92), poly(48, 96, 84, 48, 78, 44, 48, 78))], [head, oval(48, 32, w, 26)]];
const tuft = (stem: string, head: string): Layer[] => [[stem, rects(16, 50, 5, 82, 32, 34, 5, 98, 48, 44, 5, 88, 64, 34, 5, 98, 78, 52, 5, 80)], [head, all(oval(18, 44, 8, 18), oval(34, 28, 8, 18), oval(50, 38, 8, 18), oval(66, 28, 8, 18), oval(80, 46, 8, 18))]];
const orchard = (leaf: string, fruit: string): Layer[] => [['#a87b50', rects(43, 84, 10, 48)], [leaf, blobs([[48, 48, 30], [26, 66, 20], [70, 66, 20]])], [fruit, blobs([[36, 44, 6], [58, 38, 6], [50, 62, 6], [26, 68, 6], [72, 68, 6]])]];
/** What each crop looks like when it is ready. Drawn 96 wide and 134 high. */
const CROPS: Record<string, Layer[]> = {
  strawberry: bush('#7fbf62', '#e2455a', 7), corn: stalk('#7fb558', '#f4cf4d', 12), pumpkin: ground('#7fb558', '#ee8a34'), melon: ground('#8cc46a', '#5fa356'),
  agave: [['#6fae93', all(poly(48, 132, 6, 60, 40, 118), poly(48, 132, 28, 34, 50, 118), poly(48, 132, 48, 22, 60, 118), poly(48, 132, 72, 34, 62, 120), poly(48, 132, 92, 60, 60, 124))]],
  apple: orchard('#7cbc63', '#d8404c'), coffee: orchard('#5c9a5b', '#8a4b2c'), cocoa: orchard('#6aa458', '#b0602f'),
  orange: orchard('#6fb45c', '#f6982a'), avocado: orchard('#93c76f', '#41602f'), peach: orchard('#8cc470', '#ff9a78'), olive: orchard('#a9b98f', '#4c4660'),
  // Almonds are all blossom, and maples have a bucket for the sap.
  almond: orchard('#f4c6d2', '#fffdf5'), maple: [['#8d6440', rects(43, 84, 10, 48)], ['#df6531', blobs([[48, 46, 30], [26, 66, 20], [70, 66, 20]])], ['#f2a441', blobs([[38, 36, 10], [64, 52, 9], [26, 68, 8], [50, 66, 7]])], ['#aeb6c6', poly(51, 100, 69, 100, 66, 118, 54, 118)]],
  banana: [['#a98a58', poly(42, 132, 55, 132, 52, 48, 46, 48)], ['#5fae50', all(oval(27, 54, 25, 8, -0.55), oval(71, 54, 25, 8, 0.55), oval(28, 33, 25, 8, 0.4), oval(70, 33, 25, 8, -0.4), oval(49, 24, 8, 20))], ['#f7d046', all(oval(39, 70, 5, 11, 0.3), oval(49, 74, 5, 12), oval(59, 70, 5, 11, -0.3))]],
  pineapple: [['#5fa356', all(poly(48, 84, 22, 40, 40, 62), poly(48, 84, 48, 26, 58, 64), poly(48, 84, 76, 40, 58, 66), poly(46, 128, 8, 92, 30, 128), poly(50, 128, 90, 92, 68, 128))], ['#f0aa28', oval(48, 102, 18, 25)], ['#c97c12', all(oval(41, 92, 2.5, 3.5), oval(55, 92, 2.5, 3.5), oval(48, 102, 2.5, 3.5), oval(40, 111, 2.5, 3.5), oval(56, 111, 2.5, 3.5))]],
  cranberry: [['#5f9fb0', oval(48, 122, 42, 10)], ['#6f9a58', blobs([[28, 104, 17], [50, 98, 20], [70, 105, 16]])], ['#c3203d', blobs([[20, 104, 6], [34, 96, 6], [44, 108, 6], [56, 92, 6], [64, 106, 6], [76, 100, 6], [30, 114, 5], [56, 116, 5]])]],
  date: [['#9a7a4c', poly(40, 132, 55, 132, 51, 44, 46, 44)], ['#6f9a58', all(oval(26, 52, 27, 7, -0.6), oval(71, 52, 27, 7, 0.6), oval(25, 34, 26, 7, 0.3), oval(72, 34, 26, 7, -0.3), oval(49, 20, 7, 21))], ['#a4532a', all(oval(36, 70, 7, 14, 0.2), oval(61, 70, 7, 14, -0.2), oval(48, 75, 7, 15))], ['#d98b3a', blobs([[34, 66, 3], [38, 76, 3], [47, 70, 3], [50, 81, 3], [60, 66, 3], [62, 76, 3]])]],
  coconut: [['#a98a58', poly(40, 132, 53, 132, 54, 48, 48, 48)], ['#57a65a', all(oval(27, 50, 26, 8, -0.5), oval(73, 50, 26, 8, 0.5), oval(28, 30, 26, 8, 0.45), oval(70, 30, 26, 8, -0.45), oval(50, 20, 8, 20))], ['#7a4e2d', blobs([[43, 56, 7], [57, 57, 7], [50, 64, 7]])]],
  timber: [['#8d6440', rects(43, 104, 10, 28)], ['#4f9768', all(poly(48, 6, 76, 54, 20, 54), poly(48, 32, 84, 86, 12, 86), poly(48, 60, 90, 114, 6, 114))]],
  mushroom: [['#f7eddc', rects(40, 84, 16, 48, 14, 104, 10, 28, 72, 98, 11, 34)], ['#c98a63', all(poly(10, 88, 26, 56, 48, 48, 70, 56, 86, 88), poly(2, 106, 18, 86, 36, 106), poly(60, 100, 78, 78, 95, 100))]],
  wool: [['#4a4c60', rects(26, 102, 7, 28, 62, 102, 7, 28)], ['#fffdf5', blobs([[34, 82, 21], [58, 80, 23], [46, 94, 20]])], ['#4a4c60', oval(80, 74, 12, 15)]],
  wheat: tuft('#c9a24c', '#ecc65f'), rice: tuft('#8fbf6a', '#f2ecd2'),
  potato: [['#7fae5e', blobs([[48, 92, 24], [28, 104, 17], [70, 104, 17]])], ['#fffdf5', blobs([[40, 76, 6], [60, 82, 6]])], ['#b8926a', all(oval(30, 122, 13, 9), oval(66, 123, 14, 9))]],
  carrot: [['#6fb562', all(poly(48, 100, 20, 48, 34, 52), poly(44, 100, 46, 36, 56, 100), poly(50, 100, 76, 48, 64, 46))], ['#ee8d3c', poly(28, 96, 68, 96, 48, 133)]],
  saffron: [['#6fae6a', rects(26, 84, 5, 48, 46, 72, 5, 60, 66, 86, 5, 46)], ['#a77cc4', all(poly(12, 66, 28, 90, 46, 64, 28, 74), poly(30, 50, 48, 80, 68, 50, 48, 62), poly(52, 68, 68, 92, 86, 68, 68, 76))], ['#ee6a3c', blobs([[28, 74, 4], [48, 60, 5], [68, 78, 4]])]],
  grape: [['#a87b50', rects(12, 60, 5, 72, 80, 60, 5, 72)], ['#7fb558', blobs([[24, 60, 20], [50, 52, 23], [74, 62, 20]])], ['#7d4f9e', blobs([[30, 82, 8], [38, 90, 8], [32, 98, 8], [62, 80, 8], [70, 88, 8], [64, 97, 8]])]],
};
export const SIGNS = { stand: ['FRESH', '#4f9768'], bakery: ['BAKERY', '#a8662e'], skatepark: ['SKATE', '#7d5a9c'], putt: ['MINI GOLF', '#3f8a63'], pool: ['POOL', '#2c7fa8'], records: ['RECORDS', '#8e2f4c'], water: ['WATER', '#2c7fa8'], karts: ['GO-KARTS', '#c9544a'], golf: ['GOLF CLUB', '#3f8a63'], zoo: ['ZOO', '#a8662e'], diner: ['DINER', '#c9544a'], sweets: ['SWEETS', '#d9708a'], juice: ['JUICE', '#d9731a'], salad: ['SALADS', '#4b8a34'], catcafe: ['CAT CAFE', '#6d5aa8'], pizza: ['PIZZA', '#b8402f'], grocery: ['GROCERY', '#3f8a63'], boutique: ['BOUTIQUE', '#7d5a9c'], cafe: ['COFFEE', '#80553a'], chocolatier: ['CHOCOLATE', '#5d3a2a'], department: ['EMPORIUM', '#40527f'], winebar: ['ROOFTOP', '#8e2f4c'], arcade: ['ARCADE', '#5b5fc7'], cinema: ['MOVIES', '#c9544a'], sports: ['SPORTS', '#2f7f9c'], casino: ['CASINO', '#b8323f'], aquarium: ['AQUARIUM', '#2c7fa8'], concert: ['CONCERTS', '#40527f'], themepark: ['FUN PARK', '#d9583c'], depot: ['DEPOT', '#40627f'], warehouse: ['WAREHOUSE', '#40627f'], builders: ['BUILDERS', '#c97a1e'], fire: ['FIRE', '#b8321f'], dump: ['DUMP', '#5d6b3f'], mill: ['LUMBER', '#8d6440'], leather: ['LEATHER', '#7d4a2c'], compost: ['COMPOST', '#5d6b3f'], textile: ['CLOTHES', '#4a6fa8'], winery: ['WINERY', '#8e2f4c'], dock: ['FISH', '#2c7fa8'], cannery: ['CANNERY', '#c9544a'], cruise: ['CRUISES', '#40527f'], motel: ['MOTEL', '#c9544a'], hotel: ['GRAND HOTEL', '#8e2f4c'], agency: ['ADVERTS', '#2f7f9c'], fairground: ['FAIR', '#d9583c'], station: ['STATION', '#7d4a2c'], port: ['CARGO', '#c9544a'], crabber: ['CRABS', '#b8402f'], saltworks: ['SALT', '#3f7f9c'], taffy: ['TAFFY', '#c8558a'], rally: ['DUNE RALLY', '#c9642a'], crabshack: ['CRAB SHACK', '#c9544a'], skilodge: ['SKI LODGE', '#2c6f9a'], mine: ['MINE', '#5f5866'], gnomery: ['GNOMES', '#b8402f'], smith: ['COPPER', '#a8552a'], jeweler: ['JEWELS', '#2f8f8a'], springs: ['HOT SPRINGS', '#2f8f8a'], resort: ['RESORT', '#2f8f8a'], airport: ['AIRPORT', '#40627f'] } as const;
export type SignName = keyof typeof SIGNS;

/** What a place lends to the look of a two-in-one place along with its name. */
export const twistColour = (def: string) => SIGNS[def as SignName]?.[1] ?? '#4f9768';

export interface Sheet { texture: T.Texture; cells: Record<string, Cell>; people: { first: Cell; across: number; /** Steps across to the first notable person. Their backs are four rows further down, like everyone's. */ stars: number } }
/** Draws every cut-out once. Each gets a white border first, as if snipped from card. `twists` are words for more signs, by name. */
export function makeSheet(shirts: string[], twists: Record<string, string>): Sheet {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE; canvas.height = TALL;
  const g = canvas.getContext('2d')!, cells: Record<string, Cell> = {};
  // Everything waits its turn, then goes on tallest first, in the first row with space left, so that little is wasted.
  const queue: { w: number; h: number; put: (at: { x: number; y: number }) => void }[] = [];
  const cell = (at: { x: number; y: number }, w: number, h: number): Cell => ({ u: at.x / WIDE, v: 1 - (at.y + h) / TALL, w: w / WIDE, h: h / TALL, ratio: w / h });
  const draw = (at: { x: number; y: number }, w: number, h: number, layers: Layer[], border: number) => {
    g.save(); g.beginPath(); g.rect(at.x, at.y, w, h); g.clip(); g.translate(at.x, at.y);
    g.lineJoin = 'round';
    const cut = layers.map(([c, f]) => { const p = new Path2D(); f(p); return [c, p] as const; });
    g.strokeStyle = g.fillStyle = '#fffdf5'; g.lineWidth = border * 2;
    for (const [, p] of cut) { g.stroke(p); g.fill(p); }
    for (const [c, p] of cut) { g.fillStyle = c; g.fill(p); }
    g.restore();
  };
  const add = (name: string, w: number, h: number, layers: Layer[], border = 4) => { queue.push({ w, h, put: (at) => { draw(at, w, h, layers, border); cells[name] = cell(at, w, h); } }); };
  /** Four in a row, one for each season from spring. The shader steps along them. */
  const seasons = (name: string, f: (i: number) => Layer[]) => { queue.push({ w: 4 * 146 - 6, h: 190, put: (at) => { for (let i = 0; i < 4; i++) { const q = { x: at.x + i * 146, y: at.y }; draw(q, 140, 190, f(i), 4); cells[i ? `${name}${i}` : name] = cell(q, 140, 190); } } }); };
  seasons('tree', (i) => drawTree(LEAVES[i], i === 3)); seasons('tree2', (i) => drawTree(LEAVES2[i], i === 3)); seasons('pine', (i) => pine(NEEDLES[i]));
  // Palms look the same all year, so they need no seasons.
  add('palm', 140, 190, palm(1)); add('palm2', 140, 190, palm(-1));
  for (const [k, layers] of Object.entries(CROPS)) add(k, 96, 138, layers);
  add('sprout', 96, 138, [['#8cc46a', all(rects(45, 104, 6, 28), oval(32, 102, 17, 8, 0.5), oval(64, 98, 17, 8, -0.5))]]);
  add('scrub', 120, 84, [['#9c9a58', blobs([[28, 58, 22], [58, 42, 28], [92, 56, 23], [60, 66, 18]])], ['#bdb974', blobs([[24, 50, 9], [50, 30, 11], [76, 38, 8], [94, 48, 10], [62, 56, 8]])]]);
  // One with both arms up, and a shorter one in flower.
  add('cactus', 120, 180, [['#4f9a6a', all(oval(60, 100, 18, 80), rects(24, 84, 40, 17, 60, 64, 38, 17), oval(25, 72, 11, 31), oval(97, 52, 11, 31))], ['#6cb584', all(oval(53, 100, 4, 66), oval(66, 104, 3.5, 60), oval(22, 70, 3, 21), oval(94, 50, 3, 21))]]);
  add('cactus2', 110, 130, [['#5aa274', all(oval(54, 82, 27, 47), oval(86, 62, 16, 22, 0.5), oval(26, 50, 14, 20, -0.5))], ['#7cc093', all(oval(46, 82, 4, 36), oval(62, 84, 4, 36))], ['#e8618c', blobs([[54, 32, 9], [96, 42, 7], [18, 30, 7]])], ['#f8c6d4', blobs([[54, 32, 4], [96, 42, 3], [18, 30, 3]])]]);
  add('bush', 120, 84, [['#6fb562', blobs([[30, 52, 24], [60, 38, 30], [90, 52, 24], [60, 60, 22]])], ['#8cc97a', blobs([[52, 32, 13], [28, 46, 9]])]]);
  add('flowers', 120, 70, [['#6fb562', rects(24, 34, 4, 32, 58, 26, 4, 40, 92, 36, 4, 30)], ['#eaa0ae', blobs([[26, 28, 12]])], ['#f3c553', blobs([[60, 20, 12]])], ['#c98bd0', blobs([[94, 30, 12]])]]);
  const flame = (k: number): Layer[] => [['#e2572e', poly(14, 138, 6, 88, 28 + k, 60, 34, 84, 52 - k, 14, 74, 76, 86 + k, 54, 112, 92, 104, 138)], ['#f6a93b', poly(30, 138, 28, 100, 46, 80, 60 + k, 50, 76, 92, 90, 100, 86, 138)], ['#fde08a', poly(46, 138, 46, 114, 60 - k, 90, 74, 116, 72, 138)]];
  add('flame', 120, 142, flame(0)); add('flame2', 120, 142, flame(9));
  add('smoke', 120, 120, [['#cfd3da', blobs([[60, 84, 27], [38, 56, 22], [74, 48, 26], [54, 28, 18]])]]);
  add('trash', 120, 84, [['#4a4c60', blobs([[36, 54, 24], [78, 50, 28]])], ['#6a6d84', blobs([[56, 62, 19]])], ['#c9a24c', rects(28, 22, 14, 10, 70, 14, 15, 10)]]);
  add('duck', 96, 84, [['#f3c553', all(oval(40, 54, 32, 21), blobs([[68, 28, 17]]))], ['#ee8d3c', poly(82, 24, 94, 30, 82, 35)], ['#33283a', blobs([[72, 24, 2.6]])]]);
  // Sitting up and facing the street, each with a collar of its own.
  const cat = (fur: string, bib: string, collar: string): Layer[] => [[fur, all(oval(74, 88, 9, 22, 0.5), oval(46, 84, 26, 26), blobs([[46, 42, 25]]), poly(22, 36, 22, 6, 44, 20), poly(70, 36, 70, 6, 48, 20))], [bib, all(oval(46, 90, 14, 18), oval(46, 52, 12, 8), oval(33, 108, 9, 5), oval(59, 108, 9, 5))], [collar, rects(30, 63, 32, 6)], ['#33283a', all(oval(36, 41, 3, 4.5), oval(56, 41, 3, 4.5))], ['#e58a96', all(poly(42, 48, 50, 48, 46, 53), poly(26, 28, 27, 14, 37, 21), poly(66, 28, 65, 14, 55, 21))]];
  add('cat', 96, 118, cat('#ee9a4a', '#fff3dc', '#5b90b8')); add('cat2', 96, 118, cat('#5a5f78', '#fffdf5', '#d9583c')); add('cat3', 96, 118, cat('#efe3cf', '#fffdf5', '#4f9768'));
  add('elephant', 150, 120, [['#8f9bb0', all(oval(66, 54, 44, 32), rects(30, 64, 16, 46, 54, 68, 14, 42, 82, 64, 16, 46), blobs([[110, 46, 24]]), poly(120, 40, 134, 48, 140, 92, 130, 96, 124, 64, 114, 62))], ['#a9b4c6', oval(98, 46, 15, 20)], ['#fffdf5', poly(114, 62, 126, 66, 118, 76)], ['#33283a', blobs([[119, 40, 3]])]]);
  add('giraffe', 110, 190, [['#f0c063', all(oval(46, 104, 34, 21), rects(18, 108, 10, 72, 34, 112, 9, 68, 56, 112, 9, 68, 68, 106, 10, 74), poly(60, 100, 74, 34, 86, 36, 80, 108), oval(86, 30, 17, 11, 0.25), rects(74, 8, 4, 16, 84, 8, 4, 16))], ['#b5743a', blobs([[34, 98, 7], [52, 110, 7], [58, 94, 6], [24, 110, 5], [72, 82, 5], [76, 62, 5], [80, 46, 4], [76, 9, 4], [86, 9, 4]])], ['#33283a', blobs([[88, 27, 2.6]])]]);
  add('penguin', 70, 96, [['#ee8d3c', all(oval(26, 88, 10, 4), oval(44, 88, 10, 4))], ['#3b4256', all(oval(35, 54, 23, 34), blobs([[35, 24, 17]]))], ['#fffdf5', all(oval(35, 60, 14, 25), blobs([[35, 27, 10]]))], ['#ee8d3c', poly(31, 28, 40, 28, 35, 36)], ['#33283a', blobs([[30, 23, 2.2], [40, 23, 2.2]])]]);
  add('lion', 140, 110, [['#e0a552', all(oval(56, 58, 36, 22), rects(26, 62, 11, 40, 42, 66, 10, 36, 66, 66, 10, 36, 80, 62, 11, 40), poly(22, 52, 6, 28, 12, 24, 30, 48))], ['#a8662e', all(blobs([[98, 42, 27]]), oval(8, 24, 7, 6))], ['#edbd6e', blobs([[102, 44, 16]])], ['#33283a', blobs([[97, 40, 2.6], [109, 40, 2.6], [103, 48, 3.2]])]]);
  add('balloon', 150, 220, [['#d9583c', oval(75, 74, 62, 66)], ['#f3c553', all(oval(75, 74, 40, 66))], ['#5b90b8', oval(75, 74, 16, 66)], ['#8d6440', all(rects(54, 176, 42, 32), poly(38, 126, 42, 126, 60, 178, 56, 178), poly(108, 126, 112, 126, 94, 178, 90, 178))]]);
  add('guitar', 96, 84, [['#c97a3c', all(oval(30, 52, 20, 17), oval(48, 44, 14, 13), poly(52, 42, 86, 14, 90, 19, 58, 50))], ['#4a2f27', blobs([[36, 50, 6]])]]);
  add('note', 60, 84, [['#5b5fc7', all(oval(18, 66, 12, 9), rects(26, 14, 5, 52), poly(26, 12, 48, 22, 48, 34, 26, 24))]]);
  add('bike', 130, 84, [['#4a4c60', (p) => { for (const q of [28, 102]) { p.moveTo(q + 23, 56); p.arc(q, 56, 23, 0, 7); } }], ['#fffdf5', blobs([[28, 56, 16], [102, 56, 16]])], ['#d9583c', all(poly(26, 58, 56, 26, 62, 30, 32, 60), poly(56, 28, 90, 28, 90, 34, 56, 34), poly(86, 20, 106, 56, 100, 58, 82, 24), poly(58, 30, 66, 58, 60, 58, 52, 30))]]);
  add('star', 110, 110, [['#f3c553', (p) => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 21 : 46; p[i ? 'lineTo' : 'moveTo'](55 + Math.cos(a) * r, 57 + Math.sin(a) * r); } p.closePath(); }]]);
  add('heart', 100, 96, [['#e2657a', all(blobs([[32, 34, 22], [68, 34, 22]]), poly(12, 44, 50, 88, 88, 44, 50, 30))]]);
  add('gnome', 90, 150, [['#4a7fae', poly(22, 142, 30, 84, 60, 84, 68, 142)], ['#f2c29c', blobs([[45, 74, 20]])], ['#fffdf5', poly(24, 74, 66, 74, 60, 106, 45, 124, 30, 106)], ['#d4453c', poly(20, 68, 45, 6, 70, 68)], ['#e88f72', blobs([[45, 76, 6]])], ['#33283a', blobs([[36, 72, 2.5], [54, 72, 2.5]])], ['#33283a', all(oval(33, 142, 13, 6), oval(57, 142, 13, 6))]]);
  add('crab', 130, 96, [['#c9402c', all(poly(26, 62, 6, 84, 12, 88, 34, 70), poly(104, 62, 124, 84, 118, 88, 96, 70), poly(36, 72, 22, 92, 30, 94, 46, 78), poly(94, 72, 108, 92, 100, 94, 84, 78), poly(30, 52, 12, 34, 20, 28, 40, 48), poly(100, 52, 118, 34, 110, 28, 90, 48))], ['#e8553d', all(oval(65, 62, 36, 23), poly(4, 36, 2, 12, 16, 20, 26, 4, 34, 22, 22, 38), poly(126, 36, 128, 12, 114, 20, 104, 4, 96, 22, 108, 38))], ['#f58a6c', oval(65, 55, 24, 11)], ['#fffdf5', blobs([[54, 36, 7], [76, 36, 7]])], ['#33283a', blobs([[55, 36, 3.5], [75, 36, 3.5]])]]);
  add('gem', 110, 104, [['#37b8a6', poly(28, 10, 82, 10, 104, 38, 55, 98, 6, 38)], ['#8fe6d7', poly(28, 10, 82, 10, 74, 38, 36, 38)], ['#62d4c2', poly(36, 38, 74, 38, 55, 98)]]);
  add('fish', 120, 76, [['#ee8d3c', all(oval(50, 38, 38, 23), poly(80, 38, 112, 14, 112, 62))], ['#fffdf5', rects(48, 18, 9, 40)], ['#33283a', blobs([[28, 34, 4]])]]);
  add('cloud', 256, 128, [['#ffffff', blobs([[70, 76, 36], [128, 56, 44], [188, 76, 36]])]], 5);
  add('sun', 200, 200, [['#f7c84f', (p) => { for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, r = i % 2 ? 62 : 90; p[i ? 'lineTo' : 'moveTo'](100 + Math.cos(a) * r, 100 + Math.sin(a) * r); } p.closePath(); }], ['#fbdc7c', blobs([[100, 100, 50]])]], 5);
  add('moon', 200, 200, [['#f4ecc8', (p) => { p.arc(100, 100, 72, -1.2, 2.6); p.arc(78, 78, 66, 2.3, -0.9, true); p.closePath(); }]], 5);
  const hill = (c: string, k: number): Layer[] => [[c, (p) => { p.moveTo(6, 160); p.lineTo(6, 92); for (let i = 0; i < 6; i++) { const q = 6 + i * 83; p.quadraticCurveTo(q + 41, 6 + Math.abs(Math.sin(i * 2 + k)) * 50, q + 83, 92); } p.lineTo(504, 160); p.closePath(); }]];
  add('hill', 512, 156, hill('#8fbf8a', 1), 5); add('hill2', 512, 156, hill('#7fb3b0', 2), 5); add('hill3', 512, 156, hill('#9fc3d6', 4), 5);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [k, [text, c]] of Object.entries(SIGNS)) {
    g.font = '800 40px Overpass, sans-serif';
    const w = Math.ceil(g.measureText(text).width) + 40;
    queue.push({ w, h: 64, put: (at) => {
      g.fillStyle = '#fffdf5'; g.fillRect(at.x, at.y, w, 64); g.fillStyle = c; g.fillRect(at.x + 6, at.y + 6, w - 12, 52);
      g.font = '800 40px Overpass, sans-serif'; g.fillStyle = '#fffdf5'; g.fillText(text, at.x + w / 2, at.y + 35);
      cells[`sign-${k}`] = cell(at, w, 64);
    } });
  }
  // The first word of a two-in-one place, to hang over the name of its other half.
  for (const [k, twist] of Object.entries(twists)) {
    g.font = '800 30px Overpass, sans-serif';
    const w = Math.ceil(g.measureText(twist).width) + 30;
    queue.push({ w, h: 48, put: (at) => {
      g.fillStyle = '#fffdf5'; g.fillRect(at.x, at.y, w, 48); g.fillStyle = twistColour(k); g.fillRect(at.x + 5, at.y + 5, w - 10, 38);
      g.font = '800 30px Overpass, sans-serif'; g.fillStyle = '#fffdf5'; g.fillText(twist, at.x + w / 2, at.y + 26);
      cells[`twist-${k}`] = cell(at, w, 48);
    } });
  }
  const rows: { x: number; y: number }[] = []; let foot = 4;
  for (const q of queue.sort((a, b) => b.h - a.h)) {
    let row = rows.find((r) => r.x + q.w + 6 <= WIDE);
    if (!row) { rows.push((row = { x: 4, y: foot })); foot += q.h + 6; }
    q.put({ x: row.x, y: row.y }); row.x += q.w + 6;
  }
  // People go last, on an even grid, so a person is just a step along it: shirts and hats across, looks down, then the same again from behind.
  const px = 64, py = 94, top = foot;
  shirts.forEach((shirt, i) => { for (let look = 0; look < 8; look++) for (const hat of [0, 1]) draw({ x: 4 + (i + hat * shirts.length) * px, y: top + look * py }, px, py, drawPerson(shirt, look % 4, !!hat, look > 3), 3); });
  // Notable people stand to the right of everyone else, eight to a row.
  const stars = shirts.length * 2, path = (d: string) => (p: Path) => p.addPath(new Path2D(d));
  NOTABLE_IDS.forEach((id, i) => { for (const back of [0, 1]) draw({ x: 4 + (stars + (i % STAR_ROW)) * px, y: top + (Math.floor(i / STAR_ROW) + back * 4) * py }, px, py, notablePieces(id, !!back).map(([c, d]) => [c, path(d)]), 3); });
  // The Rainbow Cow has the space to the right of them.
  const beside = 8 + (stars + STAR_ROW) * px;
  for (const [view, dx, dy] of [['side', 0, 0], ['front', 0, 242], ['back', 248, 242]] as [CowView, number, number][]) {
    const { w, h } = cowCell(view), at = { x: beside + dx, y: top + dy };
    if (at.x + w > WIDE || at.y + h > TALL) throw new Error('No room for the cow');
    g.save(); g.translate(at.x, at.y); paintCow(g, view); g.restore(); cells[`cow-${view}`] = cell(at, w, h);
  }
  if (top + 8 * py > TALL || NOTABLE_IDS.length > STAR_ROW * 4) throw new Error('The cut-out sheet is full');
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 4;
  return { texture, cells, people: { first: cell({ x: 4, y: top }, px, py), across: shirts.length, stars } };
}
/** Fibres and flecks, so card doesn't look like plastic. */
function makeGrain() {
  const n = 256, canvas = document.createElement('canvas'), r = dice(5);
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) { const v = 226 + r() * 29; g.fillStyle = `rgba(${v},${v},${v},.7)`; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r()); }
  for (let i = 0; i < 130; i++) {
    const x = r() * n, y = r() * n;
    g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '190,185,175'},.45)`; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + r() * 14 - 7, y + r() * 14 - 7, x + r() * 26 - 13, y + r() * 26 - 13); g.stroke();
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// ---- materials
/** Where the street lamp stands on each block, from its top left corner. */
export const LAMP = { x: 1.62, z: PITCH - 1.62, y: 2.5 };
/** Marks for parts of a model that aren't plain card. Kept in the `glow` attribute. */
export const MARK = { grass: -1, water: -2, lantern: 0.25, window: 1 };
/** Shared by every material, so changing one value changes the whole town. */
export const uniforms = {
  uNight: { value: 0 }, uSnow: { value: 0 }, uSeason: { value: 0 }, uTime: { value: 0 },
  uGrass: { value: new T.Color('#a9cf78') }, uWater: { value: new T.Color('#6fc0dc') },
  /** One texel for each block that has a lamp, so light only falls where there is a lamp to cast it. */
  uLamps: { value: null as T.DataTexture | null }, uLampArea: { value: new T.Vector4(0, 0, 1, 1) },
};
const LIGHT = /* glsl */`
uniform float uNight, uSnow; uniform vec3 uGrass, uWater; uniform sampler2D uLamps; uniform vec4 uLampArea;
varying vec3 vSpot, vFace;
/* Street lamps stand on a regular grid, so the four nearest can be worked out instead of being real lights. */
vec3 lampLight() {
  vec2 q = (vSpot.xz - vec2(${LAMP.x.toFixed(2)}, ${LAMP.z.toFixed(2)})) / ${PITCH.toFixed(1)}; vec2 b = floor(q); float sum = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 c = b + vec2(mod(float(i), 2.), floor(float(i) / 2.));
    float on = texture2D(uLamps, (c - uLampArea.xy + .5) / uLampArea.zw).r;
    vec3 l = vec3(c.x * ${PITCH.toFixed(1)} + ${LAMP.x.toFixed(2)}, ${LAMP.y.toFixed(1)}, c.y * ${PITCH.toFixed(1)} + ${LAMP.z.toFixed(2)}) - vSpot;
    float f = max(0., 1. - dot(l, l) / 52.);
    sum += on * f * f * (.45 + .55 * max(0., dot(normalize(l), vFace)));
  }
  return vec3(1., .6, .28) * sum * uNight * 1.15;
}`;
const VERTEX = /* glsl */`
  vec4 spot4 = vec4(transformed, 1.); vec3 face = normal;
  #ifdef USE_INSTANCING
  spot4 = instanceMatrix * spot4; face = mat3(instanceMatrix) * face;
  #endif
  vSpot = (modelMatrix * spot4).xyz; vFace = normalize(mat3(modelMatrix) * face);`;

export interface Materials { card: T.Material; lit: T.Material; blank: T.Material; cut: T.Material; cutLit: T.Material; people: T.Material; sheet: Sheet }
export function makeMaterials(shirts: string[], twists: Record<string, string>): Materials {
  const grain = makeGrain(), sheet = makeSheet(shirts, twists);
  /** Folded card. `lit` turns on its windows after dark, and `blank` is card nobody has coloured in yet. */
  const card = (lit: boolean, blank = false) => {
    const m = new T.MeshLambertMaterial({ map: grain, vertexColors: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = `attribute vec4 fold; attribute float glow; varying vec4 vFold; varying float vGlow; varying vec3 vSpot, vFace;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvFold = fold; vGlow = glow;${VERTEX}`)}`;
      s.fragmentShader = `varying vec4 vFold; varying float vGlow;${LIGHT}\n${s.fragmentShader
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
          if (vGlow < -1.5) diffuseColor.rgb *= uWater; else if (vGlow < -.5) diffuseColor.rgb *= uGrass;
          ${blank ? 'if (vGlow > -.5) diffuseColor.rgb = mix(vec3(.93, .9, .83), diffuseColor.rgb, .12);' : ''}
          vec2 rim = min(vFold.xy, vFold.zw - vFold.xy); float edge = min(rim.x, rim.y), wide = max(.055, fwidth(edge));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${blank ? 'vec3(.62, .58, .52)' : 'vec3(1., .985, .94)'}, (1. - smoothstep(wide * .8, wide * 1.4, edge)) * .6 * min(1., .055 / wide * 1.6));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.), smoothstep(.45, .85, vFace.y) * uSnow * (vGlow < -1.5 ? .35 : 1.));`)
        .replace('#include <emissivemap_fragment>', /* glsl */`
          if (uNight > 0.) {
            totalEmissiveRadiance += diffuseColor.rgb * lampLight();
            ${lit ? 'if (vGlow > .9) totalEmissiveRadiance += vec3(1., .62, .22) * uNight * vGlow; else if (vGlow > 0.) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .62, .3) * uNight * vGlow * 1.5;' : ''}
          }`)}`;
    };
    m.customProgramCacheKey = () => `card${lit}${blank}`;
    return m;
  };
  /** Cut-outs from the sheet. `cut` is season step, sway and glow. */
  const cut = (lit: boolean, people = false) => {
    const m = new T.MeshLambertMaterial({ map: sheet.texture, alphaTest: 0.5, side: T.DoubleSide, alphaToCoverage: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = `uniform float uSeason, uTime; ${people ? 'attribute vec2 stride;' : 'attribute vec3 cut;'} varying float vGlow; varying vec3 vSpot, vFace;\n${s.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n${people ? 'vMapUv += stride; vGlow = 0.;' : 'vMapUv.x += cut.x * uSeason; vGlow = cut.z;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${people ? '' : 'transformed.x += sin(uTime * 1.3 + modelMatrix[3].x + position.z * 2.) * cut.y;'}${VERTEX}`)}`;
      // Both sides of a cut-out are lit alike, so the light isn't turned round for the back.
      s.fragmentShader = `varying float vGlow;${LIGHT}\n${s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', `if (uNight > 0.) totalEmissiveRadiance += diffuseColor.rgb * (lampLight()${lit ? ' + uNight * vGlow' : ''});`)}`;
    };
    m.customProgramCacheKey = () => `cut${lit}${people}`;
    return m;
  };
  return { card: card(false), lit: card(true), blank: card(false, true), cut: cut(false), cutLit: cut(true), people: cut(false, true), sheet };
}

// ---- folding card
export interface Folded { card: T.BufferGeometry | null; cut: T.BufferGeometry | null; /** Height of the tallest part. */ top: number }
interface BoxOptions { ry?: number; rz?: number; rx?: number; glow?: number; /** Leaves off the pale edge. */ plain?: boolean }
const colour = new T.Color();
const SOOT = new T.Color('#2b2624');
export class Model {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private uv: number[] = []; private fold: number[] = []; private glow: number[] = [];
  private cpos: number[] = []; private cnor: number[] = []; private cuv: number[] = []; private ccut: number[] = [];
  top = 0.2;
  /** Which parts this model has that can be painted. */
  parts = new Set<'wall' | 'trim'>();
  private base?: Colour;
  /** Another sign to hang over this model's own, until it has been hung. */
  over: string | null = null;
  /** In the tropics, where every tree is a palm. */
  hot = false;
  /** `dye` replaces the colours a recipe asks for on its walls and its roof. */
  constructor(private sheet: Sheet, public roll = dice(1), private dye: { wall?: Colour; trim?: Colour; /** Blackened by fire. */ burnt?: boolean } = {}) {}
  /** The colour for a wall. Walls that came in different colours stay a little different once painted. */
  wall(c: Colour): Colour {
    this.parts.add('wall'); this.base ??= c;
    if (!this.dye.wall || c === this.base) return this.dye.wall ?? c;
    const light = (q: Colour) => new T.Color(q).getHSL({ h: 0, s: 0, l: 0 }).l, by = (light(c) - light(this.base)) * 0.6;
    return tint(this.dye.wall, Math.sign(by || 1) * Math.min(0.09, Math.max(0.035, Math.abs(by))));
  }
  /** The colour for a roof, a ledge, an awning or a door. */
  trim(c: Colour): Colour { this.parts.add('trim'); return this.dye.trim ?? c; }

  /** Adds any shape. `sizes` gives each face's width and height, for the pale edge. */
  put(g: T.BufferGeometry, c: Colour, glow = 0, sizes?: (i: number) => [number, number, number, number]) {
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal;
    colour.set(c); if (this.dye.burnt) colour.lerp(SOOT, 0.8);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(colour.r, colour.g, colour.b);
      if (ay >= ax && ay >= az) this.uv.push(x / 5, z / 5); else if (ax > az) this.uv.push(z / 5, y / 5); else this.uv.push(x / 5, y / 5);
      this.fold.push(...(sizes ? sizes(i) : [50, 50, 100, 100] as const)); this.glow.push(glow);
      if (y > this.top) this.top = y;
    }
    return this;
  }
  /** A box standing on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: Colour, o: BoxOptions = {}) {
    const g = new T.BoxGeometry(w, h, d).toNonIndexed(), u = g.attributes.uv, n = g.attributes.normal;
    const edges = Array.from({ length: u.count }, (_, i): [number, number, number, number] => {
      const a = Math.abs(n.getX(i)) > 0.5 ? d : w, b = Math.abs(n.getY(i)) > 0.5 ? d : h;
      return o.plain || Math.min(a, b) < 0.3 ? [50, 50, 100, 100] : [u.getX(i) * a, u.getY(i) * b, a, b];
    });
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y + h / 2, z);
    return this.put(g, c, o.glow ?? 0, (i) => edges[i]);
  }
  /** Outside walls, which let a little light through at night like a paper lantern. */
  walls(x: number, y: number, z: number, w: number, h: number, d: number, c: Colour, ry = 0) { return this.box(x, y, z, w, h, d, this.wall(c), { glow: MARK.lantern, ry }); }
  cyl(x: number, y: number, z: number, top: number, bottom: number, h: number, c: Colour, o: { seg?: number; rx?: number; rz?: number; glow?: number } = {}) {
    const g = new T.CylinderGeometry(top, bottom, h, o.seg ?? 14);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz);
    g.translate(x, y + h / 2, z);
    return this.put(g, c, o.glow ?? 0);
  }
  dome(x: number, y: number, z: number, r: number, c: Colour, sy = 1, glow = 0) { const g = new T.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, sy, 1); g.translate(x, y, z); return this.put(g, c, glow); }
  ball(x: number, y: number, z: number, r: number, c: Colour, glow = 0) { const g = new T.SphereGeometry(r, 10, 6); g.translate(x, y, z); return this.put(g, c, glow); }
  shape(points: [number, number][], x: number, y: number, z: number, depth: number, c: Colour, o: { ry?: number; glow?: number } = {}) {
    const s = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b))), g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2); if (o.ry) g.rotateY(o.ry); g.translate(x, y, z);
    return this.put(g, c, o.glow ?? 0);
  }
  /** Two sheets of card leaning together over a pointed wall. The ridge runs front to back, or side to side if `across`. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, wall: Colour, roof: Colour, across = false) {
    const ry = across ? Math.PI / 2 : 0, [a, b] = across ? [d, w] : [w, d], lean = Math.atan2(h, a / 2), side = Math.hypot(a / 2, h) + 0.15;
    this.shape([[-a / 2 + 0.3, 0], [0, h - 0.1], [a / 2 - 0.3, 0]], x, y, z, b - 0.6, this.wall(wall), { ry, glow: MARK.lantern });
    for (const q of [-1, 1]) {
      const g = new T.BoxGeometry(side, 0.1, b).toNonIndexed(), u = g.attributes.uv, n = g.attributes.normal;
      const edges = Array.from({ length: u.count }, (_, i): [number, number, number, number] => (Math.abs(n.getY(i)) > 0.5 ? [u.getX(i) * side, u.getY(i) * b, side, b] : [50, 50, 100, 100]));
      g.rotateZ(-q * lean); g.translate((q * a) / 4, h / 2, 0); g.rotateY(ry); g.translate(x, y, z);
      this.put(g, this.trim(roof), 0, (i) => edges[i]);
    }
    return this;
  }
  /** A flat piece of paper lying on y. */
  sheetAt(x: number, y: number, z: number, w: number, d: number, c: Colour, glow = 0) { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return this.put(g, c, glow); }
  /** Runs `make`, then tips whatever it added over so that it lies face up at y. */
  lay(make: () => unknown, y: number) {
    const from = this.pos.length, top = this.top;
    make();
    for (let i = from; i < this.pos.length; i += 3) for (const a of [this.pos, this.nor]) { const [b, c] = [a[i + 1], a[i + 2]]; a[i + 1] = c + (a === this.pos ? y : 0); a[i + 2] = -b; }
    this.top = top;
    return this;
  }
  private plane(x: number, y: number, z: number, w: number, h: number, ry: number, out: number, c: Colour, glow = 0) {
    const g = new T.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x + Math.sin(ry) * out, y, z + Math.cos(ry) * out);
    return this.put(g, c, glow);
  }
  /** A window, centred on y. Some are always dark, so a building never lights up all at once. */
  win(x: number, y: number, z: number, w: number, h: number, ry = 0, o: { lit?: boolean; frame?: Colour; bars?: boolean } = {}) {
    const frame = o.frame ?? PAPER.white, lit = o.lit ?? this.roll() < 0.65;
    this.plane(x, y, z, w, h, ry, 0.04, frame);
    this.plane(x, y, z, w - 0.2, h - 0.2, ry, 0.06, lit ? '#92c3d4' : '#84adbf', lit ? 1 : 0);
    if (o.bars ?? w > 0.8) { this.plane(x, y, z, 0.07, h - 0.2, ry, 0.075, frame); this.plane(x, y, z, w - 0.2, 0.07, ry, 0.075, frame); }
    return this;
  }
  /** Rows of windows round a building. The back gets none, because nobody can see it. */
  facade(x: number, z: number, w: number, d: number, y: number, n: number, ww: number, wh: number, o: { frame?: Colour; lit?: boolean; bars?: boolean; sides?: number } = {}) {
    for (const [ry, across, out, count] of [[0, w, d / 2, n], [Math.PI / 2, d, w / 2, o.sides ?? Math.max(1, n - 1)], [-Math.PI / 2, d, w / 2, o.sides ?? Math.max(1, n - 1)]]) for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) / count - 0.5) * (across - 0.4);
      this.win(x + u * Math.cos(ry) + out * Math.sin(ry), y, z - u * Math.sin(ry) + out * Math.cos(ry), ww, wh, ry, o);
    }
    return this;
  }
  door(x: number, y: number, z: number, c: Colour, w = 0.9, h = 1.5) { this.box(x, y, z + 0.05, w, h, 0.12, this.trim(c)); return this.plane(x, y + h * 0.66, z, w * 0.5, h * 0.3, 0, 0.125, '#92c3d4', 1); }
  awning(x: number, y: number, z: number, w: number, a: Colour, b: Colour = PAPER.white, depth = 0.95) {
    const n = Math.max(3, Math.round(w / 0.6)) | 1;
    for (let i = 0; i < n; i++) this.box(x + ((i + 0.5) / n - 0.5) * w, y, z + depth / 2, w / n, 0.1, depth, i % 2 ? b : this.trim(a), { rx: 0.35, plain: true });
    return this;
  }
  parapet(x: number, y: number, z: number, w: number, d: number, c: Colour) { return this.box(x, y, z, w + 0.4, 0.38, d + 0.4, this.trim(c)); }
  bulbs(x: number, y: number, z: number, w: number, n: number) { for (let i = 0; i < n; i++) this.ball(x + ((i + 0.5) / n - 0.5) * w, y, z, 0.1, '#fff2c4', 1.2); return this; }

  /** A cut-out standing on y. `h` is its height. */
  cut(name: string, x: number, y: number, z: number, h: number, o: { ry?: number; season?: boolean; sway?: number; glow?: number; lean?: number; dim?: boolean } = {}) {
    const c = this.sheet.cells[name];
    if (!c) throw new Error(`No cut-out called ${name}`);
    const w = h * c.ratio, cos = Math.cos(o.ry ?? 0), sin = Math.sin(o.ry ?? 0), lean = o.lean ?? 0, step = o.season ? this.sheet.cells[`${name}1`].u - c.u : 0;
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]]) {
      const back = -b * h * Math.sin(lean);
      this.cpos.push(x + a * w * cos + back * sin, y + b * h * Math.cos(lean), z - a * w * sin + back * cos);
      if (o.dim) this.cnor.push(0.35, -0.05, 0.93); else this.cnor.push(-0.12, 0.6, 0.79); this.cuv.push(c.u + (a + 0.5) * c.w, c.v + b * c.h);
      this.ccut.push(step, b * (o.sway ?? 0), o.glow ?? 0);
    }
    this.top = Math.max(this.top, y + h);
    return this;
  }
  /** Changes the colours this model comes in, unless it has been painted. */
  stain(trim: Colour) { this.dye = { ...this.dye, trim: this.dye.trim ?? trim }; return this; }
  /** How high the model is around a spot, looking straight down: its highest and lowest point within `r`. */
  roofAt(x: number, z: number, r: number) {
    const at = [-r, 0, r].flatMap((a) => [-r, 0, r].map((b) => ({ x: x + a, z: z + b, y: 0.12 }))), p = this.pos;
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-6) continue;
      for (const q of at) {
        const u = ((bz - cz) * (q.x - cx) + (cx - bx) * (q.z - cz)) / d, v = ((cz - az) * (q.x - cx) + (ax - cx) * (q.z - cz)) / d;
        if (u >= 0 && v >= 0 && u + v <= 1) q.y = Math.max(q.y, u * ay + v * by + (1 - u - v) * cy);
      }
    }
    return { top: Math.max(...at.map((q) => q.y)), low: Math.min(...at.map((q) => q.y)) };
  }
  sign(name: SignName, x: number, y: number, z: number, h: number, o: { ry?: number; most?: number } = {}) {
    const size = Math.min(h, (o.most ?? 99) / this.sheet.cells[`sign-${name}`].ratio);
    if (this.over) { const c = this.sheet.cells[this.over], high = Math.min(size * 0.85, (o.most ?? 99) / c.ratio); this.cut(this.over, x, y + (h - size) / 2 + size - 0.04, z + 0.03, high, { ry: o.ry, glow: 0.75 }); this.over = null; }
    return this.cut(`sign-${name}`, x, y + (h - size) / 2, z, size, { ry: o.ry, glow: 0.75 });
  }
  /** Two cut-outs slotted together. */
  tree(x: number, z: number, h: number, kind: 'tree' | 'tree2' | 'pine' = 'tree', y = 0.1) {
    if (this.hot) return this.palm(x, z, h * 1.1, y);
    const turn = 0.35 + this.roll() * 0.3;
    for (const k of [0, 1]) this.cut(kind, x, y, z, h, { ry: turn + (k * Math.PI) / 2, season: true, sway: 0.05, dim: k === 1 });
    return this;
  }
  /** A palm, which leans a little one way or the other. */
  palm(x: number, z: number, h: number, y = 0.1) {
    const turn = 0.35 + this.roll() * 0.3, kind = Math.sin(x * 12.9 + z * 78.2) < 0 ? 'palm' : 'palm2';
    for (const k of [0, 1]) this.cut(kind, x, y, z, h, { ry: turn + (k * Math.PI) / 2, sway: 0.07, dim: k === 1 });
    return this;
  }
  /** A cactus, which stands quite still. */
  cactus(x: number, z: number, h: number, y = 0.1) {
    const turn = 0.3 + this.roll() * 0.3, kind = Math.sin(x * 9.1 + z * 41.7) < 0.25 ? 'cactus' : 'cactus2';
    for (const k of [0, 1]) this.cut(kind, x, y, z, kind === 'cactus' ? h : h * 0.62, { ry: turn + (k * Math.PI) / 2, dim: k === 1 });
    return this;
  }
  /** Finishes the model. */
  done(): Folded {
    const f = (a: number[], n: number) => new T.Float32BufferAttribute(a, n);
    let card: T.BufferGeometry | null = null, cut: T.BufferGeometry | null = null;
    if (this.pos.length) card = new T.BufferGeometry().setAttribute('position', f(this.pos, 3)).setAttribute('normal', f(this.nor, 3)).setAttribute('color', f(this.col, 3)).setAttribute('uv', f(this.uv, 2)).setAttribute('fold', f(this.fold, 4)).setAttribute('glow', f(this.glow, 1));
    if (this.cpos.length) cut = new T.BufferGeometry().setAttribute('position', f(this.cpos, 3)).setAttribute('normal', f(this.cnor, 3)).setAttribute('uv', f(this.cuv, 2)).setAttribute('cut', f(this.ccut, 3));
    card?.computeBoundingSphere(); cut?.computeBoundingSphere();
    return { card, cut, top: this.top };
  }
}
