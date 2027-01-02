/** Front matter, controls, and the first day in a new town. */
import { DAY, RAINBOW_LUCK, DAYS_PER_MONTH, MIDSUMMER, SPEEDS, START_CASH, STRUCTURES, TICKS_PER_SECOND, clockText, guideSteps, createState, sunOf } from '../sim';
import { GAME } from '../ui/brand';
import { Icon } from '../ui/icons';
import { H, Key, Legend, Note, Pic, Screen, See, Table, Tip, money, num, type PageDef } from './kit';
import { Contents } from './Contents';

const realDay = DAY / (TICKS_PER_SECOND * SPEEDS[0]) / 60, year = DAYS_PER_MONTH * 12;
const long = sunOf(MIDSUMMER * DAY), short = sunOf((MIDSUMMER + year / 2) * DAY);

const Cover = () => <div class="cover"><Screen of="cover" alt="A papercraft town in the sunshine" /><GAME.Logo /><p class="spine" aria-hidden="true">{GAME.name}</p><p class="stamp">Instruction booklet</p></div>;

const Before = () => <>
  <p class="lead">Please read these pages before you break ground. Keep the booklet somewhere safe, like a lunchbox.</p>
  <div class="warn"><b>Mind the time</b><p>A few founders have sat down to check on the strawberries and looked up to find it dark outside. If you notice cold tea, missed buses, or an urge to wave at the cow, take a break. The town stops when you close it, and will be right where you left it.</p></div>
  <H>Saving</H>
  <p>Your town saves itself every ten seconds, in the browser you play in. There's no button to press. But if you clear that browser's data, the town goes with it. To keep a copy, export it from the title screen (<See to="starting" />).</p>
  <H>Take it with you</H>
  <p>Install the game from your browser's menu, or add it to your home screen, and it opens like any other. After the first visit, it plays with no connection, too. Most browsers can also fill the <b>whole screen</b>: press the arrows on the title screen, or look in the Town menu.</p>
  <H>Sealed pages</H>
  <p>Finding out what comes next is half the fun, so this booklet doesn't give it away. Pages about things your towns haven't discovered are <b>sealed</b>. They open by themselves as you play, or right now if you break the seal.</p>
  <H>Looking after your booklet</H>
  <ul class="dots"><li>Turn pages with the arrow keys or side buttons. On a phone, scroll.</li><li>Do not bend, staple, or use as a coaster.</li><li>Keep away from lakes, goats and open flame. If it burns, see <See to="fire" />.</li></ul>
</>;

const Welcome = () => <>
  <p class="lead">Four people just walked out of the woods with their tents. They've picked a spot, and they've picked you to run the place.</p>
  <p>It's a little town made of paper, and it gets along mostly by itself. People find jobs, get hungry, make friends and go swimming without being told. You decide what gets built and where. Then you sit back and watch, like a fishtank with more trucks.</p>
  <H>How a town works</H>
  <div class="loop">
    {([['home', 'Homes', 'bring residents'], ['staff', 'Residents', 'do the work'], ['trade', 'Trucks', 'carry the goods'], ['price', 'Shops and fun', 'bring in money'], ['star', 'A good town', 'draws more people']] as const).map(([i, t, d]) => <div key={t}><i><Icon of={i} size={26} /></i><b>{t}</b><span>{d}</span></div>)}
  </div>
  <p>Round and round it goes. When it slows down, one of those five has run short. Finding out which is most of the job.</p>
  <H>You can't lose</H>
  <p>There's no game over. Nobody storms out because they're unhappy, fire never destroys a building for good, and if you run out of money the county steps in. So try things!</p>
  <Tip title="The one big secret"><p>People need a <b>bed and a job</b>. If either runs out, the town stops growing. The People board always says which one you're short of.</p></Tip>
</>;

const Starting = () => <>
  <Screen cls="slim" of="title" alt="The title screen, with Continue chosen" points={['continue', 'new', 'load']} />
  <Legend rows={[['Continue', 'Carries on with the last town you played.'], ['New town', 'Names a town and breaks ground.'], ['Load a town', 'Shows your three lots. Export a town to a file, import one, or bulldoze one to make room.']]} />
  <H>Founding a town</H>
  <Table rows={[['From scratch', <>Four founders, their tents and {money(START_CASH + STRUCTURES.apartment.cost + STRUCTURES.farm.cost)}. You build everything.</>], ['Head start', <>Apartments and a farm are already up, and you have {money(START_CASH)}.</>]]} />
  <p><b>Seed:</b> type any word or number. The same seed always makes the same town, with the same streets, lakes, weather and newcomers. The Town menu shows yours, so you can swap seeds with a friend. Leave it empty for a surprise.</p>
  <Note>There's room for three towns. A new one never takes the place of an old one unless you bulldoze it yourself.</Note>
