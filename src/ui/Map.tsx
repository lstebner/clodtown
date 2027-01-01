import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  SPEEDS,
  BIKE_FROM, cornerName, crowds, footfall, lineOf, linePath, loopPath, linesAt, stopPrice, stopWait, isBuilt, minuteOf, addressOf, cellPos, quote, guideNow, guideSteps, isCamp, topLevel, COLS, DISTRICTS, ROWS, STRUCTURES, along, appealAt, canBuyLand, cell, clamp, comboOf, defOf, districtAt, districtCost, districtState, isOpen, lakeActivity, townBounds, WORLD, index, landCost, seasonOf, statusOf,
  type Person, type Point, type Structure, type Trip, type Vehicle,
} from '../sim';
import { FLAMES, arrowsAlong, flamesOf, busyness, LINE_COLOURS, tileColor, districtSign, isLit, lakeArt, lineSpot, nightness, roadLabels, withTrim, GOOD_COLOR, SCENE, WILD, artOf, shirt } from './theme';
import { isPhone, isTouch, onSim, pickCorner, pickLot, send, set, tap, ui, useUi } from './store';
import { PaperMap, paper } from './Paper';
import { Laying, LayerSwitch } from './Transit';

const ROAD = 0.2;
/** Pixels per block, shared with the movement layer. */
let unit = 100;
/** The whole map, bought or not. */
const LAND = { c0: WORLD.c0, c1: WORLD.c0 + WORLD.cols, r0: WORLD.r0, r1: WORLD.r0 + WORLD.rows };
/** The block at the map's top left. */
const origin = { c: LAND.c0, r: LAND.r0 };
const px = (p: Point) => ({ x: (p.x - origin.c + ROAD / 2) * unit, y: (p.y - origin.r + ROAD / 2) * unit });
const spot = (c: number, r: number) => ({ left: `calc(var(--u) * ${c - origin.c + ROAD})`, top: `calc(var(--u) * ${r - origin.r + ROAD})` });
/** Blocks currently on screen, with a margin. Nothing outside is drawn. */
let view = { c0: 0, c1: COLS, r0: 0, r1: ROWS };
const inView = (x: number, y: number) => x >= view.c0 && x <= view.c1 && y >= view.r0 && y <= view.r1;

export function lakePicture(x: Structure) {
  const s = ui.game.state, frozen = seasonOf(s.time) === 'winter';
  const people = index(s).people.filter((p) => p.at === x.id && p.doing === 'visit').map((p) => lakeActivity(s, p));
  return lakeArt(Math.floor(s.time / 12), people, frozen);
}

/** Flames climb the picture from the bottom as a fire spreads, until they cover it. */
function alight(x: Structure, t: number, pic: string) {
  const n = flamesOf(x), fire = FLAMES[Math.floor(t / 4) % 2].split('\n');
  if (!n) return pic;
  return n > 7 ? fire.join('\n') : [...pic.split('\n').slice(0, -Math.ceil(n / 2.4)), ...fire.slice(-Math.ceil(n / 2.4))].join('\n');
}
function Tile({ x }: { x: Structure }) {
  const s = ui.game.state, st = statusOf(s, x), d = defOf(x);
  const lit = isLit(s, x, st.tone);
  const sel = ui.selection;
  const on = sel?.kind === 'structure' && sel.id === x.id;
  const watched = sel?.kind === 'person' && s.people[sel.id]?.at === x.id;
  return (
    <button
      class={`tile l${Math.min(3, x.level)} ${st.tone} ${x.ruined ? 'ruined' : ''} ${lit ? 'lit' : ''} ${on ? 'on' : ''} ${watched ? 'watched' : ''} ${comboOf(s, x) ? 'combo' : ''}`}
      style={{ ...spot(x.c, x.r), '--c': tileColor(x, seasonOf(s.time) === 'winter') }}
      aria-label={`${x.name}${x.level > 1 ? `, level ${x.level}` : ''}: ${st.long}`} title={`${x.name}${isCamp(x) ? '' : `, level ${x.level}${x.level >= topLevel(x) ? ' (top level)' : ''}`}. ${st.long}`}
      onClick={() => set({ selection: { kind: 'structure', id: x.id }, placing: null })}
    >
      <pre aria-hidden="true">{alight(x, s.time, withTrim(x.def === 'lake' && x.buildLeft <= 0 ? lakePicture(x) : artOf(x), d.category, x.level))}</pre>
      <b>{x.name}</b>
      <span>{st.short}</span>
      {x.level > 1 && <i class={`lvl ${x.level >= topLevel(x) ? 'top' : ''}`} aria-hidden="true">{x.level >= topLevel(x) ? '★' : x.level}</i>}
      {x.trash > 50 && <i class="trash" title="Needs a garbage pickup">%&amp;;</i>}
    </button>
  );
}

