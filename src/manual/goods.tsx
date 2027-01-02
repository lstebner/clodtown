/** Growing things, making things, moving them about, and what the money does. */
import { BANK, CROPS, DEFAULT_KEEP, FAIR_PRICE, FILLING_UP, GOODS, GROW_AMOUNT, GROW_EVERY, LOAD_TIME, LOAN_DAYS, LUMBER_KEEP, STRUCTURES, STRUCTURE_LIST, TRUCK_CAP, type Good } from '../sim';
import { GoodPic } from '../ui/goods';
import { H, Note, Pic, Screen, Seal, See, Steps, Table, Tip, cap, money, pct, word, type PageDef } from './kit';
import { knowsCrop, useSeals } from './seals';

const Farms = () => <>
  <p>A farm grows one crop at a time, over and over. Each round has four steps.</p>
  <Steps>{[
    <><b>Till.</b> Farmhands turn the soil.</>,
    <><b>Plant.</b> Some crops take much longer to plant than others.</>,
    <><b>Grow.</b> Needs nobody at all, just time and decent weather.</>,
    <><b>Harvest.</b> It goes in the barn, and a truck comes to collect.</>,
  ]}</Steps>
  <H>What makes crops grow</H>
  <Table cls="scores" rows={[
    ['Night', 'Most slow right down'], ['Rain and storms', '40% slower'], ['Six hours after rain', '50% faster'], ['Snow', 'Nothing grows'],
    ['A load of compost', '40% faster'], ['Each harvest of the same crop', '5% faster, up to five times'],
  ]} />
  <p>Harvests get bigger the longer you stick with one crop: 3% more each time, up to ten times. So a field that has always been corn is worth keeping as corn.</p>
  <Note>Changing the crop throws away what's in the field <b>and</b> what's in the barn. Wait until just after a pickup.</Note>
  <H>Barn full?</H>
  <p>A ripe crop waits in the field until there's room for it, so nothing is wasted. But nothing new gets planted either. That means more trucks, please (<See to="trucks" />).</p>
</>;

/** Hours for a field to ripen in steady daylight. */
const ripe = (g: Good) => { const c = CROPS[g]!; return Math.round(((100 / (c.rate * c.rate * GROW_AMOUNT)) * GROW_EVERY) / 60); };
const Crops = () => {
  const { known, isBroken } = useSeals(), all = Object.keys(CROPS) as Good[], open = isBroken('crops'), mine = all.filter((g) => open || knowsCrop(known, g)), rest = all.length - mine.length, trees = mine.filter((g) => STRUCTURES.treefarm.crops!.includes(g));
  const size = mine.length > 19 ? 'tiny' : mine.length > 12 ? 'small' : '';
  const list = (first: string, goods: Good[]) => goods.length > 0 && <Table cls={`crops ${size}`} head={[first, 'Grows in', 'Harvest', 'Sells for', 'Good to know']} rows={goods.map((g) => { const c = CROPS[g]!; return [<span class="good-name"><GoodPic of={g} size={size === 'tiny' ? 18 : 22} />{cap(GOODS[g].name)}</span>, `${ripe(g)} h`, `${c.min} to ${c.max}`, money(GOODS[g].price), c.note]; })} />;
  return <>
    <p>Growing time is in hours of decent daylight. Nights and bad weather make it longer.</p>
    {list('Crop', mine.filter((g) => !trees.includes(g)))}
    {list('Tree crop', trees)}
    {rest > 0 && <Seal id="crops" small>{cap(word(rest))} more {rest === 1 ? 'crop' : 'crops'} to discover.</Seal>}
    {mine.length <= 12 && <Tip><p>Grow a few different things. Shops like a mix, other towns ask for all sorts, and selling a lot of one good drags its price down.</p></Tip>}
  </>;
};

