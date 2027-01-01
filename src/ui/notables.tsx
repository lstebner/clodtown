/** How each notable person looks, as cut paper. The map, the cards and the stamps all draw from the same pieces. */
type Piece = [colour: string, path: string];
interface Look { /** Behind them on their stamp. */ bg: string; shirt: string; skin: string; hair: string; /** Hair that shows past the usual round cut. */ locks?: string; front: Piece[]; /** What can also be seen from behind, such as a hat. */ hat?: Piece[] }
const oval = (x: number, y: number, a: number, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0z`;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const poly = (...q: number[]) => `M${q.join(' ')}z`;
const DARK = '#33283a', LIGHT = '#fffdf5', GOLD = '#f3c553', RED = '#d8404c';
const specs = (c = DARK): Piece => [c, `${box(21, 24, 9, 7)}${box(33, 24, 9, 7)}${box(29, 26, 5, 2)}`];
const smile: Piece = [DARK, 'M27 33q4.5 5 9 0z'], tash = (c: string): Piece => [c, 'M31.5 31q-4 -2 -9 2q4 3 9 1q5 2 9 -1q-5 -4 -9 -2z'];

/** Drawn 64 wide and 94 high, with the head at 31.5, 27. */
const LOOKS: Record<string, Look> = {
  'n-mayor': { bg: '#f7b6a0', shirt: '#40527f', skin: '#f6d1ae', hair: '#e8eaee', front: [[LIGHT, poly(27, 38, 36, 38, 31.5, 50)], [RED, poly(18, 52, 21, 42, 47, 64, 48, 71)], [GOLD, oval(40, 61, 4)], tash('#e8eaee')], hat: [['#2f3557', `${oval(31.5, 15, 20, 3.5)}${box(20, 3, 23, 12)}`], [RED, box(20, 10, 23, 3)]] },
  'n-farmer': { bg: '#a9d68a', shirt: '#7d5a9c', skin: '#f2c39b', hair: '#d9dce2', locks: oval(31.5, 45, 7), front: [['#4f7fa8', `${box(22, 52, 20, 19)}${box(23, 39, 4, 14)}${box(36, 39, 4, 14)}`], specs('#8d6440'), smile], hat: [['#ecc65f', `${oval(31.5, 16, 26, 5)}M19 16a12.5 12 0 0 1 25 0z`], ['#6fb562', box(19, 11.5, 25, 3.5)]] },
  'n-chef': { bg: '#ffd967', shirt: '#fffaf0', skin: '#c98d62', hair: '#2a2430', front: [['#e2455a', poly(23, 38, 40, 38, 36, 46, 27, 46)], [DARK, `${oval(28, 52, 1.5)}${oval(35, 52, 1.5)}${oval(28, 60, 1.5)}${oval(35, 60, 1.5)}`], tash('#2a2430')], hat: [['#ece6da', box(20, 10, 23, 8)], ['#fffaf0', `${oval(22, 9, 7)}${oval(41, 9, 7)}${oval(31.5, 8, 6.5)}`]] },
  'n-dj': { bg: '#b6a4e8', shirt: '#2f9c95', skin: '#8a5a3c', hair: '#2a2430', front: [[GOLD, oval(31.5, 54, 5)], ['#2f9c95', oval(31.5, 54, 2)], [DARK, `${box(20, 23.5, 10.5, 6)}${box(32.5, 23.5, 10.5, 6)}${box(29, 24, 5, 2)}`], [LIGHT, 'M27 33q4.5 4 9 0z']], hat: [['#ee6a3c', 'M12 25a19.5 20 0 0 1 39 0h-4a15.5 16 0 0 0 -31 0z'], ['#fffdf5', `${oval(14, 27, 5, 7)}${oval(49, 27, 5, 7)}`]] },
  'n-foreman': { bg: '#a8cfe8', shirt: '#ee8a34', skin: '#f2c39b', hair: '#b5532f', front: [['#f7ee7a', `${box(19, 39, 5, 32)}${box(39, 39, 5, 32)}${box(17, 57, 29, 5)}`], ['#b5532f', 'M18.5 28a13 13 0 0 0 26 0l-4 3q-9 -3 -18 0z'], [LIGHT, 'M28 34h7v2h-7z']], hat: [['#f6c62f', 'M15 18a16.5 15 0 0 1 33 0z'], ['#e0a91c', `${box(12, 16.5, 39, 4)}${box(28.5, 4, 6, 13)}`]] },
  'n-bees': { bg: '#ffe29a', shirt: '#f7f1de', skin: '#f6d1ae', hair: '#e0b05a', locks: `${oval(17, 36, 6, 10)}${oval(46, 36, 6, 10)}`, front: [['#f3c553', oval(44, 58, 6, 4.5)], [DARK, `${box(41, 54.5, 2, 7)}${box(45, 54.5, 2, 7)}`], [LIGHT, `${oval(42, 52, 3, 2)}${oval(47, 52, 3, 2)}`], smile], hat: [['#f2ead0', `${oval(31.5, 15, 27, 4.5)}M19 15a12.5 11 0 0 1 25 0z`], ['#8d6440', box(19, 11, 25, 3)]] },
  'n-coach': { bg: '#f5a9a0', shirt: '#d8404c', skin: '#8a5a3c', hair: '#2a2430', front: [[LIGHT, `${box(20, 44, 3, 27)}${box(40, 44, 3, 27)}`], [DARK, poly(25, 38, 27, 38, 32, 52, 36, 38, 38, 38, 33, 55, 31, 55)], [GOLD, oval(32, 56, 4, 3)], [LIGHT, 'M26 32h11q-5.5 7 -11 0z']], hat: [[LIGHT, box(15, 15, 33, 6)], ['#3f8fd0', box(15, 17, 33, 2)]] },
  'n-trucker': { bg: '#9fd6cf', shirt: '#b8323f', skin: '#f2c39b', hair: '#b5532f', locks: `${oval(16, 38, 6, 13)}${oval(47, 38, 6, 13)}`, front: [['#4f7fa8', `${box(22, 55, 20, 16)}${box(24, 40, 4, 16)}${box(36, 40, 4, 16)}`], smile], hat: [['#3f8a63', 'M16 19a15.5 15 0 0 1 31 0z'], ['#2f6a4c', oval(31.5, 19, 19, 3.5)], [LIGHT, oval(31.5, 11, 6, 4.5)]] },
  'n-duchess': { bg: '#f3b6c6', shirt: '#8e4f9e', skin: '#f6d1ae', hair: '#6b3f2c', locks: `${oval(31.5, 7, 9, 6)}${oval(15, 33, 6, 9)}${oval(48, 33, 6, 9)}`, front: [[LIGHT, [22, 26, 31.5, 37, 41].map((x, i) => oval(x, [42, 45, 46.5, 45, 42][i], 2.4)).join('')], [RED, oval(31.5, 34, 3.5, 2)]], hat: [[GOLD, poly(18, 17, 18, 7, 24, 12, 31.5, 3, 39, 12, 45, 7, 45, 17)], ['#4fb3d9', oval(31.5, 12.5, 2.4)]] },
  'n-captain': { bg: '#a9d3ee', shirt: '#2f3f66', skin: '#f2c39b', hair: '#fffaf0', front: [['#fffaf0', 'M17.5 26a14 20 0 0 0 28 0l-4 5q-10 -4 -20 0z'], [DARK, 'M28 34h7v2h-7z'], [GOLD, `${oval(26, 58, 1.8)}${oval(37, 58, 1.8)}${oval(26, 65, 1.8)}${oval(37, 65, 1.8)}`]], hat: [['#fffdf5', 'M14 13q17.5 -16 35 0l-4 5h-27z'], ['#2f3f66', `${box(18, 14, 27, 5)}${oval(31.5, 19, 15, 2.5)}`], [GOLD, oval(31.5, 11, 3.5)]] },
  'n-maps': { bg: '#d9cf9f', shirt: '#8a7a4e', skin: '#c98d62', hair: '#e8eaee', locks: `${oval(15, 19, 9)}${oval(48, 19, 9)}${oval(22, 10, 8)}${oval(41, 10, 8)}`, front: [[RED, `${poly(31.5, 42, 24, 38, 24, 46)}${poly(31.5, 42, 39, 38, 39, 46)}`], [LIGHT, `${oval(26.5, 27, 5.5)}${oval(36.5, 27, 5.5)}`], [DARK, `${oval(26.5, 27, 1.8)}${oval(36.5, 27, 1.8)}`], [DARK, box(28, 34.5, 7, 1.6)]] },
  'n-chief': { bg: '#ffc09a', shirt: '#4a4536', skin: '#8a5a3c', hair: '#2a2430', front: [['#f7ee7a', `${box(16, 54, 31, 3.5)}${box(14.5, 63, 34, 3.5)}`], [GOLD, oval(40, 47, 3)], smile], hat: [[RED, `M17 18a14.5 15 0 0 1 29 0z${oval(31.5, 18.5, 21, 4)}`], [GOLD, poly(26, 5, 37, 5, 37, 13, 31.5, 17, 26, 13)], ['#b32f3b', box(30, 3, 3, 4)]] },
  'n-broom': { bg: '#c3dcae', shirt: '#4f9768', skin: '#f6d1ae', hair: '#4a2f27', front: [['#a87b50', box(51, 20, 3, 52)], ['#ecc65f', poly(47, 70, 58, 70, 61, 88, 44, 88)], [LIGHT, box(23, 50, 8, 6)], tash('#4a2f27')], hat: [['#6f7f8c', `M15 17q2 -13 17 -13t17 13z`], ['#5a6873', oval(33, 17.5, 19, 3)]] },
  'n-tools': { bg: '#a8dbe8', shirt: '#3f7fb0', skin: '#c98d62', hair: '#d9dce2', locks: oval(31.5, 5, 8, 6), front: [['#8d9aa6', `${box(40, 44, 4, 20)}${oval(42, 43, 5)}`], ['#3f7fb0', box(40.5, 37, 3, 6)], smile], hat: [['#8d6440', box(15, 15, 33, 4)], [GOLD, `${oval(24.5, 16, 6.5)}${oval(38.5, 16, 6.5)}`], ['#d9f2fa', `${oval(24.5, 16, 4)}${oval(38.5, 16, 4)}`]] },
  'n-opera': { bg: '#e8a0b4', shirt: '#b8323f', skin: '#8a5a3c', hair: '#5d2a3a', locks: `${oval(14, 30, 9, 12)}${oval(49, 30, 9, 12)}${oval(31.5, 11, 14, 9)}`, front: [[GOLD, `${oval(19, 36, 2.4, 3.5)}${oval(44, 36, 2.4, 3.5)}${oval(31.5, 46, 3.4)}`], [DARK, oval(31.5, 34.5, 4, 3.6)], ['#e2455a', oval(31.5, 36.4, 2.6, 1.5)], ['#fffdf5', poly(8, 50, 16, 40, 22, 47, 15, 71, 8, 66)]], hat: [['#e2455a', `${oval(44, 10, 5)}${oval(50, 14, 4)}${oval(44, 16, 4)}`], [GOLD, oval(46, 13, 2.2)]] },
  'n-clover': { bg: '#9fe0a8', shirt: '#3f9a5a', skin: '#f6d1ae', hair: '#dd7146', front: [['#dd7146', 'M18 28a13.5 15 0 0 0 27 0l-3.5 4q-10 -4 -20 0z'], [LIGHT, 'M27.5 33.5h8q-4 4 -8 0z'], [GOLD, poly(28, 40, 35, 40, 31.5, 50)]], hat: [['#2f7f48', `M18 16q0 -13 13.5 -13t13.5 13z${oval(31.5, 16.5, 21, 3.6)}`], ['#a9ec8c', `${oval(28, 9, 2.8)}${oval(35, 9, 2.8)}${oval(31.5, 6, 2.8)}${oval(31.5, 12, 2.2)}`]] },
};
/** Their place along the row of them on the map's sheet of cut-outs. */
export const NOTABLE_IDS = Object.keys(LOOKS);

/** All the pieces of one person, back to front. */
export function notablePieces(id: string, back = false): Piece[] {
  const q = LOOKS[id], hair: Piece = [q.hair, oval(31.5, 23, 17) + (q.locks ?? '')];
  const body: Piece[] = [['#4a4c60', box(20, 64, 9, 25) + box(34, 64, 9, 25)], [q.shirt, poly(22, 38, 41, 38, 49, 71, 14, 71)]];
  if (back) return [...body, [q.skin, box(27, 34, 9, 7)], [q.hair, hair[1] + oval(31.5, 27, 14)], ...(q.hat ?? [])];
  return [hair, ...body, [q.skin, oval(31.5, 27, 13)], [DARK, oval(27, 27, 1.8) + oval(36, 27, 1.8)], ...(q.hat ?? []), ...q.front];
}
export const notableColour = (id: string) => LOOKS[id].bg;

/** Head and shoulders. `hidden` leaves only the outline, for someone the town hasn't met. */
export function Portrait({ id, hidden }: { id: string; hidden?: boolean }) {
  const pieces = notablePieces(id);
  return <svg class={`portrait ${hidden ? 'hidden' : ''}`} viewBox="2 -3 60 68" aria-hidden="true">
    {!hidden && pieces.map(([, d], i) => <path key={`e${i}`} d={d} fill="#fffdf5" stroke="#fffdf5" stroke-width="5" stroke-linejoin="round" />)}
    {pieces.map(([c, d], i) => <path key={i} d={d} fill={hidden ? 'currentColor' : c} />)}
  </svg>;
}