function Lot({ c, r }: { c: number; r: number }) {
  const s = ui.game.state, own = s.owned[cell(c, r)], sel = ui.selection;
  const on = sel?.kind === 'lot' && sel.c === c && sel.r === r;
  const at = spot(c, r);
  if (!own) {
    const buy = canBuyLand(s, c, r), pic = <pre aria-hidden="true">{WILD[(c * 7 + r * 5 + 60) % WILD.length]}</pre>;
    if (!buy) return <button class="lot wild" style={at} tabIndex={-1} onClick={() => pickLot(c, r)} aria-label={`Forest, column ${c + 1}, row ${r + 1}`}>{pic}</button>;
    return (
      <button class={`lot wild buy ${on ? 'on' : ''}`} style={at} onClick={() => pickLot(c, r)} aria-label={`Forest to develop, column ${c + 1}, row ${r + 1}`}>
        {pic}<span>${landCost(s, c, r).toLocaleString('en-US')}</span>
      </button>
    );
  }
  const looks = Math.round(appealAt(s, c, r));
  const waiting = ui.spot?.c === c && ui.spot.r === r;
  return (
    <button class={`lot ${ui.placing ? 'ready' : ''} ${on || waiting ? 'on' : ''}`} style={at} onClick={() => pickLot(c, r)} aria-label={`Empty block, column ${c + 1}, row ${r + 1}`}>
      {ui.placing ? <><b>{STRUCTURES[ui.placing].name}</b><span>looks {looks > 0 ? '+' : ''}{looks}</span></> : <b>+</b>}
    </button>
  );
}

/** Land inside the map that isn't part of the town yet. */
function Tract({ id }: { id: string }) {
  const s = ui.game.state, d = DISTRICTS.find((q) => q.id === id)!, on = ui.selection?.kind === 'district' && ui.selection.id === id;
  const size = { width: `calc(var(--u) * ${COLS - ROAD})`, height: `calc(var(--u) * ${ROWS - ROAD})` };
  return <button class={`tract ${on ? 'on' : ''}`} style={{ ...spot(d.dc * COLS, d.dr * ROWS), ...size }} onClick={() => set({ selection: { kind: 'district', id }, placing: null })}>
    <pre aria-hidden="true">{Array.from({ length: 3 }, (_, r) => [0, 1, 2].map((n) => WILD[(r * 2 + n) % WILD.length].split('\n').map((l) => l.padEnd(12)).slice(0, 3)).reduce((x, y) => x.map((l, i) => `${l}      ${y[i] ?? ''}`)).join('\n')).join('\n\n\n')}</pre>
    <span><b>{d.name}</b>{districtSign(s, id)}</span>
  </button>;
}
/** Names painted on the roads, once per district. */
function RoadNames() {
  const s = useUi().game.state;
  return <>{roadLabels(s).map(({ name, x, y, up }) => inView(x, y) && <i key={`${up}${x},${y}`} class={`road ${up ? 'avenue' : ''}`} style={{ left: `calc(var(--u) * ${x - origin.c + ROAD / 2})`, top: `calc(var(--u) * ${y - origin.r + ROAD / 2})` }}>{name}</i>)}</>;
}
/** Tarmac under and around every developed block. */
const Roads = () => {
  const s = useUi().game.state, u = unit, line = lanes();
  return <>{s.owned.map((own, i) => {
    const { c, r } = cellPos(i);
    return own && inView(c, r) && <div key={i} class="roads" style={{ left: `${(c - origin.c) * u}px`, top: `${(r - origin.r) * u}px`, width: `${(1 + ROAD) * u}px`, height: `${(1 + ROAD) * u}px`, backgroundImage: line, backgroundSize: `${u}px ${u}px`, backgroundPosition: `${(ROAD / 2) * u - 1}px ${(ROAD / 2) * u - 1}px` }} />;
  })}</>;
};
const Tiles = () => {
  const s = useUi().game.state, grid = index(s).grid, b = LAND, out = [];
  for (let r = Math.max(b.r0, Math.floor(view.r0)); r < Math.min(b.r1, view.r1); r++) for (let c = Math.max(b.c0, Math.floor(view.c0)); c < Math.min(b.c1, view.c1); c++) {
    if (!isOpen(s, c, r)) continue;
    const x = grid.get(cell(c, r));
    out.push(x ? <Tile key={`s${x.id}`} x={x} /> : <Lot key={`l${c},${r}`} c={c} r={r} />);
  }
  for (const d of DISTRICTS) {
    if (!s.districts.includes(d.id)) out.push(<Tract key={d.id} id={d.id} />);
  }
  return <>{out}</>;
};