const Factories = () => {
  const { known, isBroken } = useSeals(), all = STRUCTURE_LIST.filter((d) => d.recipe), open = isBroken('factories'), mine = all.filter((d) => open || known.defs.has(d.id)), rest = all.length - mine.length;
  return <>
    <p>Factories turn something cheap into something that isn't. Two go in, two come out.</p>
    <div class="recipes">{mine.map((d) => <div key={d.id}><Pic def={d.id} /><p><b>{d.name}</b><span class="swap"><span><GoodPic of={d.recipe!.in} size={26} />{cap(GOODS[d.recipe!.in].name)}<em>{money(GOODS[d.recipe!.in].price)}</em></span><span><i>→</i><GoodPic of={d.recipe!.out} size={26} />{cap(GOODS[d.recipe!.out].name)}<em>{money(GOODS[d.recipe!.out].price)}</em></span></span></p></div>)}</div>
    {rest > 0 && <Seal id="factories" small>{cap(word(rest))} more {rest === 1 ? 'factory' : 'factories'} to discover.</Seal>}
    <ul class="dots"><li>More people, and happier people, work faster.</li><li>A factory stops when half its storage is full of finished goods. It needs a truck.</li><li>They all make poor neighbours, so give them some space.</li></ul>
    {mine.length < 4 && <><H>Your own lumber</H><p>Timber from a Tree Farm goes to a Lumber Mill, and everything you build needs what comes out. Bought lumber costs much more than it sells for, so a mill pays for itself. By itself the town keeps {LUMBER_KEEP} back and sells the rest.</p></>}
  </>;
};

const Trucks = () => <>
  <div class="aside"><Pic def="warehouse" /><p>Goods don't move by themselves. Trucks live at a <b>{STRUCTURES.warehouse.name}</b>, which has {word(STRUCTURES.warehouse.trucks!)} of them and room for {STRUCTURES.warehouse.storage} items. Upgrades bring one more truck each, and bigger shelves.</p></div>
  <H>A truck's to-do list</H>
  <Steps>{[
    <><b>Building sites and sold-out shops.</b> Always first.</>,
    <><b>Everything else in town.</b> Topping up shops and factories, and collecting from farms.</>,
    <><b>Selling to other towns.</b> Last, unless the warehouse is {pct(FILLING_UP)} full.</>,
  ]}</Steps>
  <p>One truck carries <b>{TRUCK_CAP} items</b>. Farms and factories call for one when they have at least twelve ready. Shops call when their shelves drop to about half.</p>
  <H>Every truck needs a driver</H>
  <p>There's a job for each truck on each shift, so a new Warehouse wants {word(STRUCTURES.warehouse.jobs)} people. If there's somebody spare they ride along, and loading takes {Math.ceil(LOAD_TIME / 2)} minutes instead of {LOAD_TIME}.</p>
  <H>Traffic</H>
  <p>If "jobs wait" shows up on a warehouse, there's more to carry than trucks to carry it. Fill its open jobs first, then upgrade it, or build a second one on the other side of town. Short trips mean more trips.</p>
  <Tip><p>Shops can be filled straight from a nearby farm, without going by way of the warehouse. Put your {STRUCTURES.stand.name} close to a field.</p></Tip>
</>;

const Trade = () => <>
  <p>Whatever the town doesn't need can be sold to other towns. It leaves by truck, and you're paid when it goes out of the gate.</p>
  <Screen cls="slim" of="trade" alt="The Trade board, with orders, lumber and a crate for each good" />
  <H>Selling</H>
  <ul class="dots"><li><b>Auto-sell</b> is on to begin with. It sells what's spare, but waits while the price is under {pct(FAIR_PRICE)} of normal, unless the warehouse is filling up.</li><li><b>Sell</b> sends off as many as you pick, whatever the price. You can stop it until a truck sets out.</li><li><b>How much to keep</b> sets what stays behind for your own shops. It's {DEFAULT_KEEP} of each good, and {LUMBER_KEEP} lumber.</li></ul>
  <H>Prices</H>
  <p>They drift a little every night. Sell a lot of one good at once and its price drops, then climbs back over the next few days. So three crops earn more than three fields of corn.</p>
  <H>Buying lumber</H>
  <p>If you can see a busy week coming, stock up here while it's cheap.</p>
</>;

const Orders = () => <>
  <p>Some mornings, a letter comes in from another town. They want a certain number of something you make, and they'll pay extra for it.</p>
  <Table rows={[
    ['How often', 'About two mornings in five, until you have two open'],
    ['How many', '24 to 60 items'],
    ['How long you have', 'Five days'],
    ['What you get', 'The market price as you go, and a bonus at the end worth 120% of the goods'],
  ]} />
  <p>So a finished order pays more than <b>double</b>. They ask for things you can make, and mostly for things you already have on the shelf.</p>
  <H>Filling one</H>
  <p>Press accept, and trucks take it from there. An order can dip into what you were keeping back, but only as much as it still needs. If you've switched auto-sell off, orders still go out.</p>
  <H>Too late?</H>
  <p>Never mind. They still pay market price for whatever arrived, and there's no fine and no hard feelings. Turning one down costs nothing either.</p>
  <Tip><p>Say yes to everything. There's nothing to lose by trying.</p></Tip>
  <div class="letter"><p>Dear neighbours,</p><p>We have run out of corn again. Please don't ask how.</p><p>Yours in haste,<br /><b>New Turnip</b></p></div>
