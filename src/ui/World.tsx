/** The sea chart: every island there is, drawn small, with the ships between them. Picking one goes there. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { ISLANDS, cargoOf, cell, cellPos, defOf, districtAt, isLand, index, isBuilt, islandOf, islandsForSale, portOf, wildAt, type Category, type GameState, type Island } from '../sim';
import { rimPath } from './outline';
import { buyIsland, isPhone, sailTo, set, ui, useUi } from './store';
import { residents } from './Hud';
import { Icon } from './icons';
import { Close, Pay, money } from './bits';

/**
 * The middle of each island on the chart, in hundredths of it: on a wide screen, and on a phone. It is laid out a little like the Earth, with the cold one at the top
 * and the hot ones lower down, and there is still room for a small one on the right.
 */
const SPOT: Record<string, { wide: Spot; tall: Spot }> = {
  home: { wide: [34, 59], tall: [50, 43.6] },
  northern: { wide: [33, 16], tall: [25, 12.3] },
  volcanic: { wide: [86, 16], tall: [79, 12.3] },
  tropical: { wide: [9, 83.5], tall: [20, 87] },
  desert: { wide: [69, 60], tall: [73, 84.4] },
};
/** Ways across: a point that the line bends towards, to keep clear of whatever lies between, and how far along there is open water. */
const LANES: Record<string, { wide: Lane; tall: Lane }> = {
  'home-northern': { wide: [0.38, 0.7, [68, 36]], tall: [0.37, 0.7, [0, 36]] },
  'home-volcanic': { wide: [0.32, 0.82, [60, 36]], tall: [0.42, 0.77, [40, 12]] },
  'home-tropical': { wide: [0.38, 0.73, [8, 44]], tall: [0.4, 0.77, [48, 72]] },
  'home-desert': { wide: [0.45, 0.7], tall: [0.37, 0.7, [36, 76]] },
  'northern-volcanic': { wide: [0.28, 0.82], tall: [0.45, 0.72] },
  'northern-tropical': { wide: [0.37, 0.83, [8, 28]], tall: [0.18, 0.83, [20, 48]] },
  'northern-desert': { wide: [0.4, 0.7, [52, 28]], tall: [0.12, 0.88, [-8, 72]] },
  'volcanic-tropical': { wide: [0.07, 0.95, [96, 132]], tall: [0.17, 0.93, [132, 48]] },
  'volcanic-desert': { wide: [0.32, 0.67, [88, 40]], tall: [0.17, 0.77, [80, 48]] },
  'tropical-desert': { wide: [0.12, 0.8, [44, 112]], tall: [0.23, 0.67] },
};
type Spot = [number, number];
type Lane = [from: number, to: number, bend?: Spot];
const ROOF: Record<Category, string> = { housing: '#e58a4e', agriculture: '#c9b458', manufacturing: '#a98046', food: '#e2606f', entertainment: '#9b7bd0', infrastructure: '#5f8fb8' };
const CELL = 10, EDGE = 9;

