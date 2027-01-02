/** Levels, blueprints, cards and goals, and everything that happens whether you planned it or not. */
import { ACHIEVEMENTS, BRANCHES, BURN_TIME, CARDS, CARD_CASH, CRITIC_CHANCE, FESTIVALS, HAND, HOSE_TIME, IDEAS, LEVEL_TOWN, MAX_LEVEL, MILESTONES, MONEY_CHANCE, MONEY_RUN, PERSON_WAIT, PLANS, REPAIR, REPAIR_STEP, RUIN_REFUND, STRUCTURES, XP, xpFor } from '../sim';
import { Portrait, notableColour } from '../ui/notables';
import { Seeds } from '../ui/goods';
import { Dish } from '../ui/dishes';
import { H, Note, Pic, Screen, Seal, See, Steps, Table, Tip, cap, list, money, pct, word, type PageDef } from './kit';
import { useSeals } from './seals';

const Levels = () => <>
  <p>Almost everything you do earns XP. Fill the bar on the town sign and you go up a level.</p>
  <Table head={['For', 'XP']} rows={[['Each new resident, past your best so far', XP.resident], ['Finishing a building', XP.building], ['Finishing an upgrade', XP.upgrade], ['Reaching a goal', XP.goal], ['Buying a district', XP.district], [`Every ${money(XP.dollars)} of sales and exports`, 1]].map(([a, b]) => [a, `${b}`])} />
  <p>Level 2 takes {xpFor(2)} XP, and each level after that takes a bit more. Past level {LEVEL_TOWN} they get a lot steeper, so there's no rush.</p>
  <H>Every level brings</H>
  <div class="brings"><div><span class="mini-pack" aria-hidden="true">!</span><p><b>A pack of cards.</b> Keep one of the {word(HAND)} inside. See <See to="packs" />.</p></div><div><span class="mini-plan" aria-hidden="true">T</span><p><b>A blueprint.</b> Something new to build or grow. See <See to="blueprints" />.</p></div></div>
  <H>On the house</H>
  <p>A few basics come with the early levels by themselves:</p>
  <Table rows={PLANS.filter((p) => p.free && p.level).sort((a, b) => a.level! - b.level!).reduce<[number, string[]][]>((out, p) => { const at = out.find((q) => q[0] === p.level), names = p.unlock!.map((d) => STRUCTURES[d].name); if (at) at[1].push(...names); else out.push([p.level!, names]); return out; }, []).map(([l, n]) => [`Level ${l}`, list(n)])} />
  <Note>Sending people away and inviting them back won't earn any XP. We checked.</Note>
</>;

const Blueprints = () => <>
  <p>You start out knowing how to build just a handful of things. Blueprints open up the rest, and <b>you</b> choose which.</p>
  <div class="duo"><Screen of="plans" alt="The blueprints, with a folder for each kind" />
    <div><p>There's a folder for each of the {word(Object.keys(BRANCHES).length)} kinds.</p><p>Anything with a picture is yours to take, if you have a blueprint to spend.</p><p>A <b>question mark</b> is a secret. It tells you what kind of thing it is, and what it takes to find out.</p></div></div>
  <H>How to get more</H>
  <p>One comes with each level. The grander ones also want your town to have reached a certain level. There's one for everything, so nothing you pass up is gone for good.</p>
  <H>Seeds</H>
  <div class="aside seeds-row"><Seeds of={['strawberry']} /><p>A bag of seeds is a new crop for farms you already have. Your fields won't change by themselves. Pick a farm and press <b>Crop</b>.</p></div>
  <Tip><p>Not sure? Look at what people are saying on the noticeboard, then take whatever they're asking for. Or keep the blueprint for later. They don't go off.</p></Tip>
</>;

const Packs = () => { const perks = CARDS.filter((c) => c.kind === 'perk'), cash = CARDS.filter((c) => c.cash); return <>
  <p>Each level, a pack hangs under your town sign. Unwrap it, have a look, and keep one card. It waits as long as you like.</p>
  <H>Perks</H>
  <Table cls="small" rows={perks.map((c) => [c.name, c.text])} />
  <p>Perks last for good, and you can get the same one again. A second copy adds half as much, a third adds a third, and so on.</p>
  <H>Money</H>
  <Table cls="small" rows={cash.map((c) => [c.name, c.cash!.days ? `${money(CARD_CASH * c.cash!.low)} for each level of your town, spread over ${c.cash!.days} nights` : c.cash!.low === c.cash!.high ? `${money(CARD_CASH)} for each level of your town, right now` : `Anything from ${money(CARD_CASH * c.cash!.low)} to ${money(CARD_CASH * c.cash!.high)} for each level`])} />
  <p>About {word(Math.round(MONEY_CHANCE * 5))} packs in five hold nothing but money. You'll never get more than {word(MONEY_RUN)} of those in a row.</p>
  <H>People</H>
  <p>Every so often, one of the cards is a person. That's worth a page of its own. Turn to <See to="notables" />.</p>
</>; };

