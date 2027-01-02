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
type Clip = 'body' | 'head' | 'chest' | 'face' | 'crown' | 'rump';
/** One piece of card. `line` draws along the path this thick instead of filling it, `within` trims it to another shape, and `fade` is how solid it is. */
interface Piece { d: string; c: string; line?: number; within?: Clip; fade?: number }
const strips = (of: [number, string][], within: Clip): Piece[] => of.flatMap(([x, c], i) => [{ d: `M${x} 150h200v220h-200z`, c, within }, ...(i ? [{ d: `M${x} 150h4v220h-4z`, c: '#fff', within, fade: 0.35 }] : [])]);
const round = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const SHADE = '#1b1030';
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

// ---- from the front and from behind, made of the same pieces, moved to the middle of a drawing 300 wide
/** Moves a shape. Its big letters are places, and its small ones are steps, which stay as they are. */
const move = (d: string, dx: number, dy = 0) => d.replace(/([MHVQT])([^A-Za-z]*)/g, (_, c: string, n: string) => c + n.trim().split(/[\s,]+/).map((v, i) => +v + (c === 'V' || (c !== 'H' && i % 2) ? dy : dx)).join(' '));
const leg = (x: number, y: number, w: number, c: string): [string, string, string] => [`M${x} ${y}h${w}v76h${-w}z`, `M${x} ${y + 68}h${w}v28h${-w}z`, c];
const legs = (list: [string, string, string][]): Piece[] => list.flatMap(([d, hoof, c]) => [{ d, c }, { d: hoof, c: black }]);
const CHEST = round(44, 178, 212, 186, 46), RUMP = round(44, 196, 212, 170, 50), FACE_ON = move(HEAD, -202, 6), CROWN = move(HEAD, -202, -4);
const SNOUT = move(MUZZLE, -215, 8), EARS_ON = EARS.map((d) => move(d, -202, 6)), EARS_UP = EARS.map((d) => move(d, -202, -4));
const FRONT_LEGS = [leg(104, 318, 32, orange), leg(164, 318, 32, orange), leg(58, 332, 38, indigo), leg(204, 332, 38, violet)], BACK_LEGS = [leg(104, 318, 32, indigo), leg(164, 318, 32, violet), leg(58, 332, 38, orange), leg(204, 332, 38, orange)];
const HANG = 'M150 214Q168 250 152 306', BRUSH = 'M152 298Q172 322 162 356H142Q132 322 152 298Z', BAG = 'M122 350H178V366Q178 386 150 386T122 366Z';
const across = (from: number, wide: number): [number, string][] => [orange, yellow, green, cyan, blue].map((c, i) => [from + i * wide, c]);
const FRONT: Piece[] = [
  ...legs(FRONT_LEGS), { d: CHEST, c: blue }, { d: 'M196 170H262V262Q226 268 212 236Q192 214 196 170Z', c: black, within: 'chest' }, { d: 'M40 280Q74 276 82 312Q84 350 60 370H40Z', c: black, within: 'chest' },
  { d: move(FACE_ON, 0, 9), c: SHADE, fade: 0.22 }, ...EARS_ON.map((d) => ({ d, c: black })), ...strips(FACE.map(([x, c]) => [x - 202, c]), 'face'),
  ...[118, 182].flatMap((x) => [{ d: round(x - 21, 194, 42, 50, 15), c: black }, { d: round(x - 14, 201, 28, 36, 10), c: paper }, { d: round(x - 5, 213, 11, 24, 5), c: black }]),
  { d: move(SNOUT, 0, -5), c: SHADE, fade: 0.2 }, { d: SNOUT, c: pink }, { d: round(119, 310, 17, 19, 7), c: black }, { d: round(164, 310, 17, 19, 7), c: black }, { d: 'M123 344Q150 362 177 344', c: black, line: 8 },
];
const BACK: Piece[] = [
  ...EARS_UP.map((d) => ({ d, c: black })), ...strips(FACE.map(([x, c]) => [x - 202, c]), 'crown'),
  { d: move(CHEST, 0, 8), c: SHADE, fade: 0.22, within: 'crown' },
  ...legs(BACK_LEGS), { d: BAG, c: pink }, ...strips(across(44, 42.4), 'rump'),
  { d: 'M40 190H118Q122 232 92 244Q78 272 40 268Z', c: black, within: 'rump' }, { d: 'M262 266Q206 262 198 304Q198 346 262 352Z', c: black, within: 'rump' },
  { d: HANG, c: black, line: 11 }, { d: BRUSH, c: yellow }, { d: 'M136 334H168Q167 346 162 356H142Q137 346 136 334Z', c: cyan },
];

