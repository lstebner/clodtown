/** Everything about how things look that isn't CSS. Change freely: no game rules live here. */
import { islandOf, districtLand, activeGoals, avenueName, clamp, defOf, districtCost, districtState, districtWait, hasAvenue, hasStreet, index, isUsable, lineWait, onCoast, seaward, stormBound, timesOf, minuteOf, streetName, sunOf, partsOf, STRUCTURES, type Point, type TransitKind, type Category, type Paint, type PaintPart, type GameState, type Good, type LandformKind, type LineKind, type SceneKind, type Structure, type Tone, type Weather } from '../sim';

export const CATEGORY: Record<Category, { label: string; color: string }> = {
  housing: { label: 'Housing', color: '#f3bfa6' },
  agriculture: { label: 'Agriculture', color: '#c5dc85' },
  manufacturing: { label: 'Manufacturing', color: '#dfbd6b' },
  food: { label: 'Food and shops', color: '#f59d7f' },
  entertainment: { label: 'Entertainment', color: '#cdb2f2' },
  infrastructure: { label: 'Infrastructure', color: '#aecbd8' },
};

const art = (s: TemplateStringsArray) => s.raw[0].replace(/^\n/, '');
export const ART: Record<string, string> = {
  camp: art`
   /\    /\
  /  \  /  \
 /_/\_\/_/\_\
  o  (^)  o`,
  lake: art`
 ~  ~  ~  ~
   ~ o~  ~
  ~  ~  ~o ~
 =|~  ~J  ~`,
  house: art`
   ____
  /    \
 /______\
 | [] n |`,
  apartment: art`
 _________
 |[] [] []|
 |[] [] []|
 |__|_|___|`,
  highrise: art`
  _|___|_
  |:|:|:|
  |:|:|:|
  |:|_|:|`,
  mill: art`
      ||
  ____||__
 |  (*)   |
 |=======_|`,
  leather: art`
  |\ |\ ||
  | \| \||
  |  ~~  |
  |______|`,
  bus: art`
  _________
 |[][][][]|\
 |________|_|
  (o)   (o)`,
  subway: art`
  ________
 /[][][][]\
 |________|
 ==========`,
  compost: art`
   ~  ~  ~
  _.-^^-._
 /%&%#&%%&\
 ----------`,
  textile: art`
  |\ |\ ||
  | \| \||
  | #--# |
  |______|`,
  stand: art`
 /\/\/\/\/\
 ||      ||
 ||oOoOoO||
 |========|`,
  diner: art`
  ________
 | EAT  )) |
 | n_n_n_n |
 |__|_|____|`,
  sweets: art`
    (@)
   (@@@)
   \###/
    \_/`,
  grocery: art`
 __________
 | GROCER |
 |[]|  |[]|
 |__|__|__|`,
  boutique: art`
 ~~~~~~~~~~
 | /T\ (Y)|
 | |_| / \|
 |___||___|`,
  park: art`
  ,@@,  ,&,
  @@@@ &&&&
   ||   ||
 ~~~~__~~~~`,
  villa: art`
  /\  ,@  /\
 /__\ @@ /__\
 |[]| || |[]|
 |_n|_||_|n_|`,
  skyscraper: art`
    _/^\_
    |:::|
   _|:::|_
   |::_::|`,
  winery: art`
  ____ (~)
 |WINE|_|__
 |(O)(O)(O)|
 |_________|`,
  dock: art`
     |\   ><>
  ___|_\__
 |_FISH__|=
 ~~||~~||~~`,
  mine: art`
    /\ _/\
  _/==\===\
 /  |##|   \
 oo=|__|=ooo`,
  gnomery: art`
  _/\__/\_
 | GNOMES |
 |(=) /\  |
 |____(")_|`,
  smith: art`
  (~)  ____
  _||_/POTS\
 |(U)(U)(U)|
 |_________|`,
  jeweler: art`
  ___<*>___
 | JEWELS  |
 |<>|_ _|<>|
 |__|_n_|__|`,
  springs: art`
  (  )  ( )
 (~~~o) (~~)
   ( ~~~~ )
 (o~~)  ~~~`,
  crabber: art`
  (\/)  (\/)
  _\_(oo)_/_
 |  CRABS  |
 |[#]_|_[#]|`,
  crabshack: art`
  (\/)__(\/)
 | CRAB SHK|
 |[_]| |[_]|
 |___|n|___|`,
  saltworks: art`
  ___ SALT
 |_|_|_|_|
 |_|_|_|_|
 /\\ /\\  /\\`,
  taffy: art`
  >(@)<  ~
 | TAFFY |
 |[_]|[_]|
 |___|n|_|`,
  rally: art`
  |>   __
   ___/  \\_
 _/ o=o   \\
 DUNE RALLY`,
  suntower: art`
  \\  |#|  /
  -- | | --
  /  | |  \\
 \\_\\_|_|_/_/`,
  skilodge: art`
  /\  _o_
 /  \ |||\
 |SKI||  \\
 |_n_||___\\|`,
  cannery: art`
  (~)  ____
  _||_/TINS\
 |(=)(=)(=)|
 |_________|`,
  cruise: art`
    __|||_
  _|o o o|__
  \_______/
 ~~~~~~~~~~~`,
  cafe: art`
    ) ) )
  .-------._
  | CAFE  |_)
  \_______/`,
  chocolatier: art`
 __________
 |#|#|#|#|#|
 |#|#|#|#|#|
 |CHOCOLATE|`,
  department: art`
 _|_STORE_|_
 |[][][][][]|
 |[][][][][]|
 |[][]||[][]|`,
  winebar: art`
  * . * . *
  \_/ \_/ \_/
 __|___|___|_
 |:|:|:|:|:|`,
  aquarium: art`
 .---------.
 | ><>  o  |
 |  o  <>< |
 |_Y_y__Y__|`,
  concert: art`
   ___.___
  /  d b  \
 / d  b  d \
 |_||_||_||_|`,
  themepark: art`
   __    .-.
  /  \__/ | \
 /  /\  (-+-)
 |_/  \__\|/`,
  depot: art`
 ____________
 |DISTRIBUTE|
 |[=][=][=] |
 |_||_||_||_|`,
  motel: art`
 ________ *
 |n o|n o||M
 |n o|n o||O
 |n_o|n_o||T`,
  resort: art`
  \|/  __/\__
   |  /_.__._\
   |  |_|  |_|
 ~~~~~||~~||~`,
  port: art`
 ____|____
 |  /|    \
 |_|[=][=]|_
 \________/~`,
  hotel: art`
 |> GRAND |>
 |::|::|::|
 |::|::|::|
 |__|/\|__|`,
  agency: art`
 .---------.
 | <3 WOW! |
 '--||-||--'
 |_[ADS]_|_|`,
  fairground: art`
  /\  |> /\
 /__\/\ /__\
 |  ||  |  |
 -+-+ FAIR +-`,
  station: art`
    _/\_ (9)
  _/____\_||
 (__)=[o][o]
 ===========`,
  airport: art`
   __      _
  (__)  __/_
   ||  >_o_o>
 __||________`,
  bakery: art`
   (  (  )
  .-''''-.
 / BAKERY \
 |[@@]_[@@]|`,
  juice: art`
       _/
  .___/__.
  |JUICE |
   \____/`,
  salad: art`
   ,@%&,@%
 (%@&%@&%@)
  \SALADS/
   \____/`,
  catcafe: art`
  /\_____/\
 (  o . o  )
 |CAT  CAFE|
 |[__]_[__]|`,
  pizza: art`
  .-o--o-.
 (  o  o  )
 |  PIZZA  |
 |[__]_[__]|`,
  skatepark: art`
 |        |
 |\  o/  /|
 | \_=_ / |
 |___''\__|`,
  putt: art`
   \ /   |>
    X    |
   /_\ . |
 ~~|_|~~(_)~`,
  solar: art`
     \ | /
  __ --O-- __
 /#/ /#/ /#/
 |   |   |`,
  wind: art`
  \ /    \ /
 --o--  --o--
   |      |
 __|______|__`,
  water: art`
  .--.   .--.
 ( ~~ )=( ~~ )
  '--'   '--'
 |_WATER_[]_|`,
  statue: art`
     o/
    /|
    / \
  _[___]_`,
  monument: art`
      *
     /|\
     |||
  __/|||\__`,
  records: art`
   .-"""-.
  /  (o)  \
 |=RECORDS=|
 |[##]_[##]|`,
  karts: art`
  .-------.
 / o=>  o=>\
 | (=====) |
  \_<=o___/`,
  golf: art`
   |>
   |   __/\__
  .|.  |_[]_|
 (_o_)~~~~~~~`,
  zoo: art`
    __  _ _
 __/ .\( Y )
 \_ ZOO |:|
 #|#||#||:|#`,
  pool: art`
 .---------.
 |~ o~ ~ ~ |
 |-~-~-o~-~|
 '--H---H--'`,
  arcade: art`
  *ARCADE*
 |[##][##]|
 | o+  o+ |
 |__|  |__|`,
  cinema: art`
 .:MOVIES:.
 |--------|
 | |>  <| |
 |__|  |__|`,
  sports: art`
  .-------.
 /_|__|__|_\
 |  ( o )  |
 \_|__|__|_/`,
  casino: art`
  $ LUCKY $
 |[7][7][7]|
 | ()  ()  |
 |___||____|`,
  warehouse: art`
  ___/\____
 |  STORE  |
 |[==] [==]|
 |_||_|_||_|`,
  builders: art`
  __|_____
    |    |
   /|\   J
 _/_|_\_[#]`,
  fire: art`
  __(!)___
 |  FIRE  |
 |[====]| |
 |[====]|_|`,
  dump: art`
      ~  ~
   _.:;:._
 .:%;&#:%;:.
 ===========`,
};
/** Field rows at each stage of growth. */
const FIELD: Partial<Record<Good, string[]>> = {
  strawberry: ['.', ',', 'v', '%'], corn: ['.', 'i', 'l', 'Y'], pumpkin: ['.', '~', 'o', 'O'], agave: ['.', 'v', 'w', 'W'],
  apple: ['.', 't', 'T', '&'], orange: ['.', 't', 'T', 'o'], avocado: ['.', 't', 'Y', 'd'], banana: ['.', 't', 'Y', 'J'], peach: ['.', 't', 'T', '8'], almond: ['.', 't', 'T', '*'], maple: ['.', 't', 'T', '$'], olive: ['.', 't', 'Y', ':'], pineapple: ['.', ',', 'w', 'V'], coconut: ['.', 't', 'Y', 'o'], date: ['.', 't', 'Y', '"'], cranberry: ['~', '~', ';', ':'], timber: ['.', 'i', '^', 'A'], mushroom: ['.', ',', 'n', 'm'], melon: ['.', '~', 'o', '@'], wheat: ['.', ',', '|', '#'], potato: ['.', ',', 'w', '8'], carrot: ['.', '\'', 'v', 'V'], rice: ['~', 'i', '!', 'f'], saffron: ['.', ',', 'i', '*'], grape: ['.', 't', 'Y', '%'], coffee: ['.', 'i', 'f', '&'], cocoa: ['.', 'i', 'T', '0'], wool: ['.', 'o', 'e', '@'],
};
/** Upgraded structures grow a roof line at level 2 and a frontage at level 3. Each is 11 characters wide. */
const TRIM: Record<Category, { roof: [string, string]; front: string }> = {
  housing: { roof: [' ,@,   ,@, ', ',@@,,*,,@@,'], front: '@=@=[ ]=@=@' },
  agriculture: { roof: ['+-+-+-+-+-+', '#=#=#=#=#=#'], front: '#=#=[ ]=#=#' },
  manufacturing: { roof: ['  (~) (~)  ', ' (~)||(~)||'], front: '=o=o=o=o=o=' },
  food: { roof: ['\\/\\/\\/\\/\\/v', '*\\/*\\/*\\/*v'], front: '%=%=[ ]=%=%' },
  entertainment: { roof: [' *  . .  * ', '*.*.*.*.*.*'], front: '*=*=[ ]=*=*' },
  infrastructure: { roof: ['  |>   |>  ', '|> |>*|> |>'], front: '===[   ]===' },
};
export const withTrim = (pic: string, cat: Category, level: number) =>
  level < 2 ? pic : [' ' + TRIM[cat].roof[level > 2 ? 1 : 0], ...pic.split('\n').slice(-4), ...(level > 2 ? [' ' + TRIM[cat].front] : [])].join('\n');

