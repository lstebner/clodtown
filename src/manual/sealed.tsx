/** What comes later in the game. Each page stays sealed until one of the reader's towns knows about it, or the reader can't wait. */
import { CROPS, GOODS, ISLANDS, LANDFORMS, PARCHED, SHIP, landSize, growsIn, type Good, CAMPAIGNS, CAMPAIGN_TOWN, CLEAN_WATER, COMBOS, COMBO_BONUS, DAYS_PER_MONTH, FAIRS, IDEAS, LEVEL_SIZE, LIFT_DAYS, MAX_LEVEL, PITCH, PLAN, RIDE, STRUCTURES, STRUCTURE_LIST, TRANSIT, clockText, specialtyOf } from '../sim';
import type { ComponentChildren } from 'preact';
import { GoodPic } from '../ui/goods';
import { H, Pic, Seal, Steps, Table, Tip, cap, gameTime, list, money, more, num, word, type PageDef } from './kit';
import { allBroken, breakAll, sealAll, useSeals, type Known } from './seals';

export const S = STRUCTURES, has = (...defs: string[]) => (k: Known) => defs.some((d) => k.defs.has(d));
/** Part of a page, for towns that have found one of `needs`. Breaking the page's own seal opens all of it. */
export function Secret({ page, needs, children }: { page: string; needs: string[]; children: ComponentChildren }) {
  const { known, isBroken } = useSeals();
  return isBroken(page) || needs.some((d) => known.defs.has(d) || known.transit.has(d as 'bus')) ? <>{children}</> : <Seal id={page} small>There's more here, for later.</Seal>;
}
const clock = (times: number[]) => list(times.map(clockText));