</>;

const Cap = ({ children }: { children: string }) => <Key>{children}</Key>;
const Desk = () => <>
  <svg class="mouse" viewBox="0 0 480 236" role="img" aria-label="A mouse. Left button: pick things, and drag to look around. Wheel: zoom. Right button: drag to turn and tilt.">
    <path d="M240 8c2 22-8 24-4 44" fill="none" stroke="#22304f" stroke-width="6" stroke-linecap="round" />
    <path d="M166 122c0-44 30-72 74-72s74 28 74 72v30c0 46-30 74-74 74s-74-28-74-74z" fill="#d9c595" transform="translate(0 6)" /><path d="M166 122c0-44 30-72 74-72s74 28 74 72v30c0 46-30 74-74 74s-74-28-74-74z" fill="#fffdf5" stroke="#22304f" stroke-width="4" />
    <path d="M170 120c2-40 30-66 68-66v66z" fill="#c9544a" /><path d="M310 120c-2-40-30-66-68-66v66z" fill="#5b90b8" /><rect x="229" y="72" width="22" height="40" rx="11" fill="#ffc629" stroke="#22304f" stroke-width="4" />
    <g fill="none" stroke="#22304f" stroke-width="2.5"><path d="M196 88H118" /><path d="M284 88h78" /><path d="M251 92c40 54 60 70 111 70" stroke-dasharray="5 4" /></g>
    <g class="say"><text x="112" y="82" text-anchor="end" class="b">Left button</text><text x="112" y="101" text-anchor="end">Press to pick.</text><text x="112" y="118" text-anchor="end">Drag to look</text><text x="112" y="135" text-anchor="end">around.</text>
      <text x="368" y="82" class="b">Right button</text><text x="368" y="101">Drag to turn</text><text x="368" y="118">and tilt.</text><text x="368" y="159" class="b">Wheel</text><text x="368" y="178">Roll to zoom.</text></g>
  </svg>
  <Table label="Keys" cls="keys" rows={[
    [<Cap>B</Cap>, 'Get out the building cards, or put them away'],
    [<Cap>Space</Cap>, 'Pause, and play again'],
    [<><Cap>1</Cap> <Cap>2</Cap> <Cap>3</Cap></>, 'Normal speed, fast, and very fast'],
    [<Cap>Esc</Cap>, 'Put everything away, or go back one step'],
    [<><Cap>←</Cap> <Cap>↑</Cap> <Cap>↓</Cap> <Cap>→</Cap></>, 'Move the map, once you have clicked on it'],
    [<><Cap>+</Cap> <Cap>-</Cap></>, 'Zoom in and out'],
    [<><Cap>Shift</Cap> and drag</>, 'Turn and tilt, if you have no right button'],
  ]} />
  <Tip><p>Anything on the map can be picked: people, buildings, empty land, the price tags on the forest. If you're curious about something, press it.</p></Tip>
</>;

const Hand = ({ kind }: { kind: 'tap' | 'drag' | 'pinch' | 'twist' }) => <svg viewBox="0 0 90 80" aria-hidden="true">
  <rect x="2" y="2" width="86" height="76" rx="12" fill="#cdeee1" />{{
    tap: <><circle cx="45" cy="40" r="22" fill="none" stroke="#177a62" stroke-width="3" opacity=".45" /><circle cx="45" cy="40" r="11" fill="#c9544a" /></>,
    drag: <><circle cx="24" cy="52" r="11" fill="#c9544a" /><path d="M38 46l26-16M54 26l12 3-4 12" fill="none" stroke="#22304f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></>,
    pinch: <><circle cx="30" cy="54" r="10" fill="#c9544a" /><circle cx="60" cy="26" r="10" fill="#c9544a" /><path d="M22 62l-9 9M68 18l9-9M13 62v9h9M68 9h9v9" fill="none" stroke="#22304f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></>,
    twist: <><circle cx="26" cy="40" r="10" fill="#c9544a" /><circle cx="64" cy="40" r="10" fill="#c9544a" /><path d="M28 20c10-9 24-9 34 0M62 11v10H52M62 60c-10 9-24 9-34 0M28 69V59h10" fill="none" stroke="#22304f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></>,
  }[kind]}</svg>;