/** Structures whose colour differs from their category. */
/** Structures with no walls to paint, and those with no roof or trim. A test checks these against the models. */
const NO_WALLS = ['camp', 'park', 'statue', 'monument', 'fairground', 'wind'], NO_TRIM = ['camp', 'park', 'statue', 'wind', 'mushroom'];
/** What can be painted. A lake only has a boathouse from level 2, and the panels of a big solar farm leave no room for its shed. */
export function paintable({ def, level }: { def: string; level: number }): PaintPart[] {
  const d = partsOf(def).at(-1)!;
  return (d === 'lake' && level < 2) || (d === 'solar' && level > 2) ? [] : [...(NO_WALLS.includes(d) ? [] : ['wall' as const]), ...(NO_TRIM.includes(d) ? [] : ['trim' as const])];
}
/** What the sim's colour names look like. */
export const PAINT: Record<Paint, string> = {
  white: '#fdfaf1', cream: '#f6e0b4', yellow: '#f3c553', orange: '#ee8d3c', brick: '#d4694a', red: '#c0443f', pink: '#eaa0ae',
  plum: '#9674b0', navy: '#40527f', blue: '#5b90b8', teal: '#5bb3a4', green: '#4f9768', sage: '#a8c3a0', wood: '#b0845a', slate: '#7f8ba0',
};
/** The background of a structure's tile. Painted walls show on it, paled so that the writing stays readable. */
export const tileColor = (x: Structure, frozen = false) => (x.paint?.wall ? `color-mix(in srgb, ${PAINT[x.paint.wall]} 62%, #fff)` : colorOf(x.def, STRUCTURES[x.def].category, frozen));
export const colorOf = (def: string, cat: Category, frozen = false) => (def === 'camp' ? '#d8cfa8' : def === 'lake' ? (frozen ? '#e3f2f8' : '#86cdee') : CATEGORY[cat].color);
/** Water that ripples, with an o for each swimmer and a line for each angler. */
export function lakeArt(beat: number, people: ('swim' | 'fish' | 'skate')[], frozen: boolean): string {
  const rows: string[][] = Array.from({ length: 4 }, (_, r) => Array.from({ length: 11 }, (_, c) => (frozen ? ((c + r * 4) % 9 ? ' ' : '/') : (c + r + beat) % 3 ? ' ' : '~')));
  people.slice(0, 9).forEach((what, i) => {
    // Anglers sit along the bank. Everyone else is out on the water, drifting a little.
    if (what === 'fish') { rows[3][(i * 4 + 1) % 11] = 'J'; return; }
    rows[(i * 2) % 3][(i * 4 + 2 + (beat + i) % 2) % 11] = what === 'swim' ? 'o' : 'x';
  });
  return rows.map((r) => ' ' + r.join('')).join('\n');
}
/** A two-in-one place looks like its main half. */
export const artFor = (def: string): string | undefined => ART[def] ?? ART[partsOf(def).at(-1)!];
export function artOf(x: Structure): string {
  if (x.buildLeft > 0) {
    const n = Math.floor((1 - x.buildLeft / x.buildTotal) * 4);
    const full = (artFor(x.def) ?? ' ________\n |      |\n |      |\n |______|').split('\n');
    return full.map((l, i) => (i >= 4 - n ? l : i === 0 ? '  /|\\  |__' : '  |#|  |  ')).join('\n');
  }
  if (!x.farm) return artFor(x.def) ?? '';
  const { phase, progress, crop } = x.farm, set = FIELD[crop]!;
  if (phase === 'till') return Array.from({ length: 4 }, (_, i) => (progress / 25 > i ? ' ==========' : ' . . . . . ')).join('\n');
  if (phase === 'plant') return Array.from({ length: 4 }, (_, i) => (progress / 25 > i ? ' .:.:.:.:.:' : ' ==========')).join('\n');
  if (phase === 'harvest') return Array.from({ length: 4 }, (_, i) => (progress / 25 > i ? ' ----------' : ' ' + (set[3] + ' ').repeat(5))).join('\n');
  if (x.def === 'greenhouse') return [' /\\/\\/\\/\\/\\', ...Array.from({ length: 3 }, (_, i) => ' |' + (set[Math.min(3, Math.floor((progress + i * 8) / 30))] + ' ').repeat(4) + '|')].join('\n');
  // Rows ripen from the front so progress is visible at a glance.
  return Array.from({ length: 4 }, (_, i) => ' ' + (set[Math.min(3, Math.floor((progress + i * 8) / 30))] + ' ').repeat(5)).join('\n');
}
export const FLAMES = ['  ( ) (  )\n (  ) )( )\n )(^)(^^)(\n(^^^)(^^^^)', '  ) ( )  (\n ( )( ( ) \n (^)(^)(^)\n(^^^^)(^^^)'];

