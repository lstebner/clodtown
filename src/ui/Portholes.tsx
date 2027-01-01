/** Round windows with live views of whatever is worth watching. Press one to go there. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { activityOf, defOf, index, isBuilt, isCamp, isDaytime, statusOf, type GameState, type Structure } from '../sim';
import { artOf } from './theme';
import { isPhone, isShort, ui, useUi } from './store';
import { paper } from './Paper';
import { Face, cap, openThing, st } from './bits';

interface View { kind: 'structure' | 'person'; id: number }
type Seen = View & { since: number };
const KEEP = 22000;
/** What each window is showing, kept for a while so that there is time to see it. */
let watching: Seen[] = [];
const same = (a: View, b: View) => a.kind === b.kind && a.id === b.id;

/** Somebody out and about, somewhere busy, and something in progress: one list to each window, best first. */
function sights(s: GameState): View[][] {
  const ix = index(s), on = (x: Structure): View => ({ kind: 'structure', id: x.id }), busy = (x: Structure) => ix.guests.get(x.id) ?? 0;
  const out = ix.people.filter((p) => p.at === null && p.trip && p.doing !== 'drive' && !p.ride), rank = (p: (typeof out)[number]) => (p.critic ? 3 : p.star ? 2 : p.kind === 'resident' ? 1 : 0), turn = Math.floor(s.time / 90);
  const people = [...out].sort((a, b) => rank(b) - rank(a) || ((a.id * 31 + turn) % 17) - ((b.id * 31 + turn) % 17)).map((p): View => ({ kind: 'person', id: p.id }));
  const all = ix.structures.filter((x) => !isCamp(x)), alarm = all.filter((x) => statusOf(s, x).tone === 'alert' && !x.ruined), places = all.filter((x) => isBuilt(x) && !x.ruined);
  return [people, [...alarm, ...places.filter(busy).sort((a, b) => busy(b) - busy(a)), ...(isDaytime(s.time) ? [] : places.filter((x) => defOf(x).beds))].map(on),
    [...all.filter((x) => !isBuilt(x) && x.buildLeft < x.buildTotal), ...places.filter((x) => x.farm || defOf(x).recipe), ...places.filter((x) => defOf(x).trucks)].map(on)];
}
function choose(s: GameState, n: number): Seen[] {
  const now = performance.now(), lists = sights(s), sel = ui.selection;
  if (sel?.kind === 'person' && s.people[sel.id]) return (watching = [{ kind: 'person', id: sel.id, since: now }]);
  const next: Seen[] = [], sight = (q: View) => (q.kind === 'person' ? s.people[q.id]?.at === null : !!s.structures[q.id]);
  for (let i = 0; i < n; i++) {
    const old = watching[i], fresh = (q: View) => sight(q) && !next.some((k) => same(k, q)) && !watching.some((k, j) => j !== i && same(k, q));
    if (old && now - old.since < KEEP && sight(old) && !next.some((k) => same(k, old))) { next.push(old); continue; }
    const pool = [...lists[i], ...lists[(i + 1) % 3]].filter(fresh), pick = pool.slice(0, 5).find((q) => !old || !same(q, old)) ?? pool[0];
    if (pick) next.push({ ...pick, since: now });
  }
  return (watching = next);
}

function Window({ q }: { q: View }) {
  const s = st(), lens = useRef<HTMLCanvasElement>(null), p = q.kind === 'person' ? s.people[q.id] : undefined, x = q.kind === 'structure' ? s.structures[q.id] : p?.at ? s.structures[p.at] : undefined, live = ui.look === 'paper';
  useEffect(() => (live ? paper.watch(lens.current!, () => { const g = ui.game.state; return q.kind === 'person' ? g.people[q.id] ?? null : g.structures[q.id] ?? null; }) : undefined), [live, q.kind, q.id]);
  const name = p?.name ?? x?.name ?? '', news = p ? activityOf(s, p) : x ? cap(statusOf(s, x).short) : '';
  return <button class="porthole" onClick={() => openThing(q.kind, q.id)} aria-label={`${name}: ${news}`}>
    <span class="lens">{live ? <canvas ref={lens} width={264} height={264} aria-hidden="true" /> : x && !p ? <pre aria-hidden="true">{artOf(x)}</pre> : p && <Face p={p} />}</span><span class="plate"><b>{name}</b><small>{news}</small></span>
  </button>;
}
export function Portholes() {
  const s = useUi().game.state, [, again] = useState(0), alone = ui.selection?.kind === 'person';
  useEffect(() => { const f = () => again((n) => n + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  if (!ui.portholes && !alone) return null;
  const room = alone || isPhone() || isShort() ? 1 : Math.max(1, Math.min(3, Math.floor((innerHeight - 270) / 200)));
  return <div class={`portholes ${alone ? 'alone' : ''}`} role="group" aria-label="Live views">{choose(s, room).map((q) => <Window key={`${q.kind}${q.id}`} q={q} />)}</div>;
}