const Notables = () => {
  const { known, isBroken } = useSeals(), all = CARDS.filter((c) => c.person), open = isBroken('notables'), met = all.filter((c) => open || known.people.has(c.id)).length;
  return <>
    <p>There are {all.length} special people who might come to live in your town. Each one brings a perk that lasts <b>as long as they live there</b>. After {word(PERSON_WAIT)} packs without one, the next is sure to have one.</p>
    <div class="album">{all.map((c) => { const on = open || known.people.has(c.id); return <div key={c.id} style={{ '--k': on ? notableColour(c.id) : '#e4dabf' }}><span><Portrait id={c.id} hidden={!on} /></span><p><b>{on ? c.name : '?'}</b>{on ? c.text : 'Not met yet'}</p></div>; })}</div>
    {met < all.length && <Seal id="notables" small>Or peek at the whole album now.</Seal>}
    <p>They need a bed, like anyone, and want 30% more pay. If you knock down their house and they leave, the perk goes with them.</p>
  </>;
};

const Goals = () => <>
  <p>There are always three goals on the noticeboard. Finish one and you get cash, {XP.goal} XP, and the next goal in line.</p>
  <Table cls="goals" head={['Goal', 'Prize']} rows={MILESTONES.map((m) => [m.text, money(m.cash)])} />
  <p>After those, new ones keep coming, each bigger and better paid.</p>
  <Tip><p>You never have to chase a goal. If one is a pain, leave it. The other two keep moving.</p></Tip>
  <H>Achievements</H>
  <p>Each town also has {ACHIEVEMENTS.length} rosettes to win, and some take a bit of cunning. They're on the noticeboard, and yours to keep.</p>
</>;

const Fire = () => <>
  <p class="lead">It happens. Somebody leaves the oven on, and up it goes.</p>
  <Steps>{[
    <><b>It starts small</b>, and spreads. The place closes and everybody gets out.</>,
    <><b>The fire engine sets off</b>, day or night, and doesn't even stop for the cow.</>,
    <><b>The hoses come out.</b> It takes {HOSE_TIME[0]} to {HOSE_TIME[1]} minutes, depending on how far it's spread. Once they're there, the building is safe.</>,
  ]}</Steps>
  <div class="aside"><Pic def="fire" /><p>You get the <b>Fire Station</b> at level 4. Until then, nothing ever catches fire. Build it, hire at least one person, and put it somewhere central.</p></div>
  <H>Too slow</H>
  <p>If nobody gets there within <b>{BURN_TIME / 60} hours</b>, the place is wrecked. It stays closed, and costs nothing to run, until you pay for repairs. Those cost {pct(REPAIR)} of its price, plus {pct(REPAIR_STEP)} for each upgrade, and take about a day. It comes back at the level it was.</p>
  <ul class="dots"><li>People keep living in a wrecked home. They don't pay rent, and they're not pleased.</li><li>Knocking down a wreck only gets you {pct(RUIN_REFUND)} back. Repairing is nearly always better.</li><li>Rain keeps new fires from starting, and slows down any that are burning.</li></ul>
  <Tip><p>One station has one engine. In a big town, two stations far apart beat two side by side.</p></Tip>
</>;

const Litter = () => <>
  <H>Litter</H>
  <p>Wherever people go, they drop things. The busier a place is, the faster it piles up. You'll see it on the map before you hear about it.</p>
  <ul class="dots"><li>Visitors enjoy themselves less, and say so.</li><li>It makes the whole corner look worse, and pulls down your rating.</li></ul>
  <div class="aside"><Pic def="dump" /><p>The <b>Garbage Dump</b> comes at level 5. Its truck goes round to the messiest place first, all through the early shift. Nobody wants to live next to one, so tuck it away. Until you can build it, litter never gets out of hand.</p></div>
  <H>Critics</H>
  <p>Once a shop or restaurant reaches <b>level {MAX_LEVEL}</b>, food critics start to notice. Each one of those places has about a {pct(CRITIC_CHANCE)} chance a day of bringing one to town. They turn up in the morning with a label over their head, and everybody pretends not to see it.</p>
  <Table rows={[['A rave review', '40% more visitors for a whole day'], ['Litter outside', 'A grumble, and no review'], ['High prices', 'The same']]} />
  <p>They also need to find it open. Keep it staffed and the shelves full.</p>
  <Tip><p>Critics never do any harm. The worst you can get is a shrug.</p></Tip>