</>;

const Cash = () => <>
  <p>The town owns everything, so every sale goes into one pot and every bill comes out of it.</p>
  <div class="ledger"><div><b>Money in</b><ul><li>Everything sold in shops</li><li>Tickets for anything fun</li><li>Rent, every midnight</li><li>Goods sold to other towns</li><li>Goals, orders and money cards</li></ul></div>
    <div class="out"><b>Money out</b><ul><li>Wages, at the end of each shift</li><li>Upkeep, every midnight</li><li>Land, buildings and upgrades</li><li>Lumber you didn't make yourself</li><li>Interest, if you owe the bank</li></ul></div></div>
  <H>Setting prices</H>
  <p>Every shop, attraction and home can be <b>low</b>, <b>normal</b> or <b>high</b>: 20% off, or 20% on. High prices put people off and annoy those who pay. Low ones cheer people up. For a place that's always full, high might be fine.</p>
  <H>Is this place any good?</H>
  <p>Its card shows what it made yesterday. That counts the value of goods it sent out, so a farm that feeds your shops gets the credit it deserves.</p>
  <H>Running dry</H>
  <p>You can go below zero on wages and bills, but not on purpose. If the bank can't help, the county sends a relief grant after two days that brings you back up to {money(700)}. Nobody will say a word about it.</p>
  <Tip><p>Upkeep grows with every level, whether anyone visits or not. Ten busy places beat twenty quiet ones.</p></Tip>
</>;

const limit = (credit: number, pop: number) => Math.round((BANK.least + BANK.most * (credit / 100) ** 2 + pop * BANK.each) / 100) * 100, rate = (credit: number) => BANK.dear + (BANK.cheap - BANK.dear) * (credit / 100);
const Bank = () => <>
  <p>The bank lends to towns with a plan. Or at least to towns that pay it back.</p>
  <div class="duo"><Screen of="bank" alt="The bank's board, with a dial for the credit score" />
    <div><p>Everything you borrow is <b>one debt</b>. Interest goes on every midnight, and you pay back what you like, when you like.</p><p>You have {LOAN_DAYS} days, one whole season. Borrowing more moves the date back a bit.</p><p>The bank never takes money by itself. It does drop a hint two days before.</p></div></div>
  <H>Your credit score</H>
  <Table cls="small" head={['Score', 'Interest, each day', 'Most you can owe']} rows={[BANK.credit, 50, 80, 100].map((c) => [c === BANK.credit ? `${c}, where you start` : `${c}`, `${(rate(c) * 100).toFixed(1)}%`, money(limit(c, 40))])} />
  <p>That's for a town of 40. Each resident adds {money(BANK.each)}.</p>
  <ul class="dots"><li><b>Pay it all off early</b> and your score goes up, by as much as {BANK.gain}. Bigger loans and quicker payments count for more, as long as you owed it overnight.</li><li><b>Pay late</b> and it drops {BANK.slip} a day. Your rating suffers, and there are no new loans until you're square.</li></ul>
  <Tip><p>{(rate(20) * 100).toFixed(1)}% sounds tiny. It's <b>every day</b>! Borrow for things that earn, then pay it back fast.</p></Tip>
</>;

export const GOODS_PAGES: PageDef[] = [
  { id: 'farms', part: 'goods', title: 'Farms', body: Farms },
  { id: 'crops', part: 'goods', title: 'What to grow', body: Crops },
  { id: 'factories', part: 'goods', title: 'Factories', body: Factories },
  { id: 'trucks', part: 'goods', title: 'Trucks', body: Trucks },
  { id: 'trade', part: 'goods', title: 'The Trade board', body: Trade },
  { id: 'orders', part: 'goods', title: 'Orders', body: Orders },
  { id: 'cash', part: 'money', title: 'Money in, money out', body: Cash },
  { id: 'bank', part: 'money', title: 'The bank', body: Bank },
];
