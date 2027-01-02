/** Cards for land the town could take on: a block of forest, or a whole district. */
import { islandOf, districtLand, canBuyLand, cellPos, clearCost, districtAt, districtCost, districtWait, landCost, wildAt } from '../sim';
import { send, set, ui } from './store';
import { lookAt, onScreen } from './Map';
import { Card } from './Ring';
import { Pay, money, st } from './bits';

export function Forest({ c, r }: { c: number; r: number }) {
  const s = st(), cost = landCost(s), w = wildAt(s, c, r), at = () => onScreen({ x: c + 0.5, y: r + 0.5 });
  if (w?.kind === 'volcano') return <Card at={at} title={w.name}><p>She rumbles a bit, but she means well. You can't flatten this one.</p></Card>;
  if (w) return <Card at={at} title={w.name}>
    <p>{w.kind === 'lake' ? 'Waterfront property! Build around it, or pull the plug.' : 'What a view! Build around it, or bring in the dynamite.'}</p>
    <Pay cost={clearCost(s, c, r)} go={() => send({ type: 'clearLand', c, r })}>{w.kind === 'lake' ? 'Drain this block' : 'Flatten this block'}</Pay>
  </Card>;
  return <Card at={at} title="Forest and rubble">
    {canBuyLand(s, c, r) ? <><p>Clear it out and it's yours to build on.</p>
      <Pay cost={cost} go={() => { if (send({ type: 'buyLand', c, r }).ok) set({ selection: { kind: 'lot', c, r }, hand: ui.deck }); }}>Clear it!</Pay></>
      : <p class="status warn">Too far out for now. Clear your way over, one block at a time.</p>}
  </Card>;
}
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
export function District({ id }: { id: string }) {
  const s = st(), d = islandOf(s).districts.find((q) => q.id === id)!, cost = districtCost(s), wait = districtWait(s, id), mid = districtLand(s, d), sights = s.wild.filter((w) => districtAt(s, cellPos(w.cells[0]).c, cellPos(w.cells[0]).r) === d).map((w) => w.name);
  return <Card at={() => onScreen(mid)} title={`${d.name} district`}>
    <p>{sights.length ? `Wild forest, with ${list(sights)}.` : 'Sixty blocks of wild forest, waiting for a town!'} Clearing starts at {money(landCost(s))} a block.</p>
    {wait ? <p class="status warn">{wait}</p> : <Pay cost={cost} go={() => { if (send({ type: 'buyDistrict', id }).ok) { set({ selection: null }); lookAt(mid, true); } }}>Buy the rights</Pay>}
  </Card>;
}