</>;

const Parties = () => <>
  <H>Festivals</H>
  <p>Once a season the whole town has a party. It lasts a day, costs nothing, and brings <b>more than twice</b> the usual visitors. Residents are happier, too.</p>
  <div class="fests">{([['Spring', FESTIVALS.spring, '#94bf74'], ['Summer', FESTIVALS.summer, '#e8b93c'], ['Autumn', FESTIVALS.autumn, '#c6763a'], ['Winter', FESTIVALS.winter, '#7fa9c4']] as const).map(([s, n, c]) => <div key={s} style={{ '--c': c }}><small>{s}</small><b>{n}</b></div>)}</div>
  <p>It falls early in the middle month of each season. Fill your shelves the night before.</p>
  <H>On the streets</H>
  <Table rows={[
    ['Tour bus', 'Drops off a whole group at once. Only stops in towns with a rating over 45'],
    ['Busker', 'Sets up on a corner. Anyone who walks by cheers up'],
    ['The Rainbow Cow', 'Wanders from corner to corner until she has had enough. Trucks wait'],
    ['Hot air balloon', 'Does nothing at all, beautifully'],
  ]} />
  <H>At the lake</H>
  <div class="aside"><Pic def="lake" /><p>The <b>Lake</b> you can build from level 3 is free for everybody. People swim when it's warm, fish when it isn't, and skate all winter. Whatever they catch goes off to your shops, so it's a fish farm that nobody works at.</p></div>
</>;

const Ideas = () => <>
  <p>About one resident in ten can't leave things alone. They taste something nice, then something else, and then they get a look in their eye.</p>
  <Steps>{[
    <><b>An idea.</b> Two things they've enjoyed lately click together.</>,
    <><b>Tinkering.</b> They spend a few evenings trying it out in one of your shops. A light bulb glows over the roof.</>,
    <><b>A tasting.</b> {cap(word(IDEAS.tasters))} friends and neighbours try it. If they like it, it goes on the menu. If not, the town laughs about it for weeks.</>,
  ]}</Steps>
  <div class="aside dish"><Dish d={{ form: 'Pie', goods: ['strawberry', 'apple'] }} size={92} /><p>You don't have to do a thing. Just watch who keeps coming back. People who love something become <b>fans</b>, and good ideas spread to other shops. You can give it a better name in the <b>recipe book</b>, which is on the noticeboard.</p></div>
  <H>Town classics</H>
  <p>Something that stays popular for {IDEAS.classicDays} days, with {pct(IDEAS.classicFans)} of residents as fans (and at least five), becomes a town classic. People travel to try it: {pct(IDEAS.classicPull)} more visitors for each, up to {pct(IDEAS.classicMost)}.</p>
  <H>So what tastes good?</H>
  <p>Every town has its own tastes, and no two are the same. That's why there's no list here. Give people a lot of different ingredients and see what they come up with.</p>
  <Note>An invention needs its ingredients. If your shop runs out of one, it's off the menu until a truck comes.</Note>
</>;

export const GROW: PageDef[] = [
  { id: 'xp', part: 'grow', title: 'Levels and XP', body: Levels },
  { id: 'blueprints', part: 'grow', title: 'Blueprints', body: Blueprints },
  { id: 'packs', part: 'grow', title: 'Packs of cards', body: Packs },
  { id: 'notables', part: 'grow', title: 'Notable people', body: Notables },
  { id: 'goals', part: 'grow', title: 'Goals', body: Goals },
  { id: 'fire', part: 'events', title: 'Fire!', body: Fire },
  { id: 'litter', part: 'events', title: 'Litter and critics', body: Litter },
  { id: 'parties', part: 'events', title: 'Festivals and the cow', body: Parties },
  { id: 'ideas', part: 'events', title: 'Bright ideas', body: Ideas },
];