/** Bus stops and stations, and in the bus or subway map the lines that join them. */
function Lines() {
  const s = useUi().game.state, t = s.transit, l = ui.layer;
  if (!t) return null;
  const at = (p: Point) => { const q = px(p); return { left: `${q.x}px`, top: `${q.y}px` }; }, stops = Object.values(t.stops), waiting = l ? crowds(s).waiting : null, line = t.lines.find((q) => q.id === l?.line);
  if (!l) return <>{stops.map((q) => inView(q.x, q.y) && <i key={q.id} class={`stopmark ${q.kind}`} style={at(q)}>{q.kind === 'bus' ? 'B' : 'M'}</i>)}</>;
  const corners: Point[] = [], trips = l.adding ? footfall(s) : new Map<string, number>(), most = Math.max(0, ...trips.values()), near = (p: Point) => trips.get(`${p.x},${p.y}`) ?? 0;
  if (l.adding) for (let y = Math.max(LAND.r0, view.r0); y <= Math.min(LAND.r1, view.r1); y++) for (let x = Math.max(LAND.c0, view.c0); x <= Math.min(LAND.c1, view.c1); x++) if (!stopWait(s, l.kind, x, y)) corners.push({ x, y });
  return <div class="lines">
    <svg aria-hidden="true">{t.lines.filter((q) => q.kind === l.kind).map((q) => { const off = (q.colour - 2) * 0.022, pts = linePath(s, q).map((p) => px({ x: p.x + off, y: p.y + off })); return <g key={q.id} opacity={line && line !== q ? 0.3 : 1}><polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} stroke={LINE_COLOURS[q.kind][q.colour]} />
      {q === line && l.closing && <polyline class="closing" points={loopPath(s, q).map((p) => px({ x: p.x + off, y: p.y + off })).map((p) => `${p.x},${p.y}`).join(' ')} />}
      {q.loop && arrowsAlong(linePath(s, q), q.loop).map((a, i) => { const p = px({ x: a.x + off, y: a.y + off }); return <path key={i} d="M-5 -7L7 0L-5 7z" fill="#fff" stroke={LINE_COLOURS[q.kind][q.colour]} stroke-width="2" transform={`translate(${p.x} ${p.y}) rotate(${(a.turn * 180) / Math.PI})`} />; })}</g>; })}</svg>
    {corners.map((p) => <button key={`${p.x},${p.y}`} class={`corner b${busyness(near(p), most)} ${l.spot?.x === p.x && l.spot.y === p.y ? 'on' : ''}`} style={at(p)} title={`$${stopPrice(s, l.kind, l.line, p).toLocaleString('en-US')}, ${near(p)} trips a day nearby`} aria-label={`Build at ${cornerName(s, p)}, ${near(p)} trips a day nearby`} onClick={() => pickCorner(p.x, p.y)}>+</button>)}
    {stops.map((q) => q.kind === l.kind && <button key={q.id} class={`stopdot ${l.stop === q.id ? 'on' : ''}`} style={{ ...at(q), '--c': LINE_COLOURS[q.kind][linesAt(s, q.id)[0]?.colour ?? 0] }} title={cornerName(s, q)} aria-label={`${cornerName(s, q)}, ${waiting!.get(q.id) ?? 0} waiting`} onClick={() => pickCorner(q.x, q.y)}>{waiting!.get(q.id) || ''}</button>)}
  </div>;
}

