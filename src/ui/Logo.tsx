/** ModTown, cut from card. Not in use while the game goes by another name: see brand.ts. The outlines are Lilita One's, kept as shapes so that they are there from the first frame. */
const M = 'M106.5.1Q93.9.1 93.9-2.7L90.9-59.7L73.6-2Q73-.3 63.9-.3Q54.8-.3 54.5-1.8L36.6-60.2L34.7-3.6Q34.5-1.4 29.3-.6Q24 .1 20.5 .1Q17 .1 13.8-.3Q7-1.3 7.1-3.8L10.4-96.2Q10.4-99.6 27.7-99.6Q32.8-99.6 40.2-98.8Q47.6-98 48.4-95.7L64.3-51L78.3-95.9Q79.5-99.6 97.9-99.6Q103.1-99.6 110.4-98.8Q117.8-98 117.8-96L121.9-2.8Q121.9-1.3 116.3-.6Q110.8 .1 106.5 .1Z';
const O = 'M49.4 1.4Q29.4 1.4 16.8-11.6Q4.3-24.7 4.3-49.8Q4.3-74.9 17-87.8Q29.7-100.7 49.8-100.7Q69.9-100.7 82.2-88Q94.6-75.3 94.6-49.5Q94.6-23.7 82-11.2Q69.3 1.4 49.4 1.4ZM49.4-73.4Q42.6-73.4 38-67.2Q33.4-60.9 33.4-49.6Q33.4-38.4 37.8-32.3Q42.2-26.3 49.4-26.3Q56.5-26.3 61-32.4Q65.5-38.5 65.5-49.9Q65.5-61.2 60.9-67.3Q56.3-73.4 49.4-73.4Z';
const D = 'M7.1-6.5V-91.8Q7.1-95.3 8.9-97.4Q10.7-99.4 13.5-99.4H37.2Q59.8-99.4 71.5-88.1Q83.2-76.7 83.2-52.3Q83.2 0 38.6 0H14.3Q7.1 0 7.1-6.5ZM34.4-72.4V-30Q34.4-27 34.8-26.2Q35.2-25.4 37.4-25.4Q45.2-25.4 49.2-31.3Q53.3-37.1 53.3-50.6Q53.3-64.2 49.1-68.3Q44.9-72.4 35.8-72.4Z';
const T = 'M49.9-2.3Q49.9 .6 35.8 .6Q21.7 .6 21.7-2.3V-73.6H4.7Q2.3-73.6 1.3-80.1Q.9-83.2 .9-86.5Q.9-89.8 1.3-92.9Q2.3-99.4 4.7-99.4H66.5Q68.9-99.4 69.9-92.9Q70.3-89.8 70.3-86.5Q70.3-83.2 69.9-80.1Q68.9-73.6 66.5-73.6H49.9Z';
const W = 'M3-98Q2.6-99.6 17.3-99.6Q33.7-99.6 34.1-96.9L41.1-37.1L56.1-97.6Q56.8-99.7 67.2-99.7Q77.6-99.7 78.3-97.7L93-36.8L101.3-97.2Q101.6-98.7 107.8-99.3Q114.1-99.9 117.9-99.9Q132.8-99.9 132.4-97.9L115.2-3.7Q114.6-1.6 107.1-.6Q99.6 .4 94.9 .4Q77.3 .4 76.4-3.6L66.8-42.6L56.3-3.7Q55.7-1.1 46.3 0Q41.5 .4 36.6 .4L27.6 0Q18.2-1 17.6-3.6Z';
const N = 'M84.9-3.1Q84.9-.1 71.6-.1Q58.2-.1 57.1-2.3L33.4-46.6V-2.4Q33.4 .1 20.2 .1Q7.1 .1 7.1-2.4V-97.4Q7.1-99.6 18.3-99.6Q22.7-99.6 28.6-98.8Q34.5-98 35.8-95.9L58.5-52.1V-96.7Q58.5-99.4 71.7-99.4Q84.9-99.4 84.9-96.7Z';
/** Each letter: its shape, where it stands, how far it leans, and its colour. */
const LETTERS: [string, number, number, number, string][] = [
  [M, 34, 132, -3, '#c9544a'], [O, 168, 129, 2, '#f3b53f'], [D, 272, 133, -2, '#5b90b8'],
  [T, 2, 262, -4, '#4f9768'], [O, 74, 265, 3, '#ee8d3c'], [W, 176, 261, -2, '#9674b0'], [N, 315, 264, 3, '#3f9c8e'],
];
export const PAPER = '#fffdf5', EDGE = '#d9c595';

export const Logo = () => <h1 class="logo"><svg viewBox="-14 0 436 290" role="img" aria-label="ModTown">
  <defs><linearGradient id="crease" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#fff" stop-opacity=".2" /><stop offset=".5" stop-color="#fff" stop-opacity="0" /></linearGradient></defs>
  {LETTERS.map(([d, x, y, lean, colour], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${lean} 50 -50)`}><g class="letter" style={{ '--i': String(i) }}>
    {/* The first O is a house with its light on, and someone is standing on the N. */}
    {i === 1 && <><path d="M76-128h13v30h-13z" fill={PAPER} stroke={EDGE} stroke-width="2" /><path d="M-8-76L49-127L107-76Z" transform="translate(0 6)" fill={EDGE} stroke={EDGE} stroke-width="16" stroke-linejoin="round" /></>}
    <path d={d} transform="translate(0 7)" fill={EDGE} stroke={EDGE} stroke-width="17" stroke-linejoin="round" />
    <path d={d} fill={PAPER} stroke={PAPER} stroke-width="17" stroke-linejoin="round" />
    {i === 1 && <rect x="30" y="-77" width="39" height="54" fill="#fff0a8" />}
    <path d={d} fill={colour} /><path d={d} fill="url(#crease)" />
    {i === 1 && <><path d="M49.5-76v52M32-50h35" stroke={PAPER} stroke-width="5" /><path d="M-8-76L49-127L107-76Z" fill={PAPER} stroke={PAPER} stroke-width="16" stroke-linejoin="round" /><path d="M-5-77L49-125L104-77Z" fill="#a8453d" /><path d="M49-125L104-77H49Z" fill="#8f3831" /></>}
    {i === 6 && <g transform="translate(51 -146)"><path d={PERSON} transform="translate(0 3)" fill={EDGE} stroke={EDGE} stroke-width="8" stroke-linejoin="round" /><path d={PERSON} fill={PAPER} stroke={PAPER} stroke-width="8" stroke-linejoin="round" /><path d={PERSON} fill="#f3b53f" /></g>}
  </g></g>)}
</svg></h1>;
const PERSON = 'M20 3a8 8 0 0 1 7 12c6 2 11 5 11 9 0 3-3 4-8 3l5 12c1 3 0 4-3 4h-7l-5-9-5 9H8c-3 0-4-1-3-4l5-12c-5 1-8 0-8-3 0-4 5-7 11-9a8 8 0 0 1 7-12z';
