/** Putting things up, making them bigger, and the land they stand on. */
import { BIKE_FROM, CREWS, CREWS_PER_COMPANY, DEVELOP, DISTRICTS, DISTRICT_PRICES, LANDFORMS, LEVEL_AURA, LEVEL_PRICE, LEVEL_PULL, LEVEL_RENT, LEVEL_SIZE, LUMBER_PRICE, LUMBER_SHARE, MAX_LEVEL, PAINTS, QUICK_BUILDS, REFUND, REFUND_STEP, ROWS, STRUCTURES, UPGRADE_COST, UPGRADE_TIME } from '../sim';
import { PAINT } from '../ui/theme';
import { Icon, type IconName } from '../ui/icons';
import { H, Note, Pic, Screen, See, Steps, Table, Tip, list, money, pct, word, type PageDef } from './kit';
import { S, Secret } from './sealed';

const house = STRUCTURES.apartment, wood = Math.round((house.cost * LUMBER_SHARE) / LUMBER_PRICE);

const Placing = () => <>
  <p>Press the hammer and a hand of cards comes up, sorted into decks. Each card is one building.</p>
  <Screen cls="slim" of="hand" alt="A hand of building cards above the decks they came from" />
  <Steps>{[
    <><b>Pick a card.</b> It shows the price, how long it takes and where the lumber comes from.</>,
    <><b>Pick a block.</b> Buildings fold flat so you can see every gap. Each empty block shows its <b>looks</b>, which is how nice it is there (<See to="neighbours" />).</>,
    <><b>Done!</b> A truck brings the lumber and the crew gets going.</>,
  ]}</Steps>
  <H>What you pay</H>
  <p>About {pct(LUMBER_SHARE)} of every price is paid in <b>lumber</b>. {house.name}, at {money(house.cost)}, come to {money(house.cost * (1 - LUMBER_SHARE))} in cash and {wood} lumber. If you have the lumber in your warehouse, that part is free. If you don't, it's bought for you.</p>
  <H>Changed your mind?</H>
  <p>Pick the building and press <b>Demolish</b>. You get {pct(REFUND)} of its price back, and {pct(REFUND_STEP)} more for each upgrade. Cancel a site before it's finished and nearly all the cash comes back. Whatever's stored inside moves to your nearest warehouse, if there's room.</p>
</>;

const Crews = () => <>
  <p>Every site and every upgrade goes through three stages. Its tag says which one it's stuck on.</p>
  <div class="stages">{([['1', 'Needs lumber', 'Your own goes first. Anything missing comes in by truck from the town gate.'], ['2', 'Needs a crew', `The town can only work on ${word(CREWS)} sites at once. The rest wait in line.`], ['3', 'Being built', 'Up go the walls. Then the doors open.']] as const).map(([n, t, d]) => <div key={n}><i>{n}</i><b>{t}</b><p>{d}</p></div>)}</div>
  <H>Short of lumber?</H>
  <p>You choose, on the card, what the whole town should do:</p>
  <ul class="dots"><li><b>Import it.</b> Quick, but it costs about {money(LUMBER_PRICE)} each, which is well over what it sells for.</li><li><b>Wait for your own.</b> Cheap, if you have a Tree Farm and a Lumber Mill. A site that's waiting can always import the rest later.</li></ul>
  <H>Jumping the line</H>
  <p>Pick a waiting site and you can move it to the front. Sites that have started aren't dropped for it.</p>
  <H>Construction Co</H>
  <div class="aside"><Pic def="builders" /><p>It comes to every town at level 4, and it's worth having. With anyone on staff, you can work on <b>{word(CREWS_PER_COMPANY + 1)} more sites</b> at once, and one more again for each upgrade. Every builder on shift adds <b>35%</b> to the speed of every site in town, up to twelve of them.</p></div>
  <Tip><p>The first {word(QUICK_BUILDS)} buildings in a new town go up in no time. Make them count.</p></Tip>
</>;