export const GOOD_COLOR: Record<Good, string> = {
  strawberry: '#e23b50', corn: '#f4cf3d', pumpkin: '#ee7d1a', agave: '#5da58a', apple: '#c8283c', orange: '#ff9f1f', avocado: '#5c7d33', banana: '#f2d22e', peach: '#f79a72', almond: '#c08a55', maple: '#c4621d', olive: '#8a9440', pineapple: '#f0aa28', coconut: '#8b6242', cranberry: '#c3203d', crab: '#e8553d', date: '#a4532a', salt: '#eef4f7', timber: '#8a5a33',
  mushroom: '#c9b299', fish: '#7fb4cf', wheat: '#d9b44a', potato: '#a9825a', carrot: '#f08a24', rice: '#e9e4c9', melon: '#6db04a', saffron: '#d9480f', grape: '#7b3f98', coffee: '#6f4326', cocoa: '#4a2a18', wine: '#8e1b3f', wool: '#f3efe6', lumber: '#d59b5b', leather: '#8d4f2c', compost: '#4d3b2c', tins: '#9db4c2', clothes: '#4d7fd6',
  stone: '#a5a2ab', gnome: '#d8352f', copper: '#cf7a40', pots: '#b9652f', gem: '#3fc2ae',
};
export const SCENE: Record<SceneKind, string> = {
  busker: '♪ \\o/ ♪', cow: '        (__)\n /------(oo)\n/ |    |(..)\n* ||--||', balloon: '  .-"-.\n /|||||\\\n \\|||||/\n  \\|||/\n   [_]',
};
/** The Rainbow Cow, in paper colours. Her stripes run from tail to nose. */
export const RAINBOW = { orange: '#ee8d3c', yellow: '#f6cf4f', green: '#72bd62', cyan: '#56c5d8', blue: '#4a86cf', indigo: '#3f45a8', violet: '#9b57c9', black: '#33283a', pink: '#f4b0b4', paper: '#fffdf5', edge: '#d9c595' };
/** The rainbow in the sky, from the outside in. */
export const ARC = ['#d9534a', RAINBOW.orange, RAINBOW.yellow, RAINBOW.green, RAINBOW.blue, RAINBOW.violet];
export const WEATHER: Record<Weather, string> = { clear: 'Clear', cloudy: 'Cloudy', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow' };
export const WILD = ['  ^   ^\n ^^^ ^^^\n  |   |', ' ,  "   ,\n   ,  .\n "   ,  "', '   @@\n  @@@@  ,\n   ||  "', ' .   ~~~\n   ~~~~~\n  ~~~  .'];
/** The same for a desert. */
export const SANDS = ['   _\n  | | _\n|_| |_|\n  | |', '  .    .\n .   .  .\n   .   .', '  _  _\n | || |\n  \\||\'\n   ||', ' .  __  .\n  .\'  `.\n .   .  .'];
/** Natural lakes and mountains on the classic map, two of each. */
export const LAND_ART: Record<LandformKind, string[]> = {
  volcano: ['   ( )\n  /\\_/\\\n / ~~  \\\n/   ~   \\', '    ( )\n  /\\_/\\\n /   ~ \\\n/  ~    \\'],
  dune: ['     __\n  __/  \\_\n_/  . .  \\_\n . .   .  .', '    ___\n .-\'   `-.\n\' . . .   `\n .   .  . .'],
  lake: [' ~~   ~~~\n   ~~~  ~\n~~~  o>\n   ~~~  ~~', '~~~   ~~\n  ~~~~   ~\n ~   ~~~\n~~~~   ~~'],
  mountain: ['    /\\\n   /^^\\/\\\n  /    \\ \\\n /  /\\  \\ \\', '   /\\\n/\\/^^\\\n/ /    \\\n /  /\\  \\'],
};
export const SHIRTS = ['#e4572e', '#1b998b', '#f6ae2d', '#5b5fc7', '#d6498f', '#2d9cdb', '#7a9e1f', '#a0522d'];
/** Arrowheads along a path, every few blocks, for lines that only go one way. */
export function arrowsAlong(pts: Point[], way: 1 | -1, every = 3): { x: number; y: number; turn: number }[] {
  const out = []; let left = every / 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.hypot(b.x - a.x, b.y - a.y);
    for (; left < n; left += every) out.push({ x: a.x + ((b.x - a.x) * left) / n, y: a.y + ((b.y - a.y) * left) / n, turn: Math.atan2((b.y - a.y) * way, (b.x - a.x) * way) });
    left -= n;
  }
  return out;
}
/** Cuts a path into dashes, for a stretch that isn't there yet. */
export const dashesAlong = (pts: Point[], on = 0.35, off = 0.3): [Point, Point][] => pts.slice(1).flatMap((b, i) => {
  const a = pts[i], n = Math.hypot(b.x - a.x, b.y - a.y), at = (d: number) => ({ x: a.x + ((b.x - a.x) * d) / n, y: a.y + ((b.y - a.y) * d) / n });
  return Array.from({ length: Math.ceil(n / (on + off)) }, (_, k): [Point, Point] => [at(k * (on + off)), at(Math.min(n, k * (on + off) + on))]);
});
/** The shirt closest to each dye, for anyone who has bought something in it. */
const DYED: Partial<Record<Good, number>> = { strawberry: 4, pumpkin: 2, carrot: 0, saffron: 2, agave: 1, apple: 6, orange: 2, avocado: 6, banana: 2, peach: 0, almond: 7, maple: 2, olive: 6, pineapple: 2, coconut: 7, date: 7, cranberry: 4, mushroom: 7, melon: 0, grape: 3, coffee: 7, cocoa: 7, wine: 4 };
export const shirtNo = (p: { id: number; wears?: Good }) => (p.wears && DYED[p.wears]) ?? p.id % SHIRTS.length;
export const shirt = (p: { id: number; wears?: Good }) => SHIRTS[shirtNo(p)];

