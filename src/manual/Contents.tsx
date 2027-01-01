/** The contents. Pages that are still sealed are listed without saying what they are. */
import { Icon } from '../ui/icons';
import { DECKS, type DeckId } from '../ui/decks';
import { PARTS, allPages, pageOf, type PartId } from './kit';
import { useSeals } from './seals';

export function Contents() {
  const { known, isBroken } = useSeals(), pages = allPages();
  return <nav class="contents" aria-label="Contents">{(Object.keys(PARTS) as PartId[]).map((k) => {
    const mine = pages.filter((p) => p.part === k && !p.bare && !p.more && p.id !== 'contents');
    return <section key={k} style={{ '--c': PARTS[k].color }}><h3><Icon of={PARTS[k].icon} size={17} />{PARTS[k].name}</h3>
      {k === 'guide' ? <p class="decks">{mine.map((p) => <a key={p.id} href={`#${p.id}`} style={{ '--c': DECKS[p.id.slice(5) as DeckId].color }}>{p.title}<b>{pageOf(p.id)}</b></a>)}</p>
        : <ul>{mine.map((p) => { const open = !p.when || p.when(known) || isBroken(p.id); return <li key={p.id}><a href={`#${p.id}`}><span>{open ? p.title : '? ? ?'}</span><i /><b>{pageOf(p.id)}</b></a></li>; })}</ul>}</section>; })}</nav>;
}