const Touch = () => <>
  <div class="gestures">{([['tap', 'Tap', 'Pick anything you can see.'], ['drag', 'Drag', 'Look around the map.'], ['pinch', 'Pinch', 'Zoom in and out.'], ['twist', 'Twist', 'Turn the town.']] as const).map(([k, t, d]) => <div key={k}><Hand kind={k} /><p><b>{t}</b>{d}</p></div>)}</div>
  <p>When you're placing something, the first tap only marks the block. Nothing gets built until you press the button, so a stray thumb never costs you a factory.</p>
  <div class="duo"><Screen of="phone" alt="The game on a phone" points={['sign', 'money', 'zoom', 'speed', 'hammer', 'knobs']} />
    <Legend cls="tight" rows={[['Sign', 'Opens the noticeboard. The menu button is up there too.'], ['Money and time', 'Only for looking at.'], ['Zoom', 'And a way to see the whole town at once.'], ['Speed', 'One button. Each tap goes up a gear.'], ['Hammer', 'Gets out the building cards.'], ['Boards', 'People, trade, blueprints and the bank.']]} /></div>
</>;

const GameScreen = () => <>
  <Screen of="game" alt="The town, with the sign, money, buttons and speeds around the edges" points={['sign', 'say', 'tag', 'money', 'knobs', 'hammer', 'zoom', 'speed']} />
  <Legend cls="two" rows={[
    ['Town sign', 'Residents, rating and level. The bar fills up with XP. Press it for the noticeboard.'],
    ['Speech bubbles', 'Somebody wants something. Press one and it takes you to the fix.'],
    ['Price tags', 'Land you could clear next.'],
    ['Money and time', 'With the sky outside. Debts show up here too.'],
    ['Round buttons', 'People, Trade, Plans, Bank and the Town menu.'],
    ['The hammer', 'Gets out your hand of building cards.'],
    ['Zoom', 'The middle button shows the whole town.'],
    ['Speed', 'Pause, normal, fast and very fast.'],
  ]} />
  <Tip title="Something missing?"><p>A pack of cards hangs under the sign when you have one to open, and a yellow tag floats over any building with a problem.</p></Tip>
</>;
const Noticeboard = () => <>
  <p>Press the town sign for the noticeboard. It covers the map, but the clock keeps running behind it.</p>
  <Screen cls="slim" of="town" alt="The noticeboard, with notes pinned to it" />
  <Table cls="small" rows={[
    ['Goals', 'Three at a time, each with a cash prize.'],
    ['Achievements', 'The latest rosettes, and a button to see them all.'],
    ['Word on the street', 'What people are saying most. Press one to do something about it.'],
    ['Level', 'XP so far, and how the town earns it.'],
    ['Town rating', 'Every part that adds up to it, and what each is worth.'],
    ['Visitors', 'How many come, how, and how many fit.'],
    ['Money', 'In and out for each day, and charts going back years.'],
    ['Town news', 'Everything that happened lately.'],
  ]} />
  <H>The Town menu</H>
  <p>Rename the town, go full screen, switch to the <b>Classic</b> map (drawn with letters, for slower machines), turn on <b>live views</b> down the side, or save and quit. The clock stops while it's open.</p>
  <p>And that blimp isn't just showing off. Its banner has the goal you're closest to finishing.</p>
</>;

const FirstDay = () => {
  const steps = guideSteps(createState(1, '', 'fresh')).filter((q) => q.def);
  return <>
    <p class="lead">A guide takes you through these one at a time, and the buttons turn up as you need them.</p>
    <div class="first">{steps.map((q, i) => <div key={q.id}><i class="mark">{i + 1}</i><Pic def={q.def!} /><p><em>{money(STRUCTURES[q.def!].cost)}</em><b>{STRUCTURES[q.def!].name}</b>{{ apartment: 'Your founders are in tents. Six beds fixes that, and leaves room for two more people.', farm: 'Work for the founders, and something to sell.', warehouse: 'Nothing moves without trucks, and trucks need somewhere to live.', stand: 'Sells the harvest to visitors, who are already on their way.' }[q.id]}</p></div>)}</div>
    <p><b>And say hello!</b> Once the home is up, pick anybody on the map to see what's on their mind.</p>
    <H>And then?</H>
    <p>Crops take a day or two, so don't wait around. More homes bring more workers, a restaurant or arcade gives them somewhere to go, and a park makes the whole corner nicer.</p>
    <Tip title="Short of cash?"><p>If you can't afford a step, the bank may lend you the rest. If it won't, the county chips in at midnight.</p></Tip>
  </>;
};

