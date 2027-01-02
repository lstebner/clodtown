/** The building guide: every place there is, a deck at a time. What the reader's towns haven't found yet stays a question mark. */
import { LEVEL_SIZE, MAX_LEVEL, STRUCTURE_LIST, type StructureDef } from '../sim';
import { DECKS, deckOf, type DeckId } from '../ui/decks';
import { Pic, Seal, cap, gameTime, money, num, word, type PageDef } from './kit';
import { useSeals } from './seals';

/** What sets a place apart from the others in its deck. */
function facts(d: StructureDef): string[] {
  const v = d.venue, both = d.shifts.length > 1;
  return [
    d.beds && `${d.beds} beds`, d.rent && `${money(d.rent)} rent each`, d.rooms && `${d.rooms} rooms at ${money(d.roomPrice!)}`,
    v && (v.free ? 'Free' : d.fair ? 'Prices change with the fair' : `${money(v.price)} a visit`), v && `${v.seats} ${v.uses ? 'customers' : 'guests'} at once`,
    d.trucks && d.storage && `${d.trucks} trucks`, d.storage && !v && `Holds ${num(d.storage)}`, d.power && `Up to ${money(d.power.rate)} an hour`, d.water && `Serves ${d.water} people`, d.landmark && `+${Math.round((d.landmark[0] - 1) * 100)}% visitors`,
    d.jobs > 0 && `${d.jobs} jobs${both ? '' : ', early shift'}`, d.outdoor && 'Shut in winter', d.snowy && 'Only open in winter', d.coast && 'By the sea', d.beside && `Beside a ${d.beside}`, d.only && 'One to a town',
  ].filter((q): q is string => !!q);
}
const sum = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const Place = ({ d, size }: { d: StructureDef; size: string }) => <article class={`place ${size}`}><Pic def={d.id} /><div><h4>{d.name}<em>{money(d.cost)}</em></h4><p>{d.blurb}</p><p class="facts">{facts(d).join(' · ')}</p><p class="facts"><span>Looks {sum(d.aura)}</span><span>Upkeep {money(d.upkeep)}</span><span>Takes {gameTime(d.build)}</span></p></div></article>;

const SPLIT = 5, MOST = 7;
const inDeck = (deck: DeckId) => STRUCTURE_LIST.filter((d) => deckOf(d.id) === deck).sort((a, b) => a.cost - b.cost);
function Deck({ deck, from = 0, to }: { deck: DeckId; from?: number; to?: number }) {
  const { known, isBroken } = useSeals(), all = inDeck(deck).slice(from, to), open = isBroken(`deck-${deck}`), mine = all.filter((d) => open || known.defs.has(d.id)), rest = all.length - mine.length;
  return <>{!from && <p class="intro">{INTRO[deck]}</p>}{mine.map((d) => <Place key={d.id} d={d} size={all.length < 5 ? 'roomy' : all.length > 6 ? 'snug' : ''} />)}{rest > 0 && <Seal id={`deck-${deck}`} small={mine.length > 2}>{cap(word(rest))} {mine.length ? 'more ' : ''}{rest === 1 ? 'building' : 'buildings'} to discover.</Seal>}</>;
}
const INTRO: Partial<Record<DeckId, string>> = {
  homes: `Beds bring people, and people do everything else. Prices here are for level 1. At level ${MAX_LEVEL}, every building is ${LEVEL_SIZE[MAX_LEVEL - 1]}x the size.`,
  farms: 'Something to eat, sell or send to a factory. They need space and a truck nearby.',
  works: 'Noisy, smelly and worth it. Farms grow it, factories turn it into something better.',
  shops: 'Everybody has to eat. Shops sell what your farms and factories make, and close when the shelves are bare.',
  fun: 'Bored people are unhappy people, and visitors come for a good time.',
  outdoors: 'Fresh air for everyone. Most of these make the blocks around them nicer, too.',
  services: 'Nobody visits a warehouse on holiday, but nothing works without one.',
  tourism: 'Ways to bring people in from further away, and give them a reason to stay.',
};
/** A deck takes two pages if it is too big for one. */
const pages = (deck: DeckId): PageDef[] => {
  const n = inDeck(deck).length, half = n > 6 ? Math.max(Math.min(SPLIT, Math.ceil(n / 2)), n - MOST) : n, page = { part: 'guide' as const, title: DECKS[deck].label, color: DECKS[deck].color };
  return [{ ...page, id: `deck-${deck}`, body: () => <Deck deck={deck} to={half} /> }, ...(half < n ? [{ ...page, id: `deck-${deck}-2`, more: true, body: () => <Deck deck={deck} from={half} /> }] : [])];
};
export const PLACES: PageDef[] = (['homes', 'farms', 'works', 'shops', 'fun', 'outdoors', 'services', 'tourism'] as const).flatMap(pages);