const ACTS: [IconName, string, string][] = [
  ['look', 'Inside', "What's going on, who's there, and what it made yesterday."],
  ['staff', 'Staff', 'One wooden figure for each job. Press one to open or close it.'],
  ['crop', 'Crop', 'What a farm grows. Switching clears the field and the barn.'],
  ['price', 'Price or Rent', 'Low is 20% off, high is 20% on.'],
  ['grow', 'Upgrade', 'What the next level adds, and what it costs.'],
  ['paint', 'Paint', 'New walls and roof. Free, as often as you like.'],
  ['name', 'Name', 'Call it whatever you want.'],
  ['remove', 'Demolish', 'Knocks it down. Asks first.'],
];
const TheRing = () => <>
  <p>Pick a building and a ring opens up around it. It only has what you can do right now, so a house won't ask about crops.</p>
  <Screen of="ring" alt="A farm with a ring of buttons around it and a card beside it" />
  <div class="acts">{ACTS.map(([i, t, d]) => <div key={t}><i><Icon of={i} size={18} /></i><p><b>{t}.</b> {d}</p></div>)}</div>
  <H>A lick of paint</H>
  <div class="paints" aria-hidden="true">{PAINTS.map((c) => <i key={c} style={{ background: PAINT[c] }} />)}</div>
  <p>Paint only changes how a place looks. One button paints every other building of the same kind to match.</p>
  <Tip><p>If something is wrong, the ring opens on <b>Inside</b>, which tells you what the trouble is and what would fix it.</p></Tip>
</>;

const Levels = () => <>
  <p>Most buildings have {word(MAX_LEVEL)} levels. Upgrading saves land, and does things a second building can't.</p>
  <div class="trio low">{[1, 2, 3].map((n) => <figure key={n}><Pic def="apartment" level={n} /><figcaption>Level {n}</figcaption></figure>)}</div>
  <Table head={['Level', 'Size', 'Price', 'Time']} rows={LEVEL_SIZE.map((k, i) => [`Level ${i + 1}`, `${k}x`, i ? `${pct(UPGRADE_COST[i - 1])} of a new one` : 'The listed price', i ? `${pct(UPGRADE_TIME[i - 1])} of a new one` : 'The listed time'])} />
  <p><b>Size</b> means beds, seats, storage, harvests or how fast a factory works. Only the biggest blocks of flats go past level {MAX_LEVEL}, and those last levels just add beds.</p>
  <H>What else a level brings</H>
  <ul class="dots"><li><b>Shops and fun</b> charge {pct(LEVEL_PRICE)} more, and people come from about {LEVEL_PULL} blocks further away.</li><li><b>Homes</b> pay {pct(LEVEL_RENT)} more rent, and add {LEVEL_AURA} to the looks of every block around them.</li><li><b>Workplaces</b> get one more job, and warehouses get more trucks.</li><li><b>Level {MAX_LEVEL}</b> adds something special. The Upgrade card says what.</li></ul>
  <Note>Businesses close while the crew is in. Homes stay lived in. Think twice before you upgrade your only warehouse!</Note>
</>;

const aura = (id: string) => { const n = STRUCTURES[id].aura; return n > 0 ? `+${n}` : `${n}`; };
/** Somewhere to live, in the middle, and what stands around it. */
const NEAR = ['park', 'farm', 'stand', 'house', 'you', 'mill', '', 'warehouse', 'treefarm'];
const Neighbours = () => <>
  <p>Every building affects the eight blocks around it, corners included. Add it all up and you get a block's <b>looks</b>, from -15 to +15.</p>
  <div class="near"><div class="grid" aria-hidden="true">{NEAR.map((d, i) => <span key={i} class={d === 'you' ? 'you' : ''}>{d && d !== 'you' && <><Pic def={d} /><b class={STRUCTURES[d].aura < 0 ? 'bad' : ''}>{aura(d)}</b></>}{d === 'you' && <b>{(() => { const n = NEAR.reduce((k, q) => k + (STRUCTURES[q]?.aura ?? 0), 0); return n > 0 ? `+${n}` : `${n}`; })()}</b>}</span>)}</div>
    <div><p><b>Nice to have nearby:</b> parks, lakes, trees, and homes that have been upgraded.</p><p><b>Not so nice:</b> factories, warehouses, and above all the Garbage Dump.</p><p>A building piled with litter takes 2 from each neighbour and 3 from itself.</p></div></div>
  <H>Why it matters</H>
  <ul class="dots"><li>Residents are happier where it's nice, and glummer next to the dump.</li><li>People pick prettier places to live, eat and play.</li><li>The average across town counts towards your rating.</li></ul>
  <H>Good company</H>
  <p>Some pairs of buildings do extra well side by side, and both of them gain. We won't say which. The noticeboard keeps a list of the <b>combos</b> you've found, and a nudge in the right direction is on <See to="combos" />.</p>
  <Tip><p>Put the noisy stuff in one corner, near the town gate. Trucks leave that way anyway.</p></Tip>
</>;

