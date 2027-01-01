/** Cards for land the town could take on: a block of forest, or a whole district. */
import { COLS, DEVELOP, DISTRICTS, ROWS, canBuyLand, districtCost, districtWait, landCost } from '../sim';
import { send, set, ui } from './store';
import { lookAt, onScreen } from './Map';
import { Card } from './Ring';
import { Pay, money, st } from './bits';

export function Forest({ c, r }: { c: number; r: number }) {
  const s = st(), cost = landCost(s, c, r);
  return <Card at={() => onScreen({ x: c + 0.5, y: r + 0.5 })} title="Forest and rubble">
    {canBuyLand(s, c, r) ? <><p>Clear it out, lay some road, and it's yours to build on. It opens up the blocks beyond, too.</p>
      <Pay cost={cost} go={() => { if (send({ type: 'buyLand', c, r }).ok) set({ selection: { kind: 'lot', c, r }, hand: ui.deck }); }}>Clear it!</Pay>
      <p class="hint">Each block costs a little more than the last.</p></>
      : <p class="status warn">Too far out for now. Clear your way over, one block at a time.</p>}
  </Card>;
}
export function District({ id }: { id: string }) {
  const s = st(), d = DISTRICTS.find((q) => q.id === id)!, cost = districtCost(s), wait = districtWait(s, id), mid = { x: (d.dc + 0.5) * COLS, y: (d.dr + 0.5) * ROWS };
  return <Card at={() => onScreen(mid)} title={`${d.name} district`}>
    <p>Sixty blocks of wild forest, waiting for a town! Buy the rights, then clear them one at a time from {money(DEVELOP.district.first)} each. Roads follow as you go.</p>
    {wait ? <p class="status warn">{wait}</p> : <Pay cost={cost} go={() => { if (send({ type: 'buyDistrict', id }).ok) { set({ selection: null }); lookAt(mid, true); } }}>Buy the rights</Pay>}
    <p class="hint">Each district costs more than the last. It's a long ride from downtown, so give it a warehouse and a few shops of its own.</p>
  </Card>;
}