// ---- the movement layer: plain DOM, updated every frame, outside Preact
let layer: HTMLElement | null = null;
interface Sprite { el: HTMLElement; x: number; y: number; seen: number }
const sprites = new Map<string, Sprite>();
let frameNo = 0;

function sprite(key: string, cls: string, html = ''): Sprite {
  let q = sprites.get(key);
  if (!q) {
    const el = document.createElement('div');
    el.className = cls; el.textContent = html;
    layer!.append(el);
    sprites.set(key, (q = { el, x: NaN, y: NaN, seen: 0 }));
  }
  q.seen = frameNo;
  return q;
}
/** Where something is between ticks, kept to the right-hand side of the road. */
function place(q: Sprite, pos: Point, trip: Trip | null, side: number, pace = 1) {
  let p = pos, ox = 0, oy = 0;
  if (trip && trip.len > 0) {
    const d = Math.min(trip.len, trip.d + trip.speed * pace * ui.alpha);
    p = along(trip, d);
    const a = along(trip, Math.max(0, d - 0.02)), b = along(trip, Math.min(trip.len, d + 0.02));
    ox = -Math.sign(Math.round((b.y - a.y) * 1e4)) * side; oy = Math.sign(Math.round((b.x - a.x) * 1e4)) * side;
    q.el.classList.toggle('left', b.x - a.x < -1e-4);
    q.el.classList.toggle('vert', Math.abs(b.y - a.y) > Math.abs(b.x - a.x));
  }
  const t = px({ x: p.x + ox, y: p.y + oy });
  // Ease towards the target so corners are rounded rather than snapped.
  const far = !(Math.hypot(t.x - q.x, t.y - q.y) < unit);
  q.x = far ? t.x : q.x + (t.x - q.x) * 0.35; q.y = far ? t.y : q.y + (t.y - q.y) * 0.35;
  q.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
}
function drawPerson(p: Person) {
  const q = sprite(`p${p.id}`, 'person');
  const sel = ui.selection?.kind === 'person' && ui.selection.id === p.id;
  const cls = `person ${p.kind} ${p.star || p.critic ? 'star' : ''} ${sel ? 'on' : ''} ${p.trip && p.trip.len > BIKE_FROM ? 'bike' : ''}`;
  if (q.el.dataset.k !== cls) { q.el.dataset.k = cls; q.el.className = cls; q.el.style.setProperty('--c', shirt(p.id)); q.el.textContent = sel || p.star ? p.name : p.critic ? 'Critic' : ''; }
  place(q, p.pos, p.trip, 0.055 + (p.id % 3) * 0.013);
}
function drawVehicle(v: Vehicle) {
  const q = sprite(`v${v.id}`, `vehicle ${v.kind}`);
  q.el.style.setProperty('--c', v.good && v.cargo ? GOOD_COLOR[v.good] : '');
  q.el.classList.toggle('full', v.cargo > 0);
  place(q, v.pos, v.trip, 0.025, v.pace);
}
export function drawFrame() {
  if (ui.look === 'paper') return paper.draw();
  if (!layer) return;
  const s = ui.game.state;
  frameNo++;
  for (const c of s.transit?.cars ?? []) {
    const l = lineOf(s, c.line)!;
    if ((l.kind === 'subway' && ui.layer?.kind !== 'subway') || !inView(c.pos.x, c.pos.y)) continue;
    const q = sprite(`c${c.id}`, `vehicle transit ${l.kind}`); q.el.style.setProperty('--c', LINE_COLOURS[l.kind][l.colour]); place(q, c.pos, c.trip, l.kind === 'bus' ? 0.025 : 0, c.pace);
  }
  for (const p of Object.values(s.people)) if (p.at === null && p.doing !== 'drive' && p.ride?.car === undefined && inView(p.pos.x, p.pos.y)) drawPerson(p);
  for (const v of Object.values(s.vehicles)) if (v.state !== 'idle' && inView(v.pos.x, v.pos.y)) drawVehicle(v);
  for (const c of s.scenes) place(sprite(`s${c.id}`, `scene ${c.kind}`, SCENE[c.kind]), c.pos, c.trip, 0);
  for (const x of index(s).structures) {
    const at = defOf(x).line && isBuilt(x) ? lineSpot(s, x, minuteOf(s.time) + ui.alpha) : null, y = x.r + 0.5;
    if (at) place(sprite(`l${x.id}`, `scene ${at.kind}`, at.kind === 'plane' ? '<=-o' : '[o][o]'), { x: x.c + 0.5 + at.x / 10, y: y - (at.kind === 'plane' ? at.y / 20 : 0.1) }, null, 0);
  }
  if (frameNo % 30 === 0) follow();
  for (const [k, q] of sprites) if (q.seen !== frameNo) { q.el.remove(); sprites.delete(k); }
}
let floating = 0;
onSim((e) => {
  if (e.type === 'toast' || e.type === 'level' || !layer || floating > 24 || document.hidden || !inView(e.at.x, e.at.y)) return;
  const el = document.createElement('div'), at = px(e.at);
  el.className = `float ${e.type === 'cash' ? (e.amount > 0 ? 'plus' : 'minus') : 'note'}`;
  el.textContent = e.type === 'cash' ? `${e.amount > 0 ? '+' : '-'}$${Math.abs(e.amount)}` : e.text;
  el.style.left = `${at.x}px`; el.style.top = `${at.y - unit * 0.2}px`;
  layer.append(el); floating++;
  setTimeout(() => { el.remove(); floating--; }, 1500);
});