/** 0 at midday, 1 in the dead of night. */
export function nightAmount(t: number) {
  const m = minuteOf(t), ramp = (a: number, b: number) => clamp((m - a) / (b - a), 0, 1), sun = sunOf(t);
  return m < 720 ? 1 - ramp(sun.rise - 60, sun.rise + 60) : ramp(sun.set - 90, sun.set + 60);
}
/** The same in steps, so CSS doesn't change on every redraw. */
export const nightness = (t: number) => Math.round(nightAmount(t) * 20) / 20;
/** How many flames to draw, from 2 for a new fire to 9 when the whole place is alight. */
export const flamesOf = (x: Structure) => (x.fire ? Math.min(9, 2 + Math.floor(x.fire / 16)) : 0);
/** Whether anyone has the lights on, once it is dark. */
export function isLit(s: GameState, x: Structure, tone: Tone) {
  const d = defOf(x);
  if (nightAmount(s.time) <= 0.42 || x.ruined || x.repairLeft || x.buildLeft > 0) return false;
  return d.beds ? !!index(s).homes.get(x.id)?.some((p) => p.at === x.id && p.doing !== 'sleep') : tone === 'good' && !x.farm && !d.venue?.free;
}

/** Salt works only need to be near the sea. A few towns on Coconut Cay have a pier from when there was less beach in front of it, which has gone. */
export const hasPier = (s: GameState, x: Structure) => !!defOf(x).coast && !defOf(x).digs && onCoast(s, x.c, x.r);
/** A spot on the water, `out` from the middle of a block on the coast and `side` along the shore, in tenths of a block. `turn` faces out to sea. */
export function offshore(s: GameState, at: { c: number; r: number }, out: number, side: number) {
  const w = seaward(s, at.c, at.r) ?? { c: 0, r: 1 };
  return { x: w.c * out + w.r * side, z: w.r * out - w.c * side, turn: Math.atan2(w.c, w.r) };
}
const ease = (k: number) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
/** How far out a dock's pier ends, in a T that is `PIER.wide` across. */
export const pierEnd = (level: number) => 12.4 + level * 1.2;
export const PIER = { walk: 1.2, wide: 3.4, deep: 1.3 };
/** Where each boat ties up, along the shore and out from the end of the pier: at either end of the T, then in front. `past` is where it stops backing out, and `a` its place in the circle where they fish. */
const MOORINGS = [{ side: 2.6, out: -0.9, past: 2.6, a: -Math.PI / 6 }, { side: -2.6, out: -0.9, past: 2.6, a: (-5 * Math.PI) / 6 }, { side: 0, out: 1.9, past: 4.2, a: Math.PI / 2 }];
/** How far along its trip a dock's boats should be, from 0 to 1. At both ends they are tied up, which is where they wait when nobody is working or there is a storm. */
export const boatTrip = (s: GameState, x: Structure) => { const p = x.progress / 100; return index(s).onDuty.get(x.id)?.length && isUsable(x) && !stormBound(s, x) ? p : p < 0.5 ? 0 : 1; };
/**
 * Where a dock's boats are at some point of the trip, and which way they point. There is one for each level. They come in bow first and back out
 * again, and only turn once they are clear of the pier.
 */