const Land = () => <>
  <p>Beyond your last street it's all forest and rubble. Clear a block and it's yours to build on, with a road on all four sides.</p>
  <Screen cls="slim" of="land" alt="A card on a block of forest, with the price of clearing it" />
  <ul class="dots"><li>A block has to <b>touch one you've already cleared</b>, so your roads always join up.</li><li>The first costs {money(DEVELOP.first)}. Each one after that costs {money(DEVELOP.step)} more, wherever it is.</li><li>It happens right away. No crew needed.</li></ul>
  <H>Beyond Old Town</H>
  <div class="split"><div class="districts" role="img" aria-label={`Six districts: ${DISTRICTS.map((d) => d.name).join(', ')}. The town gate is on the west side of Old Town.`}>{DISTRICTS.map((d) => <span key={d.id} class={d.id === 'home' ? 'home' : ''} style={{ gridColumn: d.dc + 1, gridRow: d.dr + 2 }}>{d.name}</span>)}<i>Gate</i></div>
    <div><p>The map has six districts. Old Town is yours from the start. For the rest, you buy the <b>rights</b>, then clear the blocks one by one.</p></div></div>
  <p>The first district costs {money(DISTRICT_PRICES[0])}, whichever you pick. After that they're {list(DISTRICT_PRICES.slice(1).map(money))}.</p>
  <Note>You need the rights to a district next door, and a road that reaches its edge, before you can buy one.</Note>
</>;

const Wild = () => <>
  <p>Every district has a lake or two and a mountain or two, each with a name of its own. You can't build on them, and roads go around.</p>
  <Screen cls="slim" of="wild" alt="A mountain beside the town" />
  <H>Build around them</H>
  <p>A block next to a lake gets <b>+{LANDFORMS.lake.looks} looks</b>, and one next to a mountain gets <b>+{LANDFORMS.mountain.looks}</b>. It doesn't matter how much of it is next door. It's the cheapest good address in town.</p>
  <H>Or get rid of them</H>
  <Table head={['To clear one block', 'Price']} rows={[['Drain a lake', money(LANDFORMS.lake.clear)], ['Flatten a mountain', money(LANDFORMS.mountain.clear)]]} />
  <p>You need the rights to the land, but no road. What's left is ordinary forest, which you still have to clear in the usual way. There's no putting it back!</p>
  <H>Roads and streets</H>
  <p>Every road has a name, and the one through the town gate is always Main Street. Doors face the street below.</p>
  <p>People walk, and hop on a bike for anything further than {BIKE_FROM} blocks. Trucks brake for the <b>Rainbow Cow</b>. Nobody knows who made that rule, but everyone keeps it. Except fire engines.</p>
</>;

const Coast = () => <>
  <p>Your town is on an island. There's one road in, over the bridge, and it comes out on Main Street.</p>
  <Screen cls="slim" of="coast" alt="The bridge, the beach and a road along the shore" />
  <H>Sea views</H>
  <p>Most buildings don't mind where you put them. A few need a block right at the edge of the map, with nothing but beach in front of it. When you're holding one of those cards, only the blocks that will do light up.</p>
  <Secret page="coast" needs={['dock']}>
    <H>Gone fishing</H>
    <div class="aside"><Pic def="dock" /><p>Boats from a {S.dock.name} bring in <b>{S.dock.boats!.min} to {S.dock.boats!.max} fish</b> a trip, in any season. More hands on deck means more trips, and each level adds a boat. They stay in during storms, and wait if there's nowhere to put the catch.</p></div>
    <p>Shops and restaurants sell fish as it is. A {S.cannery.name} puts it in tins, which other towns pay a lot more for.</p>
  </Secret>
  <Tip><p>Old Town only has {word(ROWS)} blocks by the sea. Think twice before you put a warehouse there!</p></Tip>
</>;

export const BUILD: PageDef[] = [
  { id: 'placing', part: 'build', title: 'Putting up a building', body: Placing },
  { id: 'crews', part: 'build', title: 'Lumber and crews', body: Crews },
  { id: 'ring', part: 'build', title: 'The ring', body: TheRing },
  { id: 'levels', part: 'build', title: 'Moving up a level', body: Levels },
  { id: 'neighbours', part: 'build', title: 'Good neighbours', body: Neighbours },
  { id: 'land', part: 'build', title: 'Land', body: Land },
  { id: 'wild', part: 'build', title: 'Lakes and mountains', body: Wild },
  { id: 'coast', part: 'build', title: 'By the sea', body: Coast },
];