const lanes = () => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><path d='M0 .8H100M.8 0V100' stroke='#ffc629' stroke-width='1.4' stroke-dasharray='6 6.5' opacity='.55'/></svg>`)}")`;

// ---- looking around
let screen: HTMLDivElement | null = null;
/** The point in town at the middle of the screen, kept steady while zooming or growing. */
let centre: Point = { x: COLS / 2, y: ROWS / 2 };
let handsOn = 0;
/** Block size at zoom 1, and the size that would show the whole town. */
let baseUnit = unit, fitUnit = unit;
function scrollTo(p: Point, smooth: boolean) {
  if (!screen) return;
  const map = screen.firstElementChild as HTMLElement, t = px(p);
  screen.scrollTo({ left: map.offsetLeft + t.x - screen.clientWidth / 2, top: map.offsetTop + t.y - screen.clientHeight / 2, behavior: smooth ? 'smooth' : 'instant' });
}
/** Brings a place into view. Leaves the map alone if it is already visible. */
export function lookAt(p: Point, always = false) {
  if (ui.look === 'paper') return paper.lookAt(p, always);
  if (!screen) return;
  const map = screen.firstElementChild as HTMLElement, t = px(p), x = map.offsetLeft + t.x - screen.scrollLeft, y = map.offsetTop + t.y - screen.scrollTop, edge = 50, foot = isPhone() ? 105 : edge; // the floating controls cover the foot of a phone's map
  if (!always && x > edge && y > edge && x < screen.clientWidth - edge && y < screen.clientHeight - foot) return;
  if (always) centre = p;
  // Wait for a newly bought district to be laid out first.
  requestAnimationFrame(() => scrollTo(p, !always));
}
/** Keeps the selected person on screen, unless the player has just moved the map. */
function follow() {
  if (ui.selection?.kind !== 'person' || performance.now() - handsOn < 6000) return;
  const p = ui.game.state.people[ui.selection.id];
  if (p?.trip) lookAt(p.pos);
}

