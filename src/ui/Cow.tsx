/** The Rainbow Cow, cut from card. Redrawn from the pixel art in Farmhand, ten units to a pixel, so the stripes and patches are where they are on the original. */
import { useId } from 'preact/hooks';
import { RAINBOW } from './theme';

const { orange, yellow, green, cyan, blue, indigo, violet, black, pink, paper, edge } = RAINBOW;
const BODY = 'M152 168H300V362H62Q48 362 48 348V262Q48 236 72 220Z';
const HEAD = 'M308 168H396Q426 168 426 198V322Q426 346 402 346H302Q278 346 278 322V198Q278 168 308 168Z';
const MUZZLE = 'M330 290H400Q436 290 436 324T400 362H330Q294 362 294 326T330 290Z';
const LEGS: [string, string, string][] = [
  ['M104 340H136V396H104Z', 'M104 388H136V414H104Z', orange], ['M344 340H376V396H344Z', 'M344 388H376V414H344Z', violet],
  ['M50 330H86V408H50Z', 'M50 400H86V428H50Z', orange], ['M296 330H332V408H296Z', 'M296 400H332V428H296Z', indigo],
];
const TAIL = 'M56 242Q20 244 20 304', TUFT = 'M20 296Q36 318 28 346H12Q4 318 20 296Z';
const EARS = ['M298 190Q246 196 240 166Q240 148 268 148Q300 148 310 176Z', 'M402 186Q408 150 438 148Q466 150 464 176Q458 198 420 196Z'];
const UDDER = 'M88 346H124V362Q124 378 106 378T88 362Z';
/** Strips of card, from the left: where each begins, and its colour. */
const STRIPES: [number, string][] = [[0, orange], [106, yellow], [158, green], [208, cyan], [260, blue]], FACE: [number, string][] = [[270, orange], [308, yellow], [338, green], [368, cyan], [398, blue]];
/** One piece of card. `line` draws along the path this thick instead of filling it, `within` trims it to another shape, and `fade` is how solid it is. */
interface Piece { d: string; c: string; line?: number; within?: 'body' | 'head'; fade?: number }
const strips = (of: [number, string][], within: 'body' | 'head'): Piece[] => of.flatMap(([x, c], i) => [{ d: `M${x} 150h200v220h-200z`, c, within }, ...(i ? [{ d: `M${x} 150h4v220h-4z`, c: '#fff', within, fade: 0.35 }] : [])]);
const round = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const SHADE = '#1b1030', CLIPS = { body: BODY, head: HEAD };
/** Everything she is made of, from the back to the front. She fills 0 to 470 across and 140 to 430 down. */
const PIECES: Piece[] = [
  { d: TAIL, c: black, line: 10 }, { d: TUFT, c: yellow }, { d: 'M10 322H30Q31 334 28 346H12Q9 334 10 322Z', c: cyan }, { d: UDDER, c: pink },
  ...LEGS.flatMap(([leg, hoof, c]) => [{ d: leg, c }, { d: hoof, c: black }]),
  ...strips(STRIPES, 'body'),
  ...['M40 300V200L150 150H166Q166 190 130 214Q112 240 84 244Q66 252 62 276Z', 'M228 160H310V232Q276 236 262 212Q232 204 228 160Z', 'M206 262Q232 240 264 252Q300 258 300 296Q296 340 252 342Q216 344 204 316Q190 286 206 262Z'].map((d): Piece => ({ d, c: black, within: 'body' })),
  // The head is a second layer, so it throws a little shadow on the body.
  { d: 'M301 174H389Q419 174 419 204V328Q419 352 395 352H295Q271 352 271 328V204Q271 174 301 174Z', c: SHADE, fade: 0.22 },
  ...EARS.map((d) => ({ d, c: black })), ...strips(FACE, 'head'),
  ...[322, 386].flatMap((x) => [{ d: round(x - 21, 188, 42, 50, 15), c: black }, { d: round(x - 14, 195, 28, 36, 10), c: paper }, { d: round(x - 5, 207, 11, 24, 5), c: black }]),
  { d: 'M330 285H400Q436 285 436 319T400 357H330Q294 357 294 321T330 285Z', c: SHADE, fade: 0.2 }, { d: MUZZLE, c: pink },
  { d: round(334, 302, 17, 19, 7), c: black }, { d: round(378, 302, 17, 19, 7), c: black }, { d: 'M338 336Q365 354 392 336', c: black, line: 8 },
];
const OUTLINE = [BODY, HEAD, MUZZLE, TUFT, UDDER, ...EARS, ...LEGS.flatMap(([a, b]) => [a, b])].join('');

/** Her shapes, for use inside another drawing. She is moved up to start at 0. */
export function CowShapes({ border = 18 }: { border?: number }) {
  const id = useId();
  const under = (c: string, y: number) => <g transform={`translate(0 ${y})`} stroke={c} stroke-linejoin="round" stroke-linecap="round"><path d={OUTLINE} fill={c} stroke-width={border} /><path d={TAIL} fill="none" stroke-width={border + 10} /></g>;
  return <g transform="translate(0 -138)">
    <defs>{Object.entries(CLIPS).map(([k, d]) => <clipPath key={k} id={id + k}><path d={d} /></clipPath>)}</defs>
    {under(edge, border * 0.45)}{under(paper, 0)}
    {PIECES.map(({ d, c, line, within, fade }, i) => <path key={i} d={d} fill={line ? 'none' : c} stroke={line ? c : undefined} stroke-width={line} stroke-linecap="round" opacity={fade} clip-path={within && `url(#${id}${within})`} />)}
  </g>;
}
export const Cow = ({ width }: { width: number }) => <svg class="cow" aria-hidden="true" width={width} height={Math.round(width * 0.64)} viewBox="-12 -4 494 316"><CowShapes /></svg>;

/** The same cow for the map's sheet of cut-outs: how big to draw her, and the drawing. */
export const COW_CELL = { w: 395, h: 253 };
export function paintCow(g: CanvasRenderingContext2D, border = 24) {
  g.save(); g.scale(COW_CELL.w / 494, COW_CELL.h / 316); g.translate(12, 4 - 138); g.lineJoin = g.lineCap = 'round';
  const outline = new Path2D(OUTLINE);
  g.fillStyle = g.strokeStyle = paper; g.lineWidth = border; g.fill(outline); g.stroke(outline); g.lineWidth = border + 10; g.stroke(new Path2D(TAIL));
  for (const { d, c, line, within, fade = 1 } of PIECES) {
    g.save(); if (within) g.clip(new Path2D(CLIPS[within]));
    g.globalAlpha = fade; g.fillStyle = g.strokeStyle = c;
    if (line) { g.lineWidth = line; g.stroke(new Path2D(d)); } else g.fill(new Path2D(d));
    g.restore();
  }
  g.restore();
}
