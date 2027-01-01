/** Cards for land the town could take on: a block of forest, or a whole district. */
import { COLS, DEVELOP, DISTRICTS, ROWS, canBuyLand, districtCost, districtWait, landCost } from '../sim';
import { send, set, ui } from './store';
import { lookAt, onScreen } from './Map';
import { Card } from './Ring';
import { Pay, money, st } from './bits';

export function Forest({ c, r }: { c: number; r: number }) {
  const s = st(), cost = landCost(s, c, r);
  return <Card at={() => onScreen({ x: c + 0.5, y: r + 0.5 })} title="Forest and rubble">
    {canBuyLand(s, c, r) ? <><p>Clear it out and it's yours to build on.</p>
      <Pay cost={cost} go={() => { if (send({ type: 'buyLand', c, r }).ok) set({ selection: { kind: 'lot', c, r }, hand: ui.deck }); }}>Clear it!</Pay></>
      : <p class="status warn">Too far out for now. Clear your way over, one block at a time.</p>}
  </Card>;
}
export function District({ id }: { id: string }) {
  const s = st(), d = DISTRICTS.find((q) => q.id === id)!, cost = districtCost(s), wait = districtWait(s, id), mid = { x: (d.dc + 0.5) * COLS, y: (d.dr + 0.5) * ROWS };
  return <Card at={() => onScreen(mid)} title={`${d.name} district`}>
    <p>Sixty blocks of wild forest, waiting for a town! Clearing starts at {money(DEVELOP.district.first)} a block.</p>
    {wait ? <p class="status warn">{wait}</p> : <Pay cost={cost} go={() => { if (send({ type: 'buyDistrict', id }).ok) { set({ selection: null }); lookAt(mid, true); } }}>Buy the rights</Pay>}
  </Card>;
}