const CLIPS: Record<Clip, string> = { body: BODY, head: HEAD, chest: CHEST, face: FACE_ON, crown: CROWN, rump: RUMP };
export type CowView = 'side' | 'front' | 'back';
/** Each way of looking at her: what she is made of, the edge of it all, and how wide the drawing is. */
const VIEWS: Record<CowView, { pieces: Piece[]; outline: string; wide: number }> = {
  side: { pieces: PIECES, outline: OUTLINE, wide: 494 },
  front: { pieces: FRONT, outline: [CHEST, FACE_ON, SNOUT, ...EARS_ON, ...FRONT_LEGS.flatMap(([a, b]) => [a, b])].join(''), wide: 324 },
  back: { pieces: BACK, outline: [RUMP, CROWN, BAG, ...EARS_UP, ...BACK_LEGS.flatMap(([a, b]) => [a, b])].join(''), wide: 324 },
};

/** Her shapes, for use inside another drawing. She is moved up to start at 0. */
export function CowShapes({ border = 18, view = 'side' }: { border?: number; view?: CowView }) {
  const id = useId(), { pieces, outline } = VIEWS[view], used = [...new Set(pieces.flatMap((q) => q.within ?? []))];
  const under = (c: string, y: number) => <g transform={`translate(0 ${y})`} stroke={c} stroke-linejoin="round" stroke-linecap="round"><path d={outline} fill={c} stroke-width={border} />{view === 'side' && <path d={TAIL} fill="none" stroke-width={border + 10} />}</g>;
  return <g transform="translate(0 -138)">
    <defs>{used.map((k) => <clipPath key={k} id={id + k}><path d={CLIPS[k]} /></clipPath>)}</defs>
    {under(edge, border * 0.45)}{under(paper, 0)}
    {pieces.map(({ d, c, line, within, fade }, i) => <path key={i} d={d} fill={line ? 'none' : c} stroke={line ? c : undefined} stroke-width={line} stroke-linecap="round" opacity={fade} clip-path={within && `url(#${id}${within})`} />)}
  </g>;
}
export const Cow = ({ width, view = 'side' }: { width: number; view?: CowView }) => <svg class="cow" aria-hidden="true" width={width} height={Math.round((width * 316) / VIEWS[view].wide)} viewBox={`-12 -4 ${VIEWS[view].wide} 316`}><CowShapes view={view} /></svg>;

/** The same cow for the map's sheet of cut-outs: how big to draw her, and the drawing. */
export const cowCell = (view: CowView) => ({ w: Math.round(VIEWS[view].wide * 0.75), h: 237 });
export function paintCow(g: CanvasRenderingContext2D, view: CowView, border = 24) {
  const { pieces, outline, wide } = VIEWS[view], { w, h } = cowCell(view), edges = new Path2D(outline);
  g.save(); g.scale(w / wide, h / 316); g.translate(12, 4 - 138); g.lineJoin = g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = paper; g.lineWidth = border; g.fill(edges); g.stroke(edges);
  if (view === 'side') { g.lineWidth = border + 10; g.stroke(new Path2D(TAIL)); }
  for (const { d, c, line, within, fade = 1 } of pieces) {
    g.save(); if (within) g.clip(new Path2D(CLIPS[within]));
    g.globalAlpha = fade; g.fillStyle = g.strokeStyle = c;
    if (line) { g.lineWidth = line; g.stroke(new Path2D(d)); } else g.fill(new Path2D(d));
    g.restore();
  }
  g.restore();
}
