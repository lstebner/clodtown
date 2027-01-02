/** The papercraft map: loads the 3D scene, and turns fingers, mouse and keys into moves and choices. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { oldTown, islandOf, districtLand, cornerName, crowds, siteWait, stopPrice, stopWait, footfall, addressOf, appealAt, canBuyLand, guideShows, cellPos, clamp, comboOf, districtAt, index, isOpen, clearCost, landCost, wildAt, townBounds, statusOf, topLevel, type Coat, type Person, type Point, type Structure } from '../sim';
import { busyness, districtSign } from './theme';
import { PITCH, SIZE, TILT, TURN } from './paper-size';
import type { Hit, Lens, PaperScene } from './paper-scene';
import { clearing, isPhone, isTouch, onSim, pickCorner, pickLot, pickPlace, set, setLook, toast, ui, useUi } from './store';

const lenses = new Set<Lens>();
let scene: PaperScene | null = null, tags: HTMLElement | null = null, floats: HTMLElement | null = null, handsOn = 0, frames = 0, fresh = true;
/** Where each tag belongs in the town. */
const spots = new WeakMap<Element, () => [number, number, number]>();
/** The camera's slow wander behind the title screen: since when, and around which town. */
let stroll = { since: 0, last: 0, game: null as unknown };
const world = (p: Point) => ({ x: p.x * PITCH, z: p.y * PITCH });