function TownMap({ zoom, setZoom }: { zoom: number; setZoom: (f: (z: number) => number) => void }) {
  const { game } = useUi(), s = game.state, box = useRef<HTMLDivElement>(null), over = useRef<HTMLDivElement>(null);
  const [base, setBase] = useState(unit), [, redraw] = useState(0), zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  const b = LAND, u = clamp(Math.round(base * zoom), 24, 220);
  if (u !== unit) { sprites.forEach((q) => { q.x = NaN; }); unit = u; }

  const look = (moved: boolean) => {
    const el = box.current!, map = el.firstElementChild as HTMLElement;
    const x0 = (el.scrollLeft - map.offsetLeft) / unit + origin.c, y0 = (el.scrollTop - map.offsetTop) / unit + origin.r;
    const w = el.clientWidth / unit, h = el.clientHeight / unit;
    if (moved) centre = { x: x0 + w / 2, y: y0 + h / 2 };
    const v = { c0: Math.floor(x0) - 1, c1: Math.ceil(x0 + w) + 1, r0: Math.floor(y0) - 1, r1: Math.ceil(y0 + h) + 1 };
    if (v.c0 !== view.c0 || v.c1 !== view.c1 || v.r0 !== view.r0 || v.r1 !== view.r1) { view = v; redraw((n) => n + 1); }
  };
  useEffect(() => {
    layer = over.current; screen = box.current;
    const fit = () => {
      const q = box.current!.getBoundingClientRect();
      // On a phone the five blocks a town starts with fill the width.
      baseUnit = Math.max(isPhone() ? clamp(Math.floor((q.width - 8) / 5.2), 62, 100) : 78, Math.floor(Math.min((q.width - 24) / (COLS + ROAD), (q.height - 24) / (ROWS + ROAD))));
      setBase(baseUnit);
      look(false);
    };
    const ro = new ResizeObserver(fit);
    if (isPhone()) {
      // The whole town won't fit, so open on the part that is owned.
      const st = ui.game.state, own = st.owned.flatMap((o, i) => (o && districtAt(cellPos(i).c, cellPos(i).r)?.id === 'home' ? [cellPos(i)] : []));
      if (own.length) centre = { x: own.reduce((n, q) => n + q.c + 0.5, 0) / own.length, y: own.reduce((n, q) => n + q.r + 0.5, 0) / own.length };
    }
    ro.observe(box.current!); fit();
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) { handsOn = performance.now(); return; } e.preventDefault(); setZoom((z) => z * Math.exp(-e.deltaY * 0.004)); };
    box.current!.addEventListener('wheel', wheel, { passive: false });
    // Two fingers zoom around the point between them. One finger scrolls natively.
    let pinch: { gap: number; zoom: number; at: Point } | null = null;
    const two = (e: TouchEvent) => {
      const q = box.current!.getBoundingClientRect(), [a, b] = [e.touches[0], e.touches[1]];
      return { gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - q.left - q.width / 2, y: (a.clientY + b.clientY) / 2 - q.top - q.height / 2 };
    };
    const touch = (e: TouchEvent) => {
      handsOn = performance.now();
      if (e.touches.length !== 2) { pinch = null; return; }
      e.preventDefault();
      const t = two(e);
      if (!pinch) { pinch = { gap: t.gap, zoom: zoomNow.current, at: { x: centre.x + t.x / unit, y: centre.y + t.y / unit } }; return; }
      const z = clamp(pinch.zoom * (t.gap / pinch.gap), ZOOM[0], ZOOM[1]), size = clamp(Math.round(baseUnit * z), 24, 220);
      centre = { x: pinch.at.x - t.x / size, y: pinch.at.y - t.y / size };
      if (size === unit) scrollTo(centre, false); else setZoom(() => z);
    };
    const lift = () => { pinch = null; };
    box.current!.addEventListener('touchstart', touch, { passive: false });
    box.current!.addEventListener('touchmove', touch, { passive: false });
    box.current!.addEventListener('touchend', lift);
    return () => { ro.disconnect(); layer = screen = null; for (const q of sprites.values()) q.el.remove(); sprites.clear(); };
  }, []);
  useLayoutEffect(() => { scrollTo(centre, false); look(false); }, [u]);

  // Drag to move around with a mouse. Touch screens scroll natively.
  const drag = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, l: box.current!.scrollLeft, t: box.current!.scrollTop, moved: false }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !(e.buttons & 1)) { if (d && !d.moved) drag.current = null; return; }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.moved = true; handsOn = performance.now();
    box.current!.scrollLeft = d.l - (e.clientX - d.x); box.current!.scrollTop = d.t - (e.clientY - d.y);
  };
  // People are tiny and moving, so a click near one counts.
  const grab = (e: MouseEvent) => {
    if (drag.current?.moved) { drag.current = null; e.stopPropagation(); return; }
    drag.current = null;
    if (ui.placing || !layer || !e.detail) return;
    const q0 = layer.getBoundingClientRect(), x = e.clientX - q0.left, y = e.clientY - q0.top;
    if (ui.layer) { if (!(e.target as Element).closest('.corner, .stopdot')) { e.stopPropagation(); pickCorner(Math.round(x / unit - ROAD / 2) + origin.c, Math.round(y / unit - ROAD / 2) + origin.r); } return; }
    let hit = 0, near = isTouch() ? 18 : 13;
    for (const [k, q] of sprites) if (k[0] === 'p') { const d = Math.hypot(q.x - x, q.y - y); if (d < near) { near = d; hit = +k.slice(1); } }
    if (hit) { e.stopPropagation(); set({ selection: { kind: 'person', id: hit } }); }
  };
  {
    const el = box.current, t = townBounds(s);
    if (el) fitUnit = Math.min((el.clientWidth - 12) / (t.c1 - t.c0 + 2), (el.clientHeight - 12) / (t.r1 - t.r0 + 2));
  }
  const night = nightness(s.time);
  return (
    <div class={`viewport ${seasonOf(s.time)}`} ref={box} style={{ '--n': `${night * 100}%` }} onScroll={() => look(true)} onPointerDown={down} onPointerMove={move} onClickCapture={grab}>
      <div class={`map ${s.weather} ${night > 0.45 ? 'night' : ''} ${u < 62 ? 'far' : ''} ${ui.layer ? 'layered' : ''}`}
        style={{ '--u': `${u}px`, width: `${(b.c1 - b.c0 + ROAD) * u}px`, height: `${(b.r1 - b.r0 + ROAD) * u}px` }}>
        <Roads />
        <RoadNames />
        <Tiles />
        <Lines />
        <div class="gate" style={{ top: `calc(var(--u) * ${3 - b.r0 + ROAD / 2})` }} title="Visitors and exports use this road">&lt;=&gt;</div>
        <div class="movers" ref={over} aria-hidden="true" />
        <div class="sky" aria-hidden="true" />
      </div>
    </div>
  );
}

