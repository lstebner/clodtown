import { useState } from 'preact/hooks';
import { activityOf, notables, type Notable, type Person } from '../sim';
import { Portrait, notableColour } from './notables';
import { lookAt } from './Map';
import { set, ui } from './store';

const count = () => { const all = notables(ui.game.state); return `${all.filter((q) => q.state !== 'unknown').length} of ${all.length}`; };
export const stampsButton = () => <button class="plans stamps-btn" onClick={() => set({ dialog: 'stamps' })}>Notable people: {count()}</button>;

const find = (p: Person) => { set({ dialog: null, stamped: null, selection: { kind: 'person', id: p.id }, layer: null, placing: null, sheet: 'half' }); lookAt(p.pos, true); };

function News({ q }: { q: Notable }) {
  const s = ui.game.state, p = q.person;
  if (q.state === 'unknown') return <><b>Not met yet</b><p>Someone the town has still to meet. Look out for them in your packs of cards.</p></>;
  return <><b>{q.card.name}</b><p>{q.card.text}</p>
    <p>{p ? `${activityOf(s, p)}.`.replace(/([.!?])\.$/, '$1') : q.state === 'coming' ? 'On the way, as soon as there is a free bed.' : 'Has left town, and took the perk along.'}</p></>;
}
/** Everyone there is to collect. `fresh` has only just been picked, so their stamp is pressed on as the board opens. */
export function Stamps({ fresh, close }: { fresh: string | null; close: () => void }) {
  const all = notables(ui.game.state), [sel, pick] = useState(fresh), on = all.find((q) => q.card.id === sel);
  return <>
    <h2>Notable people</h2>
    <p>{all.every((q) => q.state !== 'unknown') ? 'The board is full. Everyone has come to town!' : `${count()} collected. Each one brings the town a perk for as long as they live here.`}</p>
    <div class="board">{all.map((q, i) => { const id = q.card.id, known = q.state !== 'unknown'; return <button key={id} class={`slot ${q.state} ${fresh === id ? 'fresh' : ''}`} aria-pressed={sel === id} onClick={() => pick(id)} aria-label={known ? `${q.card.name}${q.state === 'gone' ? ', left town' : ''}` : `Number ${i + 1}, not met yet`}>
      <span class="stamp" style={{ '--k': notableColour(id), '--lean': `${((i * 37) % 7) - 3}deg` }}><Portrait id={id} hidden={!known} />{!known && <i>{i + 1}</i>}</span><small>{known ? q.card.name : '?'}</small></button>; })}</div>
    <div class="foot"><div class="about" role="status">{on ? <News q={on} /> : <p>Pick a stamp to see who it is.</p>}</div><div class="acts">{on?.person && <button onClick={() => find(on.person!)}>Find them</button>}<button class="main" autofocus onClick={close}>{fresh ? 'Carry on' : 'Done'}</button></div></div>
  </>;
}