/** The town, and the land it could grow into next. */
const around = (): [number, number, number, number] => { const b = townBounds(ui.game.state); return [b.c0 - 0.3, b.r0 - 1, b.c1 + 1, b.r1 + 1]; };
/** What the rest of the page may ask of this map. Everything is safe to call before it has loaded. */
export const paper = {
  centre: (): Point => (scene ? { x: scene.view.x / PITCH, y: scene.view.z / PITCH } : oldTown(ui.game.state)),
  /** Where a place is on the screen: on the ground, halfway up a building, or over someone's head. */
  at(p: Point, id?: number, who?: number) {
    if (!scene) return null;
    const q = who ? scene.walkers.find((k) => k.id === who) : undefined;
    return q ? scene.project(q.x, q.y + 1.2, q.z) : scene.project(p.x * PITCH, id ? scene.topOf(id) * 0.45 : 0, p.y * PITCH);
  },
  blimpAt: () => scene?.blimpAt ?? null,
  /** Brings a place into the clear part of the map. Leaves the map alone if it is already there. */
  lookAt(p: Point, always = false) {
    if (!scene) return;
    const w = world(p), at = scene.project(w.x, 0.5, w.z), k = clearing(), { width, height, view } = scene;
    if (!always && at.x > k.l && at.y > k.t && at.x < width - k.r && at.y < height - k.b) return;
    const mid = scene.groundAt((k.l + width - k.r) / 2, (k.t + height - k.b) / 2);
    scene.goal = { ...scene.goal, x: view.x + w.x - mid.x, z: view.z + w.z - mid.z }; scene.wake(1500);
  },
  /** Films a person or a building into a small canvas, until the function it returns is called. */
  watch(canvas: HTMLCanvasElement, who: () => Person | Structure | null) {
    const lens: Lens = { ink: canvas.getContext('2d')!, aim: () => {
      const q = who(), s = ui.game.state, p = q && 'wallet' in q ? q : null, x = p?.at ? s.structures[p.at] : q && !p ? (q as Structure) : null;
      if (x) return { x: (x.c + 0.5) * PITCH, z: (x.r + 0.5) * PITCH + 1, high: scene!.tallOf(x.id), wide: 10.5 };
      return p ? { ...scene!.whereIs(p), high: 1.6, wide: 8 } : null;
    } };
    lenses.add(lens); if (scene) scene.wake();
    return () => { lenses.delete(lens); };
  },
  zoom(k: number) { if (scene) { scene.goal = { ...scene.goal, unit: clamp((scene.goal?.unit ?? scene.view.unit) * k, SIZE.min, SIZE.max) }; scene.wake(1500); } },
  fitAll() {
    if (!scene) return;
    scene.goal = scene.fit(...around()); scene.wake(1500);
  },
  draw() {
    if (!scene || document.hidden) return;
    if (ui.title) wander(scene); else if (frames++ % 30 === 0) follow();
    if (scene.frame() || fresh) { fresh = false; place(tags); place(floats); }
  },
  /** Glides from wherever the title screen left off to where a game begins. */
  open() {
    if (!scene) return;
    scene.goal = { ...opening(scene), pace: 3.2 }; scene.wake(4000);
  },
  /** Starts somewhere new, out of sight: a little further out than it ends up. */
  land() {
    if (!scene) return;
    const to = opening(scene); Object.assign(scene.view, to, { unit: to.unit * 0.7 }); scene.goal = { ...to, pace: 2.4 }; scene.wake(4000);
  },
  /** A picture of a building for the panels, once the paper is ready. */
  picture: (def: string, level?: number, crop?: string, coat?: Coat) => (ui.look === 'paper' && scene ? scene.picture(def, level, crop, coat) : null),
};
/** Where the camera is when a game begins: the whole town, or on a phone, where that won't fit, the land that is owned. */
function opening(q: PaperScene) {
  const s = ui.game.state, own = s.owned.flatMap((o, i) => (o && districtAt(s, cellPos(i).c, cellPos(i).r)?.needs.length === 0 ? [cellPos(i)] : [])), keep = { ...q.view }, start = { turn: 0.12, tilt: TILT.start };
  const mean = (k: 'c' | 'r') => (own.reduce((n, p) => n + p[k] + 0.5, 0) / own.length) * PITCH;
  if (isPhone() && own.length) return { x: mean('c'), z: mean('r'), unit: clamp(q.width / 4.4, 70, 130), ...start };
  Object.assign(q.view, start); const to = q.fit(...around()); Object.assign(q.view, keep); q.aim();
  return { ...to, ...start };
}
/** Drifts round the town behind the title screen, near enough to see people, and with the middle of town clear of the menu. */
function wander(q: PaperScene) {
  const now = performance.now(), dt = Math.min(0.1, (now - stroll.last) / 1000), all = index(ui.game.state).structures, v = q.view, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!all.length) return;
  const jump = stroll.game === null || (ui.veil && stroll.game !== ui.game); if (stroll.game !== ui.game || now - stroll.last > 2000) stroll.since = now;
  stroll.last = now; stroll.game = ui.game;
  const t = still ? 0 : (now - stroll.since) / 1000, mid = (k: 'c' | 'r') => all.reduce((n, x) => n + x[k] + 0.5, 0) / all.length, far = (k: 'c' | 'r', m: number) => Math.min(2.2, Math.sqrt(all.reduce((n, x) => n + (x[k] + 0.5 - m) ** 2, 0) / all.length));
  const c = mid('c'), r = mid('r'), phone = isPhone(), unit = phone ? clamp(q.width / 3.1, 90, 190) : clamp(q.width / 8.2, 120, 250), turn = 0.05 + Math.sin(t / 19) * 0.3;
  // The menu is down the left, or on a phone at the foot.
  const side = phone ? 0 : (q.width * 0.17) / unit, down = phone ? (q.height * 0.06) / unit : 0;
  const to = { x: (c + Math.sin(t / 27) * far('c', c) - side * Math.cos(turn)) * PITCH, z: (r + Math.sin(t / 21) * far('r', r) * 0.8 + side * Math.sin(turn) + down) * PITCH, unit: unit * (1 + Math.sin(t / 33) * 0.1), turn, tilt: 0.62 + Math.sin(t / 25) * 0.07 };
  const k = jump || still ? 1 : 1 - Math.exp(-dt * 1.4);
  q.goal = null; for (const key of ['x', 'z', 'unit', 'turn', 'tilt'] as const) v[key] += (to[key] - v[key]) * k;
}
/** Keeps the selected person on screen, unless the player has just moved the map. */
function follow() {
  if (ui.selection?.kind !== 'person' || performance.now() - handsOn < 6000) return;
  const p = ui.game.state.people[ui.selection.id];
  if (p?.trip || p?.ride) paper.lookAt(p.pos);
}
function place(box: HTMLElement | null) {
  const hides = scene?.hides();
  if (box && scene) for (const el of box.children as unknown as Iterable<HTMLElement>) {
    const at = spots.get(el)?.();
    if (at) { const p = scene.project(...at); el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; el.toggleAttribute('data-under', !!hides?.(p.x, p.y - 13)); }
  }
}
onSim((e) => {
  if (!('at' in e) || !floats || !scene || document.hidden || floats.childElementCount > 24) return;
  const w = world(e.at), p = scene.project(w.x, 2, w.z);
  if (p.x < 0 || p.y < 0 || p.x > scene.width || p.y > scene.height) return;
  const el = document.createElement('div'), text = document.createElement('b');
  text.className = e.type === 'cash' ? (e.amount > 0 ? 'plus' : 'minus') : 'note'; text.textContent = e.type === 'cash' ? `${e.amount > 0 ? '+' : '-'}$${Math.abs(e.amount)}` : e.text;
  el.append(text); spots.set(el, () => [w.x, 2.4, w.z]); floats.append(el); fresh = true;
  setTimeout(() => el.remove(), 1500);
});