export function boatsAt(s: GameState, x: Structure, trip: number) {
  const sea = offshore(s, x, 1, 0).turn, end = pierEnd(x.level), go = (t: number) => { const k = ease(Math.min(t, 1 - t) / 0.22); return { k, away: clamp((k - 0.35) / 0.65, 0, 1) }; };
  // How far out and along the shore. Once round, and back where it started, so that they never cross each other.
  const at = (m: (typeof MOORINGS)[number], t: number) => {
    const { k, away } = go(t), a = m.a + ease((t - 0.12) / 0.76) * Math.PI * 2, home = end + m.out, past = end + m.past;
    return { out: home + (past - home) * clamp(k / 0.35, 0, 1) + (23 + Math.sin(a) * 3.2 - past) * away, side: m.side + (Math.cos(a) * 3.2 - m.side) * away };
  };
  const { k, away } = go(trip), turned = ease((away - 0.25) / 0.35), lap = Math.PI * 2;
  return MOORINGS.slice(0, x.level).map((m) => {
    const q = at(m, trip), a = at(m, trip - 0.002), b = at(m, trip + 0.002);
    // How far to swing round from pointing at the town. It is half a turn on the way out, always the same way, and hardly any on the way back.
    const way = Math.atan2(b.side - a.side, b.out - a.out) - Math.PI, swing = trip < 0.5 ? ((way % lap) + lap) % lap : Math.atan2(Math.sin(way), Math.cos(way));
    return { ...offshore(s, x, q.out, q.side), turn: sea + Math.PI + swing * turned, out: k > 0 };
  });
}
export const boatSpots = (s: GameState, x: Structure) => boatsAt(s, x, boatTrip(s, x));
/** The ship's place beside its pier, and where it turns round. */
const BERTH = { out: 17, side: -0.35, turn: 25, far: 28 };
function shipSpot(s: GameState, x: Structure, t: number, side = BERTH.side): LineSpot {
  const at = (out: number, turn: number, up = 1): LineSpot => { const q = offshore(s, x, out, side); return { kind: 'ship', x: q.x, y: 0, z: q.z, turn: q.turn + turn, pitch: 0, up }; };
  // It comes in bow first. On its way out it backs off, turns round and sails away.
  if (t < 0) return at(BERTH.far + (BERTH.out - BERTH.far) * (1 - (t / 60) ** 2), Math.PI, ease((t + 60) / 9));
  if (t < 240) return at(BERTH.out, Math.PI);
  const q = (t - 240) / 60;
  return q < 0.45 ? at(BERTH.out + (BERTH.turn - BERTH.out) * ease(q / 0.45), Math.PI) : at(BERTH.turn + (BERTH.far - BERTH.turn) * ease((q - 0.7) / 0.3), Math.PI * (1 - ease((q - 0.45) / 0.3)), ease((1 - q) / 0.15));
}