const Stop = () => {
  useSeals();
  return <div class="stop">
    <div class="tape" aria-hidden="true">Sealed section</div>
    <p class="lead">Stop right there, founder!</p>
    <p>The next few pages are about things that come later in the game. Working out what they are, and what they're good for, is some of the most fun you'll have.</p>
    <p>So they start out sealed. Each one opens by itself as soon as one of your towns has found out about it. If you'd rather know now, nobody's stopping you. You can break them one at a time, or do it all in one go.</p>
    {allBroken() ? <><p><b>All open. There's no un-knowing it, but you can pretend.</b></p><button type="button" class="big" onClick={sealAll}>Seal them again</button></> : <button type="button" class="big" onClick={breakAll}>Break every seal</button>}
    {!allBroken() && <p class="small">This opens the sealed parts of the rest of the booklet as well.</p>}
  </div>;
};

const Stay = () => { const { known, isBroken } = useSeals(), inns = ['motel', 'hotel'].filter((d) => isBroken('stay') || known.defs.has(d)); return <>
  <Secret page="stay" needs={['motel', 'hotel']}>
    <H>A room for the night</H>
    <p>Once you have somewhere to sleep, half of your visitors hope to stay a night or two. They bring extra money for it, and wake up with a new list of wants.</p>
    <Table cls="wide" head={['', 'Rooms', 'A night', 'Jobs']} rows={inns.map((d) => [S[d].name, num(S[d].rooms!), money(S[d].roomPrice!), num(S[d].jobs)])} />
    <ul class="dots"><li>Somebody has to be at the front desk in the evening to let people in. With half the jobs filled on that shift, every room can be used.</li>{inns.length > 1 && <li>People with money prefer the better hotel. Everyone else prefers the cheaper one.</li>}<li>Anyone who can't get a room goes home a bit let down.</li></ul>
  </Secret>
  <Secret page="stay" needs={['agency']}>
    <H>Advertising</H>
    <p>Each {S.agency.name} runs one campaign, paid for at midnight. Past {CAMPAIGN_TOWN} residents, the price grows with your town. Different campaigns add to each other, but the same one twice is money down the drain.</p>
    <Table cls="small ads" head={['Campaign', 'A day', 'Visitors', 'Level', 'What you get']} rows={CAMPAIGNS.map((c) => [c.name, money(c.cost), `+${more(c.draw)}`, `${c.level}`, c.text])} />
  </Secret>
</>; };

const Arrivals = () => <>
  <Secret page="arrivals" needs={['station']}>
    <H>Trains</H>
    <div class="aside"><Pic def="station" /><p>About {S.station.line!.people} visitors step off each train, at {clock(S.station.line!.times.slice(0, -1))}. They go home by train as well. There's room for {S.station.line!.room} more visitors in town, and your exports can leave from the platform.</p></div>
    <p>Other towns start sending orders by the <b>trainload</b>, too: 96 to 240 items, eight days to fill them, and a bonus of 150%. You can have three orders open at once, instead of two.</p>
  </Secret>
  <Secret page="arrivals" needs={['airport']}>
    <H>Planes</H>
    <div class="aside"><Pic def="airport" /><p>About {S.airport.line!.people} people a flight, at {clock(S.airport.line!.times.slice(0, -1))}, each with <b>{S.airport.line!.wallet} times</b> as much to spend. Nothing flies in a storm. A town can only have one.</p></div>
  </Secret>
  <Secret page="arrivals" needs={['cruise']}>
    <H>Ships</H>
    <div class="aside"><Pic def="cruise" /><p>One ship a day, at {clock(S.cruise.line!.times.slice(0, -1))}, with about {S.cruise.line!.people} people and {S.cruise.line!.wallet} times as much to spend. They sleep on board, so they won't want a hotel. It stays out at sea in a storm. A town can only have one.</p></div>
  </Secret>
  <Secret page="arrivals" needs={['station', 'airport', 'cruise']}><p>More people come this way when your rating is high, and when there's plenty of staff to meet them.</p></Secret>
</>;
const Fairs = () => <>
  <Secret page="fairs" needs={['fairground']}>
    <p>The {S.fairground.name} is an empty field, until the middle month of each season. Then a fair comes for {DAYS_PER_MONTH} days. It needs no staff, and closes for storms.</p>
    <Table cls="small wide" head={['Fair', 'Season', 'Ticket', 'Visitors to town']} rows={(['spring', 'summer', 'autumn', 'winter'] as const).map((q) => [FAIRS[q].name, cap(q), money(FAIRS[q].price), `+${more(FAIRS[q].draw)}`])} />
    <Table cls="small" rows={(['spring', 'summer', 'autumn', 'winter'] as const).map((q) => [FAIRS[q].name, FAIRS[q].text])} />
    <H>Getting ready</H>
    <ul class="dots"><li>Half of everyone who comes that month has the fair at the top of their list.</li><li>A busier town eats more, so fill the shelves before it opens.</li><li>It's the best month of the season to have a hotel.</li></ul>
  </Secret>
</>;

const B = TRANSIT.bus, U = TRANSIT.subway;
const Lines = () => { const { known, isBroken } = useSeals(), both = isBroken('lines') || known.transit.has('subway'), row = (t: string, bus: string, sub: string) => (both ? [t, bus, sub] : [t, bus]); return <>
  <p>One day your town gets too big to walk across. That's what the extra {both ? 'maps are' : 'map is'} for.</p>
  <div class="trio two"><figure><Pic def="bus" /><figcaption>Buses, from level {PLAN.buses.level}</figcaption></figure>{both && <figure><Pic def="subway" /><figcaption>The subway, from level {PLAN.subway.level}</figcaption></figure>}</div>
  <H>Laying a line</H>
  <Steps>{[
    <><b>Switch maps</b> with the buttons by the zoom, and start a new line.</>,
    <><b>Pick street corners.</b> The greener a corner, the more people start or end a trip nearby.</>,
    <><b>That's it.</b> Each stop slots in wherever it adds the least distance, so you can add them in any order.</>,
  ]}</Steps>
  <Table cls="wide" head={row('', 'Buses', 'Subway')} rows={[
    row('A stop', money(B.stop), money(U.stop)), ...(both ? [row('Each block of tunnel', 'None', money(U.tunnel))] : []), row('Blocks between stops', `${B.gap} or more`, `${U.gap} or more`),
    row('People will walk', `${B.reach} blocks`, `${U.reach} blocks`), row('One more on the line', money(B.car), money(U.car)), row('To run each, a day', money(B.run), money(U.run)), row('Room for', `${B.seats} people`, `${U.seats} people`), row('Most lines', num(B.lines), num(U.lines)),
  ]} />
  <p>Buses brake for the cow. {both && 'Trains go in a straight line, twice as fast. '}The first {both ? 'bus or train' : 'bus'} comes free with the line.</p>
  {!both && <Seal id="lines" small>There's more here, for later.</Seal>}
</>; };
const Riders = () => <>
  <p>People only ride when it's worth it. They weigh up the walk to the stop, the wait, the ride and the fare, against walking or cycling the whole way.</p>
  <ul class="dots"><li>Nobody rides for less than {RIDE.least} blocks.</li><li>Waiting feels worse than riding. More buses means shorter waits.</li><li>Rain and snow send people to the bus stop.</li><li>They'll change once, if two lines share a stop.</li><li>After {RIDE.patience} minutes of waiting they give up, in a huff.</li></ul>
  <H>Fares</H>
  <p>One flat fare for each kind, from free to {money(RIDE.most)}. People think <b>{money(B.fare)}</b> is fair. Below that they're pleased. Above it, some walk instead and grumble the whole way. The fare box tells you how many.</p>
  <H>There and back, or round and round?</H>
  <p>Any line with three stops can be joined into a <b>loop</b>. On a ring of stops that makes the wait much shorter. On one long street it's a bad idea, since going back one stop means riding all the way round.</p>
  <H>When they run</H>
  <p>From {clockText(RIDE.from)} until midnight, every day. Running costs are paid at midnight, and demolishing anything gives back 30%.</p>
  <H>Will it make money?</H>
  <p>A little, if it follows your busiest streets. What it really does is bring the far side of town closer. Shops get customers from further away, and nobody has to cycle home in the snow.</p>
  <Tip><p>If a line keeps leaving people behind, its card will say so. Add a bus before you add a stop.</p></Tip>
</>;

const Power = () => { const { known, isBroken } = useSeals(), farms = ([['solar', `Up to ${money(S.solar.power!.rate)} an hour, at noon on a clear day. Clouds cut that in half or worse, and there's nothing at night.`], ['wind', `About ${money(S.wind.power!.rate)} an hour in the rain, day or night. Half that when it's clear, and half as much again in a storm.`]] as const).filter(([d]) => isBroken('power') || known.defs.has(d)); return <>
  <Secret page="power" needs={['solar', 'wind']}>
    <H>Power</H>
    <p>You sell it to the county, by the hour. Nobody has to work there. Your town never runs short, because it doesn't need any itself.</p>
    <div class="pairs">{farms.map(([d, t]) => <div key={d}><Pic def={d} /><b>{S[d].name}</b><p>{t}</p></div>)}</div>
  </Secret>
  <Secret page="power" needs={['water']}>
    <H>Clean water</H>
    <p>One {S.water.name} serves {S.water.water} residents, or {num(S.water.water! * LEVEL_SIZE[MAX_LEVEL - 1])} at level {MAX_LEVEL}. Everyone it reaches is up to <b>{CLEAN_WATER} points</b> happier. If there isn't enough to go round, they all get a bit less. Nobody minds not having it.</p>
  </Secret>
  <Secret page="power" needs={['pool']}>
    <H>A good swim</H>
    <p>The {S.pool.name} is cheap on purpose. Anyone who goes is <b>{S.pool.lift!.value} points</b> happier for {word(LIFT_DAYS)} whole days, and then they want to go again.</p>
  </Secret>
  <Secret page="power" needs={['statue']}>
    <H>Something to look at</H>
    <p>A {S.statue.name} gives +{S.statue.aura} looks to every block around it, and {S.statue.auraUp} more for each upgrade.</p>
  </Secret>
  <Secret page="power" needs={['monument']}>
    <p>The {S.monument.name} costs {money(S.monument.cost)}, takes {gameTime(S.monument.build)} to build, and brings {list(S.monument.landmark!.map((k) => more(k)))} more visitors at levels one, two and three. You can only have one.</p>
  </Secret>
</>; };

/** Who gets a specialty that nearly everything of a kind shares. */
const SHARED: Record<string, string> = { 'Roof garden': 'All homes', 'All-weather growing': 'Farms', 'Night machines': 'Factories', 'Critically acclaimed': 'All food and shops', Destination: 'Most fun places', 'A roof at last': 'Anything outdoors' };
const Top = () => {
  const { known, isBroken } = useSeals(), open = isBroken('top'), groups = new Map<string, { text: string; who: string[]; secret: number }>();
  for (const d of STRUCTURE_LIST) { const q = specialtyOf(d), g = groups.get(q.name) ?? { text: q.text, who: [], secret: 0 }; if (open || known.defs.has(d.id)) g.who.push(d.name); else g.secret++; groups.set(q.name, g); }
  const rows = [...groups].filter(([, g]) => g.who.length), rest = groups.size - rows.length;
  return <>
    <p>At level {MAX_LEVEL}, every building gains something special.</p>
    <Table cls={rows.length > 14 ? 'tiny tops' : 'small'} head={['Building', 'Gains', 'Which means']} rows={rows.map(([n, g]) => [g.who.length > 2 && SHARED[n] ? SHARED[n] : list(g.who), n, g.text])} />
    {rest > 0 && <Seal id="top" small>{cap(word(rest))} more to discover.</Seal>}
  </>;
};

const Combos = () => {
  const { known, isBroken } = useSeals(), open = isBroken('combos'), all = COMBOS.length, found = COMBOS.filter((c) => known.combos.has(c.id)).length;
  return <>
    <p>Put the right two side by side, corners count, and both do better: <b>{more(COMBO_BONUS)} higher prices</b>, and {more(COMBO_BONUS)} faster work on farms and in factories. One partner is enough. A second adds nothing.</p>
    {found > 0 || open ? <Table cls="tiny combos" head={['Combo', 'Put this', 'Next to this']} rows={COMBOS.filter((c) => open || known.combos.has(c.id)).map((c) => [c.name, S[c.a].name, S[c.b].name])} /> : null}
    {!open && <><Seal id="combos" small={found > 4}>{found ? `${found} of ${all} found.` : `There are ${all} to find.`} Want the whole list?</Seal>
      <H>A nudge, then</H><ul class="dots"><li>Think about what you'd do straight after. A meal, and then what?</li><li>A shop loves to be next to whoever makes what it sells.</li><li>Kids with pocket money will spend it in two places.</li></ul></>}
  </>;
};

const Pairs = () => <>
  <p>People with ideas don't only think about food. From day {PITCH.first} on, someone who spends all their time at two kinds of place may start to wonder why they aren't <b>one</b>.</p>
  <div class="trio two"><figure><Pic def="arcade+diner" /><figcaption>{S['arcade+diner'].name}</figcaption></figure><figure><Pic def="stand+park" /><figcaption>{S['stand+park'].name}</figcaption></figure></div>
  <H>Got a minute?</H>
  <p>They'll bring you the plans. Look for them hanging under the town sign. You have {word(PITCH.wait)} days to answer before they go back in the drawer.</p>
  <ul class="dots"><li><b>Say yes</b>, and the card is yours to keep. Build as many as you like.</li><li><b>Say no</b>, and they'll be a little hurt. They'll get over it.</li></ul>
  <H>Two for the price of most of two</H>
  <p>It costs more than either place, and less than both. It sells what both of them sell, suits people who came for either, and can be half of a combo as both halves at once. People love a place no other town has, and the odder the pair, the better.</p>
  <p>A town can have up to {word(PITCH.most)} of these ideas. The ones you said yes to get a deck of their own.</p>
  <H>Menus</H>
  <p>Each shop has room for {word(IDEAS.perShop)} inventions, which sell for {more(IDEAS.price)} more than usual. A new one gets {word(IDEAS.trial)} days to catch on. If nobody orders it, off it goes.</p>
</>;

const ISLE = ISLANDS.tropical, ASH = ISLANDS.volcanic, NORTH = ISLANDS.northern, SANDS = ISLANDS.desert;
const Isles = () => <>
  <p class="lead">So that's what was past the bridge.</p>
  <p>Once your town is doing well, a <b>little boat</b> turns up under the zoom buttons. It opens the sea chart. Every island is on there, with its town drawn in miniature. Pick one and you're there.</p>
  <H>Buying one</H>
  <p>There are {word(SALE.length)} for sale, and even the cheapest, {ISLE.name}, is <b>{money(ISLE.price!)}</b>. That's a lot of sandwiches, so save up, or sweet-talk the bank. For the money you get a pier, {word((ISLE.start.c1 - ISLE.start.c0 + 1) * (ISLE.start.r1 - ISLE.start.r0 + 1))} blocks ready to build on, four more founders and a town to name.</p>
  <H>Room to grow</H>
  <p>Clear it one block at a time, like anywhere else. A small island is all yours from the start, with no districts to buy. With so little room, what you leave out matters as much as what you put in.</p>
  <H>Meanwhile, back home</H>
  <p>Every town carries on while you're away. People work, shops sell and fires start, whichever island you're looking at. If something goes wrong on another one, a message tells you where.</p>
  <Tip><p>Nothing crosses the water by itself. Your new town needs its own {S.fire.name}, its own {S.warehouse.name} and its own place to get dinner.</p></Tip>
</>;
const SALE = [ISLE, ASH, SANDS, NORTH];
const Which = () => <>
  <p>You can have them all in the end. It's only a question of what you fancy first.</p>
  <Table cls="small crops" head={['Island', 'Price', 'Blocks', 'Districts']} rows={SALE.map((q) => [<b>{q.name}</b>, money(q.price!), String(landSize(q)), q.districts.length > 1 ? `One, and ${word(q.districts.length - 1)} more to buy` : 'Just the one'])} />
  <H>{ISLE.name}</H><p>Hot, sunny and good for a holiday. The easy one.</p>
  <H>{ASH.name}</H><p>A volcano with a town round it. You dig for a living here.</p>
  <H>{SANDS.name}</H><p>Hot, dry and broad in the shoulders. Hardly anything grows, and the sun pays you anyway.</p>
  <H>{NORTH.name}</H><p>The biggest by far, with the coldest feet. The town starts in the middle, and there's a district to buy on either side.</p>
  <H>Whichever you choose</H>
  <p>A new town starts from nothing, so keep some money back for building it. And have a look at what it can't grow before you go. Somebody will have to send it.</p>
  <Tip><p>The name on the chart is only a suggestion. You can call your town whatever you like.</p></Tip>
</>;
const North = () => { const all = (Object.keys(CROPS) as Good[]).filter((g) => growsIn(g, 'northern')), only = all.filter((g) => CROPS[g]!.climate === 'northern'); return <>
  <p>It snows in {NORTH.name} from November to April. Then it thinks about stopping.</p>
  <H>A very long winter</H>
  <p>That's half the year. Pools, zoos and anything else outdoors stays shut all that time, unless it's at level {MAX_LEVEL}. The Lake doesn't mind. People skate on it.</p>
  <H>What grows there</H>
  <p>{cap(list(only.map((g) => GOODS[g].name)))} grow in the bogs up here and nowhere else. They sell for {money(GOODS.cranberry.price)} each, and make good juice. {cap(list(all.filter((g) => !only.includes(g)).map((g) => GOODS[g].name)))} manage as well. Ship in the rest.</p>
  <H>Timber!</H>
  <p>Trees are one thing it has plenty of. Turn them into lumber, and your other islands will never run short.</p>
  <Tip><p>The pier is on the south side, pointing home. Everybody arrives there, so it's a good place for a hotel.</p></Tip>
</>; };
const Crabs = () => <>
  <p>The water's too cold for swimming, which suits the crabs.</p>
  <H>Going out for them</H>
  <div class="aside"><Pic def="crabber" /><p>A {S.crabber.name} goes by the sea, and only up north. Each trip brings in <b>{S.crabber.boats!.min} to {S.crabber.boats!.max} crabs</b>, worth {money(GOODS.crab.price)} apiece. Like other boats, they stay in when it storms, until level {MAX_LEVEL}.</p></div>
  <H>Eating them</H>
  <div class="aside"><Pic def="crabshack" /><p>A {S.crabshack.name} serves them at {money(S.crabshack.venue!.price)} a plate. You can build one in any town, if you ship the crabs in.</p></div>
  <H>Cooking with them</H>
  <p>Once people have tasted crab, they start having ideas about it. Expect chowder.</p>
  <Tip><p>One boat keeps a {S.crabshack.name} busy. Send the rest to your other islands, or sell them.</p></Tip>
</>;
const Ski = () => <>
  <p>All that snow has to be good for something.</p>
  <div class="aside"><Pic def="skilodge" /><p>A {S.skilodge.name} costs {money(S.skilodge.cost)} and goes <b>beside a mountain</b>, up north. It has its own slope, a chair lift and a fire to sit by. One to a town.</p></div>
  <H>While it's snowing</H>
  <p>It brings {list(S.skilodge.landmark!.map((k) => more(k)))} more visitors to town at levels one, two and three. That's more than any other place does. A day on the slopes is {money(S.skilodge.venue!.price)}, and residents come back cheerful.</p>
  <H>When it isn't</H>
  <p>It shuts in May and opens again in November. At level {MAX_LEVEL} it gets snow cannons, and never shuts again.</p>
  <H>Don't flatten it</H>
  <p>The mountain, that is. As long as the lodge needs it, it stays.</p>
  <Tip><p>Skiers need somewhere to sleep and something hot to eat. Put both nearby before the snow comes.</p></Tip>
</>;
const Desert = () => { const all = (Object.keys(CROPS) as Good[]).filter((g) => growsIn(g, 'desert')), only = all.filter((g) => CROPS[g]!.climate === 'desert'), rest = all.filter((g) => !only.includes(g)), arid = all.filter((g) => CROPS[g]!.arid); return <>
  <p>{SANDS.name} gets about three clouds a month. People come out to look at them.</p>
  <H>Hot and thirsty</H>
  <p>It's summer all year, so nothing outdoors ever shuts. But it's so dry that most crops grow at only <b>{Math.round(PARCHED * 100)}%</b> of their usual speed, until the town has a {S.water.name}. {cap(list(arid.map((g) => GOODS[g].name)))} don't mind either way.</p>
  <H>What grows there</H>
  <p>{cap(list(only.map((g) => GOODS[g].name)))} grow on {S.treefarm.name}s here and nowhere else. They sell for {money(GOODS.date.price)} each, and go into all sorts of desserts. {cap(list(rest.map((g) => GOODS[g].name)))} manage as well. Ship in the rest, and plenty of lumber.</p>
  <Tip><p>There's always an oasis near where you land. Houses beside it look lovely, so think twice before you drain it.</p></Tip>
</>; };
const Mirrors = () => <>
  <p>A solar farm is a field of panels. This is the same idea, showing off.</p>
  <div class="aside"><Pic def="suntower" /><p>A {S.suntower.name} costs {money(S.suntower.cost)}. Dozens of mirrors point at the top of it, which gets very hot indeed. It only works under desert sun.</p></div>
  <H>What it makes</H>
  <p>Up to <b>{money(S.suntower.power!.rate)} an hour</b> at noon on a clear day, which out here is most of them. It takes one block, and nobody has to work there. Build as many as you have room for.</p>
  <H>After dark</H>
  <p>At level {MAX_LEVEL} it keeps its heat in a tank of melted salt, and goes on making power all night.</p>
  <H>Is it better than a {S.solar.name}?</H>
  <p>Per dollar, no. Per block, by miles. {SANDS.name} has plenty of sun and only so much land.</p>
  <Tip><p>People quite like looking at it, just not for long.</p></Tip>
</>;
const Salt = () => <>
  <p>The sea is full of salt, and the sun does most of the work. All you need is a rake.</p>
  <H>Raking it up</H>
  <div class="aside"><Pic def="saltworks" /><p>{S.saltworks.name} go <b>by the sea</b>, in the desert. One load is {S.saltworks.digs![0].min} to {S.saltworks.digs![0].max} salt, worth {money(GOODS.salt.price)} each.</p></div>
  <H>What to do with it</H>
  <div class="aside"><Pic def="taffy" /><p>A {S.taffy.name} turns it into salt water taffy, at {money(S.taffy.venue!.price)} a bag. You can have one in any town, if you ship the salt in.</p></div>
  <p>Residents who've tried it start having ideas. Salted date caramels have been mentioned.</p>
  <Tip><p>One works keeps a few shops going. Sell what's left.</p></Tip>
</>;
const Dunes = () => <>
  <p>A dune is a hill that hasn't made up its mind.</p>
  <H>Leave it or shovel it</H>
  <p>Blocks beside one get <b>+{LANDFORMS.dune.looks} looks</b>. If it's in the way, shovelling costs {money(LANDFORMS.dune.clear)} a block, which is a lot less than flattening a mountain.</p>
  <H>Or drive over it</H>
  <div class="aside"><Pic def="rally" /><p>A {S.rally.name} costs {money(S.rally.cost)} and goes <b>beside a dune</b>. A spin is {money(S.rally.venue!.price)}, and it brings {list(S.rally.landmark!.map((k) => more(k)))} more visitors to town at levels one, two and three. One to a town.</p></div>
  <p>Once it's built, the dune next to it has to stay.</p>
  <Tip><p>There's sand in everything afterwards. That's how people know they've been.</p></Tip>
</>;
const Share = () => <>
  <p>Your islands are one family, with one purse. They just don't live together.</p>
  <H>What belongs to everyone</H>
  <ul class="dots"><li><b>Money</b>, and anything you owe the bank.</li><li><b>Your level</b>, and the XP each town earns towards it.</li><li><b>Blueprints and perk cards.</b> Learn it once, build it anywhere.</li><li><b>Goals, achievements and combos</b> you've found.</li><li><b>Prices.</b> Flood the market from one island and it's flooded for all of them.</li></ul>
  <H>What each town has to itself</H>
  <ul class="dots"><li><b>People.</b> Nobody commutes by rowing boat.</li><li><b>Trucks, and what's in the warehouse.</b></li><li><b>The rating</b>, and the visitors it brings in.</li><li><b>Orders</b> from other towns.</li><li><b>Weather.</b> It can pour on one and shine on the other.</li><li><b>Ideas.</b> What gets invented on an island stays on its menus.</li></ul>
  <H>One save for the lot</H>
  <p>All your islands are kept together in one slot. Export it and they all come along.</p>
</>;
const Tropics = () => { const all = (Object.keys(CROPS) as Good[]).filter((g) => growsIn(g, 'tropical')), only = all.filter((g) => CROPS[g]!.climate === 'tropical'); return <>
  <p>It's summer on {ISLE.name}. It was summer yesterday, too. There's no winter, so nothing outdoors ever has to shut, and fields grow all year.</p>
  <H>What grows there</H>
  <p><b>{cap(list(only.map((g) => GOODS[g].name)))}</b> grow there and nowhere else. {cap(list(all.filter((g) => !only.includes(g)).map((g) => GOODS[g].name)))} are happy in the heat as well. Everything else wants a bit of frost now and then.</p>
  <Table cls="small crops" head={['Fruit', 'Sells for', 'Goes into']} rows={only.map((g) => [<span class="good-name"><GoodPic of={g} size={24} />{cap(GOODS[g].name)}</span>, money(GOODS[g].price), 'Juice, desserts and fruit stands, on any island'])} />
  <H>Huts on stilts</H>
  <div class="aside"><Pic def="resort" /><p>A {S.resort.name} has {S.resort.rooms} rooms at {money(S.resort.roomPrice!)} a night, right over the water. Word gets round, so it also brings {list(S.resort.landmark!.map((k) => more(k)))} more visitors at levels one, two and three. It needs a block by the sea, and you can only have one.</p></div>
  <Tip><p>Rain in the tropics is short and loud. Your crops love it. The ferry doesn't mind either.</p></Tip>
</>; };
const MINE = S.mine.digs!, dug = (g: Good) => MINE.find((q) => q.good === g)!, goodName = (g: Good) => <span class="good-name"><GoodPic of={g} size={24} />{cap(GOODS[g].name)}</span>;
const Mines = () => <>
  <p>Mountains are good for more than the view.</p>
  <div class="aside"><Pic def="mine" /><p>A {S.mine.name} goes on a block <b>beside a mountain</b>. Corners count. It costs {money(S.mine.cost)}, needs {word(S.mine.jobs)} people, and never runs out.</p></div>
  <H>What comes up</H>
  <p>Stone, mostly. One load is {dug('stone').min} to {dug('stone').max} of it, at {money(GOODS.stone.price)} each. More miners means more loads, and a bigger mine means bigger ones. Weather makes no difference down there.</p>
  <H>What to do with it</H>
  <div class="aside"><Pic def="gnomery" /><p>The {S.gnomery.name} turns stone into <b>garden gnomes</b>, which sell for {money(GOODS.gnome.price)} each. Other towns can't get enough of them. Nobody has asked why.</p></div>
  <H>Save your mountain</H>
  <p>You can't flatten a mountain while a mine depends on it. If you flattened yours already, there's always another one further out.</p>
  <Tip><p>A mine isn't pretty. Put it on the side of the mountain where nobody lives.</p></Tip>
</>;
const Ash = () => { const all = (Object.keys(CROPS) as Good[]).filter((g) => growsIn(g, 'volcanic')); return <>
  <p>{ASH.wild![0].name} has been about to go off for three hundred years. Everybody has stopped worrying.</p>
  <H>Living beside her</H>
  <p>She takes up {word(ASH.wild![0].cells.length)} blocks in the middle and isn't for moving. In return you get a wonderful view, and somewhere to dig on every side.</p>
  <H>What grows in ash</H>
  <p>{cap(list(all.map((g) => GOODS[g].name)))}. That's the lot. There are four seasons, as at home, and a good deal of mist.</p>
  <H>A nice long soak</H>
  <div class="aside"><Pic def="springs" /><p>{S.springs.name} cost {money(S.springs.cost)} and have to be right beside the volcano. They bring {list(S.springs.landmark!.map((k) => more(k)))} more visitors at levels one, two and three, stay open all winter, and cheer up any resident who climbs in. One to a town.</p></div>
  <Tip><p>There's no timber here. Ship in some lumber before you plan anything big.</p></Tip>
</>; };
const Ore = () => <>
  <p>A {S.mine.name} on {ASH.name} can dig for three things. Pick one from the buttons round the mine.</p>
  <Table cls="small crops" head={['Dig for', 'Sells for', 'In one load']} rows={MINE.map((q) => [goodName(q.good), money(GOODS[q.good].price), `${q.min} to ${q.max}`])} />
  <p>Changing your mind clears out the shed, so send the trucks round first.</p>
  <H>Pots and pans</H>
  <div class="aside"><Pic def="smith" /><p>The {S.smith.name} hammers copper into <b>copper pots</b>, worth {money(GOODS.pots.price)} each. You can build one on any island, if you don't mind shipping the copper.</p></div>
  <H>Something for the weekend</H>
  <div class="aside"><Pic def="jeweler" /><p>A {S.jeweler.name} sells gems to people with money, at {money(S.jeweler.venue!.price)} a visit. Your biggest town has the most of those, so that's the one to put it in.</p></div>
  <Tip><p>Gems are small. A shipload of them goes a very long way.</p></Tip>
</>;
const Cargo = () => <>
  <p>Goods stay on the island they were made on, unless you put them on a ship.</p>
  <div class="aside"><Pic def="port" /><p>Build a {S.port.name} at <b>both ends</b>. Each costs {money(S.port.cost)}, needs a block by the sea, and comes with its own ship. At level one it holds {S.port.port} goods.</p></div>
  <H>Asking for something</H>
  <Steps>{[
    <><b>Go to the town that needs it</b>, and open Trade.</>,
    <><b>Open the list</b> of what your other islands have.</>,
    <><b>Say how many to keep in stock.</b> Whenever it drops below that, the other side starts packing.</>,
  ]}</Steps>
  <p>They only send what they can spare. Anything you told them to keep for themselves stays put.</p>
  <H>The crossing</H>
  <p>A ship sails once it's half full, or after {word(SHIP.wait / 60)} hours with whatever there is. It takes <b>{word(SHIP.crossing / 60)} hours</b> each way, and brings back anything waiting for it over there.</p>
  <p>Ships stay in port when it storms. At level {MAX_LEVEL} they stop caring.</p>
  <H>Worth the trip</H>
  <ul class="dots"><li>Juice, desserts and ideas for new ones, with fruit that won't grow at home.</li><li>Lumber for a new island that has no mill yet.</li><li>Orders for things your town can't make.</li></ul>
</>;

export const SEALED: PageDef[] = [
  { id: 'sealed', part: 'sealed', title: 'The sealed section', body: Stop },
  { id: 'stay', part: 'sealed', title: 'Hotels and adverts', body: Stay, when: has('motel', 'hotel', 'agency') },
  { id: 'arrivals', part: 'sealed', title: 'Trains, planes and ships', body: Arrivals, when: has('station', 'airport', 'cruise') },
  { id: 'fairs', part: 'sealed', title: 'Fairs', body: Fairs, when: has('fairground') },
  { id: 'lines', part: 'sealed', title: 'Buses and the subway', body: Lines, when: (k) => k.transit.size > 0 },
  { id: 'riders', part: 'sealed', title: 'Running a line', body: Riders, when: (k) => k.transit.size > 0 },
  { id: 'power', part: 'sealed', title: 'Useful extras', body: Power, when: has('solar', 'wind', 'water', 'pool', 'statue', 'monument') },
  { id: 'top', part: 'sealed', title: 'At the top', body: Top },
  { id: 'combos', part: 'sealed', title: 'Combos', body: Combos },
  { id: 'pairs', part: 'sealed', title: 'Two places in one', body: Pairs, when: (k) => k.mixes },
  { id: 'mines', part: 'sealed', title: 'Mines', body: Mines, when: has('mine') },
  { id: 'isles', part: 'sealed', title: 'Another island', body: Isles, when: has('port') },
  { id: 'which', part: 'sealed', title: 'Which island?', body: Which, when: has('port') },
  { id: 'share', part: 'sealed', title: 'One big family', body: Share, when: has('port') },
  { id: 'tropics', part: 'sealed', title: 'Life in the tropics', body: Tropics, when: has('resort') },
  { id: 'cargo', part: 'sealed', title: 'Cargo ships', body: Cargo, when: has('port') },
  { id: 'ash', part: 'sealed', title: 'Life on a volcano', body: Ash, when: has('springs') },
  { id: 'ore', part: 'sealed', title: 'Copper and gems', body: Ore, when: has('springs') },
  { id: 'desert', part: 'sealed', title: 'Life in the desert', body: Desert, when: has('rally') },
  { id: 'mirrors', part: 'sealed', title: 'Mirrors', body: Mirrors, when: has('rally') },
  { id: 'salt', part: 'sealed', title: 'Salt', body: Salt, when: has('rally') },
  { id: 'dunes', part: 'sealed', title: 'Dunes', body: Dunes, when: has('rally') },
  { id: 'north', part: 'sealed', title: 'Life up north', body: North, when: has('skilodge') },
  { id: 'crabs', part: 'sealed', title: 'Crabs', body: Crabs, when: has('skilodge') },
  { id: 'ski', part: 'sealed', title: 'Ski season', body: Ski, when: has('skilodge') },
];