/** Small card labels. Problems are always shown. The rest appear under the pointer, or when reached with the keyboard. */
function Tags({ hover }: { hover: Hit }) {
  const s = useUi().game.state, sel = ui.selection, out: JSX.Element[] = [];
  if (!scene) return null;
  const v = scene.view, w = scene.width / v.unit / 2 + 1, h = scene.height / v.unit / Math.sin(v.tilt) / 2 + 1.5, seen = (c: number, r: number) => Math.abs(c + 0.5 - v.x / PITCH) < w && Math.abs(r + 0.5 - v.z / PITCH) < h;
  const pin = (at: () => [number, number, number]) => (el: Element | null) => { if (el) spots.set(el, at); }, far = v.unit < 58;
  const y = ui.layer, t = s.transit;
  if (y && t) {
    const waiting = crowds(s).waiting, line = t.lines.find((l) => l.id === y.line), over = (p: Point) => hover?.kind === 'corner' && hover.x === p.x && hover.y === p.y, at = (p: Point) => pin(() => [p.x * PITCH, scene!.deck + 0.9, p.y * PITCH]);
    for (const q of Object.values(t.stops)) {
      if (q.kind !== y.kind || !seen(q.x - 0.5, q.y - 0.5)) continue;
      const n = waiting.get(q.id) ?? 0, join = y.adding && line && !line.stops.includes(q.id), on = y.stop === q.id || over(q) || (y.spot?.x === q.x && y.spot.y === q.y);
      out.push(<button key={`t${q.id}`} class={`tag stop ${n || join ? 'loud' : ''} ${on ? 'open' : ''}`} ref={at(q)} aria-label={`${cornerName(s, q)}, ${n} waiting`} onClick={() => pickCorner(q.x, q.y)}><b>{cornerName(s, q)}</b><span>{join ? 'Share' : far && !on ? n : `${n} waiting`}</span></button>);
    }
    const trips = y.adding ? footfall(s) : new Map<string, number>(), most = Math.max(0, ...trips.values());
    const { c0, r0, cols, rows } = islandOf(s);
    if (y.adding) for (let c = c0; c <= c0 + cols; c++) for (let r = r0; r <= r0 + rows; r++) {
      const p = { x: c, y: r }, n = trips.get(`${c},${r}`) ?? 0, on = over(p) || (y.spot?.x === c && y.spot.y === r);
      if (seen(c - 0.5, r - 0.5) && !stopWait(s, y.kind, c, r)) out.push(<button key={`q${c},${r}`} class={`tag corner loud b${busyness(n, most)} ${far ? 'small' : ''} ${on ? 'open' : ''}`} ref={pin(() => [c * PITCH, 0.1, r * PITCH])} aria-label={`Build at ${cornerName(s, p)}, ${n} trips a day nearby`} onClick={() => pickCorner(c, r)}><b>{cornerName(s, p)}</b><span>{on ? `$${stopPrice(s, y.kind, y.line, p).toLocaleString('en-US')}, ${n} trips a day nearby` : far ? '' : '+'}</span></button>);
    }
    fresh = true;
    return <>{out}</>;
  }
  for (const x of index(s).structures) {
    if (!seen(x.c, x.r)) continue;
    const st = statusOf(s, x), on = sel?.kind === 'structure' && sel.id === x.id, over = hover?.kind === 'structure' && hover.id === x.id, id = x.id, top = x.level >= topLevel(x);
    const loud = !ui.placing && !on && (st.tone === 'warn' || st.tone === 'alert' || st.tone === 'build');
    out.push(<button key={`s${id}`} class={`tag ${st.tone} ${loud ? 'loud' : ''} ${over && !on ? 'open' : ''}`} ref={pin(() => [(x.c + 0.5) * PITCH, scene!.topOf(id) + 0.5, (x.r + 0.5) * PITCH - 0.5])}
      aria-label={`${x.name}${x.level > 1 ? `, level ${x.level}` : ''}: ${st.long}`} onClick={() => pickPlace(id)}>
      <b>{x.name}{x.level > 1 && <i>{top ? ' ★' : ` ${x.level}`}</i>}</b><span>{far && loud && !on && !over ? '!' : st.short}</span>{comboOf(s, x) && (on || over) && <small>{comboOf(s, x)}</small>}
    </button>);
  }
  const land = guideShows(s, 'land'), extras = guideShows(s, 'extras');
  s.owned.forEach((own, i) => {
    const { c, r } = cellPos(i);
    if (!seen(c, r) || !isOpen(s, c, r) || index(s).grid.has(i) || (!own && !canBuyLand(s, c, r) && !wildAt(s, c, r))) return;
    if (own && ui.placing && siteWait(s, ui.placing, c, r)) return;
    const wild = wildAt(s, c, r); if (wild?.kind === 'volcano' && wild.cells[0] !== i) return;
    const looks = Math.round(appealAt(s, c, r)), over = hover?.kind === 'lot' && hover.c === c && hover.r === r, text = own ? (!ui.placing ? 'Build here' : extras ? `looks ${looks > 0 ? '+' : ''}${looks}` : '+') : `$${(wild ? clearCost(s, c, r) : landCost(s)).toLocaleString('en-US')}`;
    out.push(<button key={`l${i}`} class={`tag plot ${own ? '' : 'forest'} ${(own ? ui.placing : land && !ui.placing && !wild) && !far ? 'loud' : ''} ${over ? 'open' : ''}`} ref={pin(() => [(c + 0.5) * PITCH, wild?.kind === 'mountain' ? 4 : wild?.kind === 'dune' ? 3 : wild?.kind === 'volcano' ? 6 : 0.3, (r + 0.5) * PITCH + 1])}
      aria-label={own ? `Empty block at ${addressOf(s, { c, r })}` : `${wild?.name ?? (islandOf(s).climate === 'desert' ? 'Sand' : 'Forest')} at ${addressOf(s, { c, r })}, ${text} to ${wild ? 'clear' : 'develop'}`} onClick={() => pickLot(c, r)}>{wild && <b>{wild.name}</b>}{wild?.kind !== 'volcano' && <span>{text}</span>}</button>);
  });
  for (const d of islandOf(s).districts) {
    if (s.districts.includes(d.id)) continue;
    const mid = districtLand(s, d);
    out.push(<button key={d.id} class={`tag land ${land ? 'loud' : ''}`} ref={pin(() => [mid.x * PITCH, 3, mid.y * PITCH])} onClick={() => set({ selection: { kind: 'district', id: d.id }, placing: null })}><b>{d.name}</b><span>{districtSign(s, d.id)}</span></button>);
  }
  for (const p of index(s).people) if (p.at === null && (p.star || p.critic || (sel?.kind === 'person' && sel.id === p.id)) && p.doing !== 'drive' && seen(p.pos.x - 0.5, p.pos.y - 0.5)) {
    const id = p.id;
    out.push(<div key={`p${id}`} class="tag name-tag loud" aria-hidden="true" ref={pin(() => { const q = scene!.walkers.find((k) => k.id === id); return q ? [q.x, q.y + 1.3, q.z] : scene!.seatOf(s.people[id]) ?? [0, -9999, 0]; })}><span>{p.critic ? 'Critic' : p.name}</span></div>);
  }
  fresh = true;
  return <>{out}</>;
}