/** Other towns' ships tie up on the far side of the pier. */
const GUEST = 5.2;
/** The cargo ships to be seen at a port: its own, unless it is away, and any that have come from another island. */
export function cargoShips(s: GameState, x: Structure, now: number): (LineSpot & { from: number })[] {
  const out: (LineSpot & { from: number })[] = [], v = x.ship;
  const see = (t: number | null, side: number, from: number) => { if (t !== null && t > -60 && t < 300) out.push({ ...shipSpot(s, x, t, side), from }); };
  // `t` is minutes since it came in, as for a cruise ship, and leaving starts at 240.
  see(!v || v.leg === 'port' ? 0 : v.leg === 'out' ? 240 + now - v.since : v.leg === 'back' ? now - v.due : null, BERTH.side, -1);
  for (const { from, ship } of s.kin?.calls ?? []) see(ship.leg === 'there' ? 0 : ship.leg === 'out' ? now - ship.due : 240 + now - ship.since, GUEST, from);
  return out;
}

/** Where a train, plane or ship is on its way in or out, in tenths of a block from the middle of the place it stops at. Null when there is none. */
export interface LineSpot { /** How much of a ship has folded up out of the sea. */ up?: number; kind: LineKind; x: number; y: number; z: number; /** Which way it faces, and how far its nose is up. */ turn: number; pitch: number }
const RUNWAY = 1.9, STREET = 5;
/** Planes come and go over the street, clear of the buildings, and swing across to the runway. */
const lane = (x: number) => { const k = clamp((Math.abs(x - 0.9) - 2.5) / 9, 0, 1); return RUNWAY + (STREET - RUNWAY) * k * k * (3 - 2 * k); };
const flying = (x: number, y: number, pitch: number): LineSpot => ({ kind: 'plane', x, y: 0.2 + y, z: lane(x), turn: Math.atan2(-0.2, lane(x - 0.2) - lane(x)), pitch });
export function lineSpot(s: GameState, x: Structure, now: number): LineSpot | null {
  const by = defOf(x).line!.by, plane = by === 'plane', [before, after] = { train: [12, 42], plane: [55, 85], ship: [60, 300] }[by];
  if (lineWait(s, x)) return null;
  const t = timesOf(x).map((q) => now - q).find((q) => q > -before && q < after);
  if (t === undefined) return null;
  if (by === 'ship') return shipSpot(s, x, t);
  if (!plane) {
    const k = t < 0 ? 1 - (t / before) ** 2 : t < 30 ? 1 : 1 - ((t - 30) / 12) ** 2;
    return { kind: 'train', x: -1.75 + k * 3.4, y: 0.16, z: -1.9, turn: Math.PI / 2, pitch: 0 };
  }
  // In from the east, a short stop, and away to the west.
  if (t < 0) { const p = Math.max(0, (-t - 7) / 48); return flying(0.9 + (1.6 * Math.min(7, -t)) / 7 + p * 75, p * 22, p > 0 ? 0.06 : 0); }
  if (t < 30) return flying(0.9, 0, 0);
  const q = (t - 30) / 55, up = Math.max(0, q - 0.16);
  return flying(0.9 - q * q * 95, up * 30, up ? 0.24 : 0);
}