/** An island seen from above, with a block of card for each building. Anything nobody has bought is all trees. */
function Chart({ isle, s }: { isle: Island; s?: GameState }) {
  const { c0, r0, cols, rows } = isle, dry = isle.climate === 'desert', w = cols * CELL + EDGE * 2, h = rows * CELL + EDGE * 2, hot = isle.climate === 'tropical', ash = isle.climate === 'volcanic', cold = isle.climate === 'northern', out: JSX.Element[] = [], grid = s && index(s).grid, x0 = EDGE - c0 * CELL, y0 = EDGE - r0 * CELL;
  s?.owned.forEach((own, i) => { const { c, r } = cellPos(i); if (own) out.push(<rect key={`o${i}`} x={x0 + c * CELL} y={y0 + r * CELL} width={CELL} height={CELL} fill="#f2e6c8" />); });
  for (let r = r0; r < r0 + rows; r++) for (let c = c0; c < c0 + cols; c++) {
    if (!isLand(isle, c, r)) continue;
    const x = x0 + c * CELL + CELL / 2, y = y0 + r * CELL + CELL / 2, at = grid?.get(cell(c, r)), k = (c * 7 + r * 13 + 400) % 5;
    if (at) { const tall = 5.6 + at.level * 0.5; out.push(<g key={`b${c},${r}`}><rect x={x - tall / 2 + 0.9} y={y - tall / 2 + 1.1} width={tall} height={tall} rx="0.8" fill="#22304f" opacity="0.25" /><rect x={x - tall / 2} y={y - tall / 2} width={tall} height={tall} rx="0.8" fill={at.ruined ? '#4a4550' : isBuilt(at) ? ROOF[defOf(at).category] : '#fffdf5'} stroke="#fffdf5" stroke-width="0.7" /><rect x={x} y={y - tall / 2 + 0.3} width={tall / 2 - 0.3} height={tall - 0.6} fill="#22304f" opacity="0.16" />{at.fire > 0 && <circle cx={x} cy={y} r="3.400" fill="#ff6a2b" stroke="#ffd24a" stroke-width="1" />}</g>); continue; }
    const wild = s ? wildAt(s, c, r) : isle.wild?.find((q) => q.cells.includes(cell(c, r)));
    if (wild?.kind === 'volcano') continue;
    if (wild) { out.push(wild.kind === 'lake' ? <rect key={`w${c},${r}`} x={x - 5} y={y - 5} width="10" height="10" rx="3" fill="#6fc3dd" /> : wild.kind === 'dune' ? <g key={`w${c},${r}`}><path d={`M${x - 5} ${y + 2}q3-7 6.500-6.500 1 4-1 6.500z`} fill="#f7e0aa" /><path d={`M${x + 1.5} ${y - 4.5}q3.500 1.500 3.500 6.500h-4.500q2-3 1-6.500z`} fill="#cf9f5c" /></g> : <path key={`w${c},${r}`} d={`M${x - 5} ${y + 4}L${x} ${y - 5}L${x + 5} ${y + 4}z`} fill="#9a938c" />); continue; }
    if (s?.owned[cell(c, r)]) continue;
    const far = s ? !s.districts.includes(districtAt(s, c, r)?.id ?? '') : false;
    // A couple of trees to each block: palms in the tropics, and round ones or pines anywhere else.
    if (ash && k > 2) { out.push(<path key={`r${c},${r}`} d={`M${x - 2.5} ${y + 2}l1.500-3.500 2.500-.500 2 4z`} fill="#6f6975" />); continue; }
    if (dry) { if (k < 3) out.push(k === 1 ? <path key={`t${c},${r}`} d={`M${x - 3} ${y + 1}q3-3.500 6 0`} fill="none" stroke="#d3ab69" stroke-width="1.200" stroke-linecap="round" /> : <path key={`t${c},${r}`} d={`M${x} ${y + 3.5}v-7M${x} ${y + 0.8}h-2.400v-2.300M${x} ${y - 0.4}h2.400v-2.300`} fill="none" stroke="#4f9a6a" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" />); continue; }
    if (cold && k) { for (const [dx, dy] of [[-2 + k * 0.5, -0.6], [2.2 - k * 0.3, 2.6]]) out.push(<path key={`t${c},${r},${dx}`} d={`M${x + dx - 2} ${y + dy + 1.6}l2-5.400 2 5.400z`} fill={far ? '#47786a' : '#5b9180'} />); continue; }
    for (const [dx, dy] of [[-2 + k * 0.5, -1.6], [2.2 - k * 0.3, 2]]) out.push(hot ? <path key={`t${c},${r},${dx}`} d={`M${x + dx} ${y + dy}m-3 0q3-3 3 0q0-4 3 0q-3-1-3 0q0 1-.4 2.600h-.700q.5-2 .400-2.600q-.5-1-2.300 0z`} fill="#2f8a57" stroke="#2f8a57" stroke-width="0.5" /> : <circle key={`t${c},${r},${dx}`} cx={x + dx} cy={y + dy} r={2.3 + (k % 3) * 0.25} fill={far ? '#5f9152' : '#79ac5c'} />);
  }
  for (const q of s?.wild ?? isle.wild ?? []) if (q.kind === 'volcano') {
    const at = q.cells.map(cellPos), x = x0 + (at.reduce((n, p) => n + p.c, 0) / at.length + 0.5) * CELL, y = y0 + (at.reduce((n, p) => n + p.r, 0) / at.length + 0.5) * CELL;
    out.push(<g key="volcano"><circle cx={x} cy={y} r="9.300" fill="#7b7664" /><circle cx={x} cy={y} r="7.300" fill="#67606c" /><circle cx={x} cy={y} r="4.800" fill="#4f4957" /><path d={`M${x} ${y}l1 5 1.500 2.500-2.500 1-1.500-4zM${x} ${y}l5-.500 2 1.500-2.500 1z`} fill="#f0703a" /><circle cx={x} cy={y} r="2.700" fill="#ff7a2b" /><circle cx={x} cy={y} r="1.500" fill="#ffd24a" /></g>);
  }
  const edge = (out: number, round: number) => rimPath(isle, CELL, out, round, x0, y0);
  return <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} style={{ '--w': String(w) }}>
    <path d={edge(EDGE, 13)} fill="#fff" opacity="0.3" /><path d={edge(6.5, 11)} fill="#fff" opacity="0.45" />
    <path d={edge(4, 8.5)} transform="translate(0 1.2)" fill="#1d5f86" opacity="0.3" /><path d={edge(4, 8.5)} fill={ash ? '#8a8490' : cold ? '#c3cace' : '#f4dfa9'} /><path d={edge(1.2, 6)} fill={hot ? '#a9d27c' : ash ? '#a9b287' : cold ? '#dbe7e4' : dry ? '#edcf95' : '#a5cb7a'} />
    {out}</svg>;
}

/** Everything there is to see from the crow's nest. */
export function World({ close }: { close: () => void }) {
  useUi();
  const g = ui.game, s = g.state, tall = isPhone(), sale = islandsForSale(g.first), [eye, setEye] = useState<string | null>(null), on = sale.find((q) => q.id === eye), [name, setName] = useState('');
  const spot = (id: string) => SPOT[id]?.[tall ? 'tall' : 'wide'] ?? [50, 50], place = ([x, y]: [number, number]) => ({ left: `${x}%`, top: `${y}%` }), of = (q: GameState) => q.island ?? 'home';
  const lane = (a: string, b: string): Lane => { const way = tall ? 'tall' : 'wide', q = LANES[`${a}-${b}`]?.[way], back = LANES[`${b}-${a}`]?.[way]; return q ?? (back ? [1 - back[1], 1 - back[0], back[2]] : [0.4, 0.6]); };
  const ships = g.towns.flatMap((q, i) => { const v = portOf(q)?.ship; if (!v || v.leg === 'port' || !g.towns[v.to]) return [];
    const a = spot(of(q)), b = spot(of(g.towns[v.to])), [from, to, bend = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]] = lane(of(q), of(g.towns[v.to])), t = Math.min(1, Math.max(0, (q.time - v.since) / Math.max(1, v.due - v.since))), k = from + (to - from) * (v.leg === 'there' ? 1 : v.leg === 'out' ? t : 1 - t);
    const at = [0, 1].map((n) => (1 - k) ** 2 * a[n] + 2 * k * (1 - k) * bend[n] + k * k * b[n]) as Spot;
    return [{ i, at, left: (b[0] < a[0]) === (v.leg === 'out'), full: cargoOf(v) > 0 }]; });
  return <><header><Icon of="boat" size={28} /><h2>Islands</h2><Close go={close} /></header>
    <div class={`chart-sea ${tall ? 'tall' : ''}`}>
      <svg class="routes" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">{g.towns.slice(1).map((q) => { const [a, b] = [spot('home'), spot(of(q))]; return <path key={of(q)} d={`M${a.join(' ')}Q${(lane('home', of(q))[2] ?? a).join(' ')} ${b.join(' ')}`} vector-effect="non-scaling-stroke" />; })}</svg>
      {g.towns.map((q, i) => { const fire = index(q).structures.some((x) => x.fire > 0), here = i === g.at;
        return <button key={of(q)} class={`isle ${here ? 'here' : ''}`} style={place(spot(of(q)))} aria-current={here ? 'true' : undefined} onClick={() => sailTo(i)}><Chart isle={islandOf(q)} s={q} />
          <span class="plate"><b>{q.town}</b><small><span>Pop. {residents(q).toLocaleString('en-US')}</span><span><Icon of="star" size={12} /> {Math.round(q.rating)}</span>{fire && <em>On fire!</em>}</small></span></button>; })}
      {sale.map((q) => <button key={q.id} class={`isle sale ${eye === q.id ? 'on' : ''}`} style={{ ...place(spot(q.id)), '--wide': String(ISLANDS[q.id].cols * CELL + EDGE * 2), '--deep': String(ISLANDS[q.id].rows * CELL + EDGE * 2) }} aria-expanded={eye === q.id} onClick={() => { setEye(q.id); setName(q.name ?? ''); }}><Chart isle={ISLANDS[q.id]} /><span class="plate"><b>{q.name}</b><small>For sale, {money(q.price!)}</small></span></button>)}
      {ships.map((q) => <svg key={q.i} class="little-ship" aria-hidden="true" viewBox="0 0 44 24" style={{ ...place(q.at), '--way': q.left ? '-1' : '1' }}><path d="M2 14h40l-6 8H7z" fill="#22304f" />{q.full && <><path d="M16 8h7v6h-7z" fill="#e2606f" /><path d="M24 8h7v6h-7z" fill="#ffc629" /></>}<path d="M6 4h8v10H6z" fill="#fffdf5" /></svg>)}
    </div>
    {on && <form class="offer" onSubmit={(e) => { e.preventDefault(); }}><p><b>{on.name}.</b> {on.about}</p>
      <label>Name your new town<input value={name} maxLength={24} autocomplete="off" onInput={(e) => setName(e.currentTarget.value)} /></label>
      <div class="acts"><Pay cost={on.price!} go={() => buyIsland(on.id, name)}>Buy it!</Pay><button type="button" onClick={() => setEye(null)}>Not now</button></div>
      {s.cash < on.price! && <p class="hint">You're {money(Math.ceil(on.price! - s.cash))} short.</p>}</form>}
  </>;
}
/** When the chart is worth a button: once there is another island, or the town is big enough or rich enough to start wondering. */
export const seesIslands = (s: GameState) => ui.game.towns.length > 1 || s.level >= 20 || s.cash >= 75000;
export const openChart = () => set({ dialog: 'world' });