export function PaperMap() {
  const { game } = useUi(), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), labels = useRef<HTMLDivElement>(null), rising = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false), [hover, setHover] = useState<Hit>(null);
  useEffect(() => {
    let gone = false, stop = () => {};
    const fail = (e: unknown) => { if (gone) return; console.error('The papercraft map could not start', e); toast('3D could not start here, so this is the classic map.', 'meh'); set({ look: 'ascii' }); };
    // Loaded on demand, so the classic map never downloads the 3D library. The signs need their lettering first.
    Promise.all([import('./paper-scene'), document.fonts.load('800 40px Overpass'), document.fonts.load('700 26px Overpass')]).then(([{ PaperScene }]) => {
      if (gone) return;
      const q = new PaperScene(canvas.current!), el = box.current!, r = el.getBoundingClientRect();
      q.lenses = lenses; scene = q; tags = labels.current; floats = rising.current;
      const ro = new ResizeObserver(() => { const k = el.getBoundingClientRect(); q.resize(k.width, k.height); fresh = true; });
      q.resize(r.width, r.height); q.sync();
      stroll.game = null; if (ui.title) wander(q); else Object.assign(q.view, opening(q)); ro.observe(el);
      stop = () => { ro.disconnect(); q.dispose(); };
      if (import.meta.env.DEV) Object.assign(window, { paper: q });
      setReady(true); set({});
    }).catch(fail);
    return () => { gone = true; stop(); scene = tags = floats = null; };
  }, []);
  useEffect(() => { if (ready) scene?.sync(); });

  useEffect(() => {
    if (!ready) return;
    const el = box.current!, q = scene!, down = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; ground: { x: number; z: number }; turn: number; tilt: number; swing: boolean; moved: boolean } | null = null, pinch: { gap: number; angle: number; unit: number; turn: number; ground: { x: number; z: number } } | null = null;
    const at = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const hold = (ground: { x: number; z: number }, p: { x: number; y: number }) => { q.aim(); const now = q.groundAt(p.x, p.y); q.view.x += ground.x - now.x; q.view.z += ground.z - now.z; q.aim(); };
    const busy = () => { handsOn = performance.now(); q.goal = null; q.wake(); };
    const turnTo = (turn: number, tilt: number) => { q.view.turn = clamp(turn, -TURN, TURN); q.view.tilt = clamp(tilt, TILT.min, TILT.max); };
    const two = () => { const [a, b] = [...down.values()]; return { gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), angle: Math.atan2(b.y - a.y, b.x - a.x), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; };
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { el.addEventListener(k, f, o); return () => el.removeEventListener(k, f, o); };
    const off = [
      on('pointerdown', (e) => {
        const p = at(e); down.set(e.pointerId, p);
        if (down.size === 1) start = { ...p, ground: q.groundAt(p.x, p.y), turn: q.view.turn, tilt: q.view.tilt, swing: e.button === 2 || e.shiftKey, moved: false };
        else if (down.size === 2) { const t = two(); if (start) start.moved = true; pinch = { gap: t.gap, angle: t.angle, unit: q.view.unit, turn: q.view.turn, ground: q.groundAt(t.mid.x, t.mid.y) }; }
      }),
      on('pointermove', (e) => {
        const p = at(e);
        if (!down.has(e.pointerId)) { if (e.pointerType === 'mouse') point(p); return; }
        down.set(e.pointerId, p);
        if (pinch && down.size === 2) { const t = two(), by = Math.atan2(Math.sin(t.angle - pinch.angle), Math.cos(t.angle - pinch.angle)); busy(); q.view.unit = clamp(pinch.unit * (t.gap / pinch.gap), SIZE.min, SIZE.max); turnTo(pinch.turn + by, q.view.tilt); hold(pinch.ground, t.mid); return; }
        if (!start || down.size > 1) return;
        if (!start.moved) { if (Math.hypot(p.x - start.x, p.y - start.y) < (e.pointerType === 'mouse' ? 5 : 9)) return; start.moved = true; el.setPointerCapture(e.pointerId); setHover(null); q.hover = null; }
        busy();
        if (start.swing) turnTo(start.turn - (p.x - start.x) * 0.004, start.tilt + (p.y - start.y) * 0.004); else hold(start.ground, p);
      }),
      ...(['pointerup', 'pointercancel'] as const).map((k) => on(k, (e) => { down.delete(e.pointerId); if (down.size < 2) pinch = null; if (down.size === 1 && start) { const [p] = down.values(); start = { ...start, ...p, ground: q.groundAt(p.x, p.y), turn: q.view.turn, tilt: q.view.tilt, moved: true }; } })),
      on('pointerleave', () => { q.hover = null; setHover(null); q.wake(); }),
      on('contextmenu', (e) => e.preventDefault()),
      on('wheel', (e) => { e.preventDefault(); const p = at(e), g = q.groundAt(p.x, p.y); busy(); q.view.unit = clamp(q.view.unit * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : e.ctrlKey ? 0.009 : 0.0016)), SIZE.min, SIZE.max); hold(g, p); }, { passive: false }),
      // Runs before the tags' own clicks, so the end of a drag never presses one.
      on('click', (e) => {
        const dragged = start?.moved; start = null;
        if (dragged) { e.stopPropagation(); e.preventDefault(); return; }
        if ((e.target as Element).closest('.tag')) return;
        const p = at(e); choose(q.pick(p.x, p.y, isTouch() ? 20 : 13, !!ui.placing));
      }, { capture: true }),
      on('keydown', (e) => {
        const step = 110 / q.view.unit * PITCH, by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (e.key === '+' || e.key === '=') paper.zoom(1.25); else if (e.key === '-') paper.zoom(0.8); else if (by) { handsOn = performance.now(); q.goal = { ...q.goal, x: (q.goal?.x ?? q.view.x) + by[0], z: (q.goal?.z ?? q.view.z) + by[1] }; q.wake(1500); } else return;
        e.preventDefault();
      }),
    ];
    let last = '';
    const point = (p: { x: number; y: number }) => { const hit = q.pick(p.x, p.y, 13, !!ui.placing), key = JSON.stringify(hit); el.style.cursor = hit ? 'pointer' : 'grab'; if (key === last) return; last = key; q.hover = hit; setHover(hit); q.wake(); };
    const choose = (hit: Hit) => {
      // A click on nothing in particular puts away whatever is open.
      if (!hit) return ui.layer || ui.placing ? undefined : set({ selection: null, hand: null, board: null, raised: null, places: false });
      if (hit.kind === 'blimp') set({ board: 'town' }); else if (hit.kind === 'corner') pickCorner(hit.x, hit.y); else if (hit.kind === 'lot') pickLot(hit.c, hit.r); else if (hit.kind === 'structure') pickPlace(hit.id); else set({ selection: hit, placing: null });
      q.wake();
    };
    return () => off.forEach((f) => f());
  }, [ready]);
  return <div class={`paper ${ready ? 'ready' : ''}`} ref={box} tabIndex={0} role="group" aria-label={`Map of ${game.state.town}. Arrow keys move it, plus and minus zoom.`}>
    <canvas ref={canvas} aria-hidden="true" />
    <div class="tags" ref={labels}>{ready && !ui.title && <Tags hover={hover} />}</div>
    <div class="floats" ref={rising} aria-hidden="true" />
    {!ready && !ui.title && <p class="folding">Folding the town...</p>}
  </div>;
}
/** A building's picture, or the ASCII one given as its child when there is no papercraft to photograph. */
export function Picture({ def, level, crop, coat, children }: { def: string; level?: number; crop?: string; coat?: Coat; children: ComponentChildren }) {
  const src = paper.picture(def, level, crop, coat);
  return src ? <img class="pic" src={src} alt="" /> : <>{children}</>;
}
/** Choosing the look, for the town menu. */
export const LookChoice = () => <div class="choice"><span>Map style</span><div class="seg">
  {([['paper', 'Papercraft'], ['ascii', 'Classic']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={ui.look === k} onClick={() => setLook(k)}>{l}</button>)}
</div></div>;