/** What a district's sign says under its name. */
export const districtSign = (s: GameState, id: string) => (districtState(s, id) === 'sale' ? `$${districtCost(s).toLocaleString('en-US')}` : districtWait(s, id)?.startsWith('Buy') ? 'Not for sale yet' : 'No road there yet');

export interface RoadLabel { name: string; /** The middle of the stretch it is painted on, in blocks. */ x: number; y: number; /** Whether it runs north to south. */ up: boolean }
/** Where road names are painted: once on each road in each district, somewhere the road exists. */
export function roadLabels(s: GameState): RoadLabel[] {
  const out = new Map<string, RoadLabel>();
  /** The usual spot if there is road there, or the middle of the longest stretch. */
  const spot = (from: number, n: number, usual: number, has: (i: number) => boolean) => {
    if (has(from + usual)) return from + usual;
    let best = -1, len = 0;
    for (let i = from, run = 0; i < from + n; i++) { run = has(i) ? run + 1 : 0; if (run > len) { len = run; best = i - ((run - 1) >> 1); } }
    return len ? best : null;
  };
  for (const d of islandOf(s).districts) if (s.districts.includes(d.id)) {
    const { c0: c, r0: r, cols, rows } = districtLand(s, d);
    for (let y = r; y <= r + rows; y++) { const x = spot(c, cols, 2, (i) => hasStreet(s, i, y)); if (x !== null) out.set(`s${c},${y}`, { name: streetName(s, y), x: x + 0.5, y, up: false }); }
    for (let x = c; x <= c + cols; x++) { const y = spot(r, rows, 1, (i) => hasAvenue(s, x, i)); if (y !== null) out.set(`a${x},${r}`, { name: avenueName(s, x), x, y: y + 0.5, up: true }); }
  }
  // Districts that don't line up can put the same name twice in nearly the same place.
  const all = [...out.values()]; return all.filter((l, i) => !all.some((k, j) => j < i && k.name === l.name && k.up === l.up && Math.abs(k.x - l.x) + Math.abs(k.y - l.y) < 3));
}