const SPEED_BUTTONS: [number, string, string][] = [[0, '||', 'Pause'], [SPEEDS[0], '>', 'Normal speed'], [SPEEDS[1], '>>', 'Fast'], [SPEEDS[2], '>>>', 'Very fast']];
export const Speeds = () => <div class="speeds" role="group" aria-label="Game speed">{SPEED_BUTTONS.map(([v, l, t]) =>
  <button key={v} aria-pressed={ui.speed === v} aria-label={t} title={t} onClick={() => set({ speed: v })}>{l}</button>)}</div>;

/** Phones only: what is being placed, and a yes or no once a block is chosen. */
function Placing() {
  const s = ui.game.state, def = STRUCTURES[ui.placing!], at = ui.spot, looks = at ? Math.round(appealAt(s, at.c, at.r)) : 0;
  const build = () => { if (at && send({ type: 'build', def: def.id, ...at }).ok) set({ placing: null, selection: null, sheet: 'closed' }); };
  return <div class="placing" role="status">
    <p><b>{def.name}</b> {at ? `${addressOf(s, at)}, looks ${looks > 0 ? '+' : ''}${looks}` : `${tap()} an empty block`}</p>
    {at && <button class="main" onClick={build}>Build ${Math.round(quote(s, def.id).cost).toLocaleString('en-US')}</button>}
    <button onClick={() => set({ placing: null })}>Cancel</button>
  </div>;
}