const Clock = () => <>
  <p>One minute in town is the smallest thing that happens. A whole day takes about <b>{num(realDay)} real minutes</b> at normal speed.</p>
  <Table head={['Speed', 'A day takes']} rows={(['Normal', 'Fast', 'Very fast'] as const).map((n, i) => { const min = DAY / (TICKS_PER_SECOND * SPEEDS[i]) / 60; return [n, min >= 1 ? `${+min.toFixed(1)} minutes` : `${Math.round(min * 60)} seconds`]; })} />
  <p>The quiet hours after 23:00 run faster by themselves. You can switch that off in the Town menu.</p>
  <H>A day in town</H>
  <div class="day" role="img" aria-label="Early shift from 8:00 to 16:00, late shift from 14:00 to 22:00, visitors arrive from 8:00 to 18:30">
    <div class="bars"><span style={{ left: '33.3%', width: '33.4%' }}>Early shift</span><span style={{ left: '58.3%', width: '33.4%' }} class="b">Late shift</span><span style={{ left: '33.3%', width: '43.8%' }} class="c">Visitors arrive</span></div>
    <div class="hours">{[0, 6, 12, 18, 24].map((h) => <i key={h} style={{ left: `${(h / 24) * 100}%` }}>{h}:00</i>)}</div></div>
  <ul class="dots"><li><b>Midnight</b> is when the bills come. Rent, upkeep and interest are all counted then.</li><li><b>9:00</b> is when other towns send their orders.</li><li>Farms, factories and Construction Co work the early shift only.</li></ul>
  <H>The calendar</H>
  <p>Months have their usual names but last just <b>{DAYS_PER_MONTH} days</b>, so a year is {year} days. Towns are founded in March. The longest day runs from {clockText(long.rise)} to {clockText(long.set)}, and the shortest from {clockText(short.rise)} to {clockText(short.set)}.</p>
  <Note>Nothing happens while the game is closed. No fires, no rent, no crops.</Note>
</>;

const Sky = () => <>
  <p>The little round window next to your money shows the sky. It matters more than you'd think.</p>
  <Table cls="wide small" head={['Weather', 'Crops', 'Visitors by road', 'Good to know']} rows={[
    ['Clear', 'Normal', '10% more', 'Can last most of a day'],
    ['Cloudy', 'Normal', 'Normal', 'Nothing much'],
    ['Fog', 'Normal', '10% fewer', 'Spring and autumn only. Mostly there to look at'],
    ['Rain', 'Slower', '30% fewer', 'No fires start, and any that are burning spread at half speed'],
    ['Storm', 'Slower', '65% fewer', 'Parks shut. People hurry'],
    ['Snow', 'Stopped', '20% fewer', 'Everyone walks slower'],
  ]} />
  <p>For six hours after rain, outdoor crops shoot up <b>50% faster</b>, so it isn't all bad. And if the sun comes straight out, look up! There'll be a <b>rainbow</b>. One in {Math.round(1 / RAINBOW_LUCK.double)} is a double. They don't do anything. They don't have to.</p>
  <H>The seasons</H>
  <div class="seasons">{([['Spring', '#94bf74', 'Showers, fog, and a few more visitors than usual. New towns start here.'], ['Summer', '#e8b93c', 'Mostly sunshine, with the odd storm. The busiest time of year.'], ['Autumn', '#c6763a', 'Grey, foggy and wet, with a storm or two. Good for the fields, in its way.'], ['Winter', '#7fa9c4', 'Snow, short days and fewer visitors. Most fields stand still, and lakes freeze over.']] as const).map(([n, c, t]) => <div key={n} style={{ '--c': c }}><b>{n}</b><p>{t}</p></div>)}</div>
  <Tip><p>Save something up for winter. Farms slow right down, but shops, wages and hungry people don't.</p></Tip>
</>;

export const START: PageDef[] = [
  { id: 'cover', part: 'start', title: 'Cover', body: Cover, bare: true },
  { id: 'before', part: 'start', title: 'Before you play', body: Before },
  { id: 'contents', part: 'start', title: 'Contents', body: Contents, color: '#22304f' },
  { id: 'welcome', part: 'start', title: 'Welcome!', body: Welcome },
  { id: 'starting', part: 'start', title: 'Starting up', body: Starting },
  { id: 'controls', part: 'start', title: 'Controls', body: Desk },
  { id: 'touch', part: 'start', title: 'Touch controls', body: Touch },
  { id: 'screen', part: 'start', title: 'The game screen', body: GameScreen },
  { id: 'noticeboard', part: 'start', title: 'The noticeboard', body: Noticeboard },
  { id: 'first', part: 'start', title: 'Your first day', body: FirstDay },
  { id: 'clock', part: 'start', title: 'The clock', body: Clock },
  { id: 'weather', part: 'start', title: 'Weather and seasons', body: Sky },
];
