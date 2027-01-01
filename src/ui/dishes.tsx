/** A little picture of anything a resident might invent, drawn from what it is served in and what went into it. Each fits a 40 by 40 box. */
import type { JSX } from 'preact';
import type { Invention } from '../sim';
import { VESSEL, mixOf, type Vessel } from './vessels';

const p = (d: string, fill: string) => <path d={d} fill={fill} />;
const o = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill} />;
const e = (x: number, y: number, rx: number, ry: number, fill: string) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} />;
const l = (d: string, color: string, w = 2.5) => <path d={d} fill="none" stroke={color} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />;
const CHINA = '#5b90b8', CRUST = '#d99a4e', DARK = '#b97a35', CREAM = '#fff7e8', CHERRY = '#d8352f';

const DRAW: Record<Vessel, (a: string, b: string) => JSX.Element> = {
  glass: (a, b) => <>{l('M22 16L29 3', CHERRY, 2.6)}{p('M8 11h24l-3.500 26h-17z', '#dcecf2')}{p('M9.700 16h20.600l-2.600 19h-15.400z', a)}{p('M9.700 16h20.600l-.700 5H10.400z', b)}{o(31, 12, 5, b)}{o(31, 12, 2.6, a)}</>,
  shake: (a, b) => <>{l('M24 12L30 1', CHERRY, 2.6)}{p('M9 15h22l-4 20H13z', a)}{p('M11 35h18v3H11z', '#dcecf2')}{p('M10.400 22h19.200l-.800 4H11.200z', b)}{o(13, 13, 5, CREAM)}{o(27, 13, 5, CREAM)}{o(20, 10, 7, CREAM)}{o(19, 4, 3, CHERRY)}</>,
  mug: (a, b) => <>{l('M28 17c10-2 10 12-1 12', CHINA, 3.6)}{p('M6 13h24l-2 20c0 3-20 3-20 0z', CHINA)}{e(18, 13, 12, 4, a)}{o(15, 11.5, 3.6, b)}{o(21, 11, 3.6, b)}{l('M13 6c-2-2 2-3 0-5M22 6c-2-2 2-3 0-5', '#a9b6c4', 1.8)}</>,
  bowl: (a, b) => <>{e(20, 17, 17, 6, a)}{o(13, 15, 3.4, b)}{o(21, 13.5, 3.8, b)}{o(28, 16, 3.2, b)}{p('M3 17h34c0 11-7 18-12 18H15C10 35 3 28 3 17z', CHINA)}{p('M4 21h32l-1 4H5z', '#dff0f8')}</>,
  cone: (a, b) => <>{p('M11 19h18l-9 20z', CRUST)}{l('M14 23l9 9M26 23l-9 9', DARK, 1.6)}{o(20, 17, 9.5, a)}{o(20, 8, 7, b)}{o(20, 2.8, 2.6, CHERRY)}</>,
  sundae: (a, b) => <>{o(12, 15, 7.5, a)}{o(28, 15, 7.5, a)}{o(20, 11, 8, b)}{o(20, 3.5, 2.8, CHERRY)}{p('M4 18h32c-1 8-7 12-13 13v4h6v3H11v-3h6v-4C11 30 5 26 4 18z', '#dcecf2')}{p('M7 20h26c-2 5-7 8-13 8S9 25 7 20z', a)}</>,
  jar: (a, b) => <>{p('M9 4h22v6H9z', b)}{p('M8 11h24c3 2 3 5 3 8v14c0 3-2 4-4 4H9c-2 0-4-1-4-4V19c0-3 0-6 3-8z', a)}{p('M10 19h20v11H10z', CREAM)}{o(20, 24.5, 3.4, b)}{l('M9 15v3', '#fff9', 2.4)}</>,
  pie: (a, b) => <>{e(20, 20, 17, 9, CRUST)}{e(20, 19, 13.5, 6.5, a)}{l('M11 15l14 9M17 13l13 8M29 15l-14 9M23 13l-13 8', CRUST, 2.4)}{o(20, 18, 3, b)}{p('M3 21c2 8 6 12 9 12h16c3 0 7-4 9-12-4 9-30 9-34 0z', DARK)}</>,
  plate: (a, b) => <>{e(20, 29, 18, 7, '#dfe7ee')}{e(20, 28, 14, 5, '#fff')}{o(12, 25, 6, a)}{o(28, 25, 6, a)}{o(20, 27, 6, b)}{o(16, 17, 6, b)}{o(24, 17, 6, a)}{[[10, 23], [26, 23], [22, 15]].map(([x, y]) => o(x, y, 1.5, '#fff8'))}</>,
  loaf: (a, b) => <>{p('M4 20c0-8 7-11 16-11s16 3 16 11c0 3-2 4-2 5v8H6v-8c0-1-2-2-2-5z', CRUST)}{p('M8 21c0-5 5-8 12-8s12 3 12 8c0 2-1 3-1 4v5H9v-5c0-1-1-2-1-4z', '#f7dfae')}{[[14, 19, a], [22, 17, b], [27, 22, a], [18, 25, a], [24, 27, b], [13, 26, b]].map(([x, y, c]) => o(+x, +y, 2.3, String(c)))}</>,
  buns: (a, b) => <>{p('M8 24h24l-3 12H11z', DARK)}{l('M14 26l1 9M20 26v9M26 26l-1 9', CRUST, 1.8)}{p('M5 23C5 13 12 7 20 7s15 6 15 16c-4 4-26 4-30 0z', a)}{[[13, 17], [20, 12], [27, 17], [20, 20]].map(([x, y]) => o(x, y, 2.2, b))}</>,
  ring: (a, b) => <>{o(20, 20, 16.5, CRUST)}{p('M20 5c9 0 15 6 15 13 0 3-3 3-4 6s-4 2-6 5-5 1-8 2-5-3-8-4-4-5-4-9C5 11 11 5 20 5z', a)}{o(20, 19, 5.5, DARK)}{o(20, 19.5, 4.6, CREAM)}{l('M12 11l2 2M25 9l2 2M10 20l3-1M29 20l2-2M15 28l2-2M26 27l-1-2', b, 2.4)}</>,
  bag: (a, b) => <>{e(13, 10, 6, 4.5, a)}{e(26, 9, 6, 4.5, a)}{e(20, 6, 6, 4.5, CRUST)}{p('M6 12h28l-2 25H8z', b === '#fff3dc' ? CHERRY : b)}{p('M7 18h26l-.800 9H7.800z', CREAM)}{o(20, 22.5, 3.2, a)}</>,
  skewer: (a, b) => <>{l('M4 36L36 4', DARK, 2.6)}{([[10.5, 29.5, a], [17, 23, b], [23.5, 16.5, a], [30, 10, b]] as const).map(([x, y, c]) => o(x, y, 5.4, c))}{[[9, 28], [15.5, 21.5], [22, 15], [28.5, 8.5]].map(([x, y]) => o(x, y, 1.3, '#fff8'))}</>,
  taco: (a, b) => <>{p('M3 30C3 16 11 8 21 8s17 9 17 22z', '#f0b552')}{([[9, 19, a], [15, 12, b], [22, 9, a], [29, 12, b], [34, 20, a]] as const).map(([x, y, c]) => o(x, y, 4.6, c))}{p('M2 32c0-12 7-19 16-19s16 7 16 19z', '#f6c76c')}{[[12, 24], [20, 20], [25, 27]].map(([x, y]) => o(x, y, 1.4, CRUST))}</>,
  scarf: (a, b) => <>{p('M22 14h9l2 22h-9z', a)}{p('M22.600 20h9l.400 4h-9zM23.300 28h9l.400 4h-9z', b)}{l('M25 37v2M29 37v2M32 37v2', a, 1.8)}{p('M5 11c5-7 25-7 30 0 1 6-5 9-15 9S4 17 5 11z', a)}{p('M9 11c5-3 17-3 22 0-4 4-18 4-22 0z', b)}</>,
  sweater: (a, b) => <>{p('M13 5l-8 4-4 20h7l2-9v16h20V20l2 9h7L35 9l-8-4c-2 4-12 4-14 0z', a)}{p('M10 17h20v3H10zM10 23h20v3H10z', b)}{p('M10 33h20v4H10zM13 5c2 4 12 4 14 0l2 1c-3 6-15 6-18 0z', b)}</>,
  hat: (a, b) => <>{e(20, 29, 18, 6, a)}{p('M9 28C9 12 13 6 20 6s11 6 11 22c-4 3-18 3-22 0z', a)}{p('M9 22c5 3 17 3 22 0v6c-4 3-18 3-22 0z', b)}</>,
  jacket: (a, b) => <>{p('M13 4L4 9 1 30h7l2-9v16h20V21l2 9h7L36 9l-9-5-7 5z', a)}{l('M20 11v25', CREAM, 1.8)}{p('M13 4l7 5-4 8-6-10zM27 4l-7 5 4 8 6-10z', b)}{o(14, 27, 1.5, CREAM)}{o(26, 27, 1.5, CREAM)}</>,
  boots: (a, b) => <>{p('M4 5h11v19c4 1 5 4 5 8H4z', a)}{p('M20 5h11v19c5 1 6 4 6 8H20z', a)}{p('M4 32h16v4H4zM21 32h16v4H21z', b)}{p('M4 5h11v4H4zM20 5h11v4H20z', b)}{l('M9 14h5M9 19h5M25 14h5M25 19h5', CREAM, 1.8)}</>,
};
export const Dish = ({ d, size = 34 }: { d: Pick<Invention, 'form' | 'goods'>; size?: number }) => <svg class="dish" aria-hidden="true" width={size} height={size} viewBox="0 0 40 40">{DRAW[VESSEL[d.form]](...mixOf(d.goods))}</svg>;