/** What to do next in a new town. It sits above the map so it never covers a block. */
function Guide() {
  const s = useUi().game.state, now = guideNow(s), steps = guideSteps(s);
  if (!now) return null;
  const def = now.state === 'todo' ? now.def : undefined, end = now.id === 'end';
  return <div class="guide" role="status">
    <ol>{steps.map((q) => <li key={q.id} class={`${q.state} ${q === steps.find((k) => k.id === now.id) ? 'now' : ''}`} title={q.title}>{q.state === 'done' ? 'ok' : q.state === 'wait' ? '..' : steps.indexOf(q) + 1}</li>)}</ol>
    <p><b>{now.title}</b>{!end && <i class="count">{steps.findIndex((k) => k.id === now.id) + 1} of {steps.length}</i>} {now.short ? `${STRUCTURES[def!].name} needs $${now.short} more. ${now.loan ? 'The bank can lend it.' : 'Demolishing something gives money back, or the county will help tomorrow.'}` : now.note ?? now.text}</p>
    {now.short && now.loan && <button class="main" onClick={() => set({ tab: 'bank', selection: null, placing: null })}>Open the bank</button>}
    {def && !now.short && <button class="main" aria-pressed={ui.placing === def} onClick={() => set({ placing: ui.placing === def ? null : def, tab: 'build', selection: null })}>{ui.placing === def ? `Now ${tap().toLowerCase()} a block` : `Place ${STRUCTURES[def].name}`}</button>}
    <button class={end ? 'main' : 'quiet'} onClick={() => send({ type: 'endGuide' })}>{end ? 'Got it' : 'Skip the guide'}</button>
  </div>;
}

const ZOOM = [0.3, 2];
/** The map, with a bar beneath it for getting around and buying districts. */
export function Stage() {
  const { game } = useUi(), s = game.state, [zoom, set1] = useState(1);
  const setZoom = (f: (z: number) => number) => set1((z) => clamp(f(z), ZOOM[0], ZOOM[1]));
  const b = townBounds(s), folded = ui.look === 'paper', mid = folded ? paper.centre() : centre, here = districtAt(Math.floor(mid.x), Math.floor(mid.y))?.id;
  const wide = s.districts.length > 1;
  const zoomBy = (k: number) => (folded ? paper.zoom(k) : setZoom((z) => z * k));
  const fitAll = () => { if (folded) return paper.fitAll(); centre = { x: (b.c0 + b.c1) / 2, y: (b.r0 + b.r1) / 2 }; setZoom(() => Math.floor(fitUnit) / baseUnit); };
  // The sheet takes room from the map, so bring whatever was picked back into view.
  const sel = ui.selection, key = sel ? JSON.stringify(sel) : '';
  useEffect(() => {
    if (!sel || !isPhone() || ui.sheet === 'closed') return;
    const x = sel.kind === 'structure' ? s.structures[sel.id] : sel.kind === 'lot' ? sel : undefined;
    const at = x ? { x: x.c + 0.6, y: x.r + 0.6 } : sel.kind === 'person' ? s.people[sel.id]?.pos : undefined;
    if (at) setTimeout(() => lookAt(at), 60);
  }, [key, ui.sheet]);
  const zoomer = <div class="zoom" role="group" aria-label="Zoom">
    <button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>-</button>
    <button aria-label="Whole town" onClick={fitAll}><span class="wide">Whole town</span><span class="slim">All</span></button>
    <button aria-label="Zoom in" onClick={() => zoomBy(1.3)}>+</button>
  </div>;
  return <div class="stage">
    <Guide />
    <div class="mapwrap">
      {folded ? <PaperMap /> : <TownMap zoom={zoom} setZoom={setZoom} />}
      <div class="toasts" role="status">{ui.toasts.map((t) => <div key={t.id} class={t.mood}>{t.text}</div>)}</div>
      <LayerSwitch />
      <div class="thumbs">{ui.layer?.adding ? <Laying /> : ui.placing ? <Placing /> : <><Speeds />{zoomer}</>}</div>
    </div>
    <div class={`getabout ${s.districts.length > 1 || s.cash >= districtCost(s) ? '' : 'early'}`}>
      <div class="places">{DISTRICTS.map((d) => {
        const state = districtState(s, d.id);
        if (state === 'open') return <button key={d.id} class="open" aria-current={wide && here === d.id ? 'true' : undefined} onClick={() => { handsOn = performance.now(); lookAt({ x: (d.dc + 0.5) * COLS, y: (d.dr + 0.5) * ROWS }, true); }}>{d.name}</button>;
        return <button key={d.id} class={state} onClick={() => set({ selection: { kind: 'district', id: d.id }, placing: null })}>{d.name}{state === 'sale' && <small> ${districtCost(s).toLocaleString('en-US')}</small>}</button>;
      })}</div>
      {zoomer}
    </div>
  </div>;
}