export const RIDES: Record<TransitKind, string> = { bus: 'Buses', subway: 'Subway' };
/** One for each line a town can have. White lettering has to show up on all of them. */
export const LINE_COLOURS: Record<TransitKind, string[]> = { bus: ['#c8402f', '#2668b8', '#b8650c', '#7446ad', '#1b7d5c', '#b8367c'], subway: ['#0f76a8', '#bf3f3f', '#39803a', '#8a49a6'] };
/** How green to make a corner, from 0 to 3, by how many trips start or end near it. */
export const busyness = (trips: number, most: number) => (trips < 4 ? 0 : Math.ceil((trips / Math.max(most, 30)) * 3));

type Goal = ReturnType<typeof activeGoals>[number];
/** An amount of whatever a goal counts, in dollars if that is what it is. */
const amount = (q: Goal, n: number) => `${q.goal.metric === 'sales' || q.goal.metric === 'exports' ? '$' : ''}${Math.floor(n).toLocaleString('en-US')}`;
export const goalCount = (q: Goal) => amount(q, q.now);
export const goalLeft = (q: Goal) => amount(q, Math.ceil(q.goal.target - q.now));
/** What the blimp's banner says about a goal: something to shout, and how close it is. */
export function goalShout(q: Goal): [string, string] {
  const n = amount(q, q.goal.target), prize = `$${q.goal.cash.toLocaleString('en-US')}`, f = q.now / q.goal.target, left = goalLeft(q);
  const big: Partial<Record<Goal['goal']['metric'], string>> = { pop: `Let's get to ${n} residents!`, sales: `Let's ring up ${n} in sales!`, exports: `Ship ${n} of goods!`, visitors: `${n} visitors or bust!`, built: `Let's put up ${n} buildings!`, rating: `Let's hit a rating of ${n}!` };
  return [q.goal.target > 1 && big[q.goal.metric] || `${q.goal.text}!`, f >= 0.9 ? `So close! ${left} more for ${prize}` : f >= 0.5 ? `Over halfway! ${left} to go for ${prize}` : `${prize} up for grabs, ${left} to go`];
}
