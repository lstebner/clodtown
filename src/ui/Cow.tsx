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
const Strips = ({ of, top }: { of: [number, string][]; top: number }) => <>{of.map(([x, c]) => <g key={x}><path d={`M${x} ${top}h200v220h-200z`} fill={c} />{x > of[0][0] && <path d={`M${x} ${top}h4v220h-4z`} fill="#fff" opacity=".35" />}</g>)}</>;

/** Her shapes, for use inside another drawing. She fills 0 to 470 across and 140 to 430 down, and is moved up to start at 0. */
export function CowShapes({ border = 18 }: { border?: number }) {
  const id = useId(), outline = [BODY, HEAD, MUZZLE, TUFT, UDDER, ...EARS, ...LEGS.flatMap(([a, b]) => [a, b])].join('');
  const under = (c: string, y: number) => <g transform={`translate(0 ${y})`} stroke={c} stroke-linejoin="round" stroke-linecap="round"><path d={outline} fill={c} stroke-width={border} /><path d={TAIL} fill="none" stroke-width={border + 10} /></g>;
  return <g transform="translate(0 -138)">
    <defs><clipPath id={`${id}b`}><path d={BODY} /></clipPath><clipPath id={`${id}h`}><path d={HEAD} /></clipPath></defs>
    {under(edge, border * 0.45)}{under(paper, 0)}
    <path d={TAIL} fill="none" stroke={black} stroke-width="10" stroke-linecap="round" /><path d={TUFT} fill={yellow} /><path d="M10 322H30Q31 334 28 346H12Q9 334 10 322Z" fill={cyan} />
    <path d={UDDER} fill={pink} />
    {LEGS.map(([leg, hoof, c]) => <g key={leg}><path d={leg} fill={c} /><path d={hoof} fill={black} /></g>)}
    <g clip-path={`url(#${id}b)`}><Strips of={STRIPES} top={150} /><path d="M40 300V200L150 150H166Q166 190 130 214Q112 240 84 244Q66 252 62 276Z" fill={black} /><path d="M228 160H310V232Q276 236 262 212Q232 204 228 160Z" fill={black} /><path d="M206 262Q232 240 264 252Q300 258 300 296Q296 340 252 342Q216 344 204 316Q190 286 206 262Z" fill={black} /></g>
    {/* The head is a second layer, so it throws a little shadow on the body. */}
    <path d={HEAD} transform="translate(-7 6)" fill="#1b1030" opacity=".22" />
    {EARS.map((d) => <path key={d} d={d} fill={black} />)}
    <g clip-path={`url(#${id}h)`}><Strips of={FACE} top={150} /></g>
    {[322, 386].map((x) => <g key={x}><rect x={x - 21} y="188" width="42" height="50" rx="15" fill={black} /><rect x={x - 14} y="195" width="28" height="36" rx="10" fill={paper} /><rect x={x - 5} y="207" width="11" height="24" rx="5" fill={black} /></g>)}
    <path d={MUZZLE} transform="translate(0 -5)" fill="#1b1030" opacity=".2" /><path d={MUZZLE} fill={pink} />
    <rect x="334" y="302" width="17" height="19" rx="7" fill={black} /><rect x="378" y="302" width="17" height="19" rx="7" fill={black} /><path d="M338 336Q365 354 392 336" fill="none" stroke={black} stroke-width="8" stroke-linecap="round" />
  </g>;
}
export const Cow = ({ width }: { width: number }) => <svg class="cow" aria-hidden="true" width={width} height={Math.round(width * 0.64)} viewBox="-12 -4 494 316"><CowShapes /></svg>;
