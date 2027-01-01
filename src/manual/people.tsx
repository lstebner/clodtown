/** Residents and visitors: what they want, what they do all day, and what they think of it. */
import { CAMP_PRICE, MAX_VISITORS, SHIFTS, STAR_PAY, STRUCTURES, VISITORS_PER_DISTRICT, WAGES, clockText, type Category } from '../sim';
import { CATEGORY } from '../ui/theme';
import { Mug } from '../ui/icons';
import { H, Pic, Screen, See, Table, Tip, money, more, pct, word, type PageDef } from './kit';

const Locals = () => <>
  <p>Everyone in town has a name, a wallet, and opinions. Pick somebody to see what they're up to.</p>
  <div class="duo"><Screen of="person" alt="A resident's card, open at their mood" />
    <div><p><b>Now:</b> where they are, and where they're off to.</p><p><b>Mood:</b> how happy they are and every reason why.</p><p><b>Life:</b> their home, job, friends and dream job.</p><p><b>Diary:</b> what's crossed their mind lately.</p><p class="faces"><Mug happy={90} color="#177a62" /><Mug happy={58} color="#d98a1e" /><Mug happy={20} color="#b8321f" /></p><p>A <b>round</b> face lives here. A <b>square</b> one is visiting.</p></div></div>
  <H>What they do all day</H>
  <p>Work comes first, then sleep, food and fun. With nothing to do, they stroll about or go home. They pick places they <b>like</b>, and the close, cheap, pretty ones win.</p>
  <ul class="dots"><li>If nowhere's open to eat, they have toast at home. Nobody starves, but they will mention it.</li><li>Two residents in the same place at the same time may become <b>friends</b>.</li><li>Nobody leaves because they're unhappy. They only go if you evict them, or knock down their home with no bed or tent to spare.</li></ul>
  <Tip><p>Likes, dislikes and dream jobs never change.</p></Tip>
</>;

const Mood = () => <>
  <p>Happiness runs from 0 to 100, and drifts towards the total of everything below. Each person's own list is on their card.</p>
  <Table cls="scores small" head={['What', 'Worth']} rows={[
    ['Living in your town', '58'],
    ['Well fed, or hungry', '+4, or down to -16'],
    ['Having fun, or bored', '+6, or down to -16'],
    ['Loves the job', '+10'], ['Dislikes the job', '-9'], ['Out of work', '-12'],
    ['The neighbourhood', 'Looks, near enough'], ['Living in a tent', '-12'],
    ['Home is at its top level', '+7'], ['Home is wrecked by fire', '-8'],
    ['Friends', '+3 each, up to three'],
    ['Perk cards and notable people', 'What the card says'],
    ['A festival is on', '+8'],
  ]} />
  <H>Happy people are worth it</H>
  <ul class="dots"><li>They <b>work faster</b>. Someone at 100 gets a third more done than someone at 40.</li><li>They make up a big part of your town's rating, which brings more visitors.</li></ul>
  <p>A good visit gives a boost on the spot, and more of one if they like that sort of thing, it's been upgraded, or it's cheap. High prices and litter spoil it.</p>
  <Tip title="Cheering up a grump"><p>Open the People board. The least happy are at the top. Most of the time it's a job they hate, or no job at all.</p></Tip>
</>;

const Work = () => <>
  <p>Residents find jobs by themselves. Every hour, anyone out of work applies for whatever suits them best, close to home.</p>
  <H>Shifts</H>
  <Table head={['Shift', 'Hours', 'In bed by']} rows={[['Early', `${clockText(SHIFTS.early.start)} to ${clockText(SHIFTS.early.end)}`, clockText(SHIFTS.early.sleep)], ['Late', `${clockText(SHIFTS.late.start)} to ${clockText(SHIFTS.late.end)}`, 'Midnight']]} />
  <p>Shops need somebody in to open. So to cover the whole day, you need people on both. Half the staff at once is plenty to serve every seat. With fewer than that, some stay empty.</p>
  <H>Pay</H>
  <Table head={['Kind of work', 'For a shift']} cls="small" rows={(Object.keys(WAGES) as Category[]).filter((c) => WAGES[c]).map((c) => [CATEGORY[c].label, money(WAGES[c])])} />
  <p>Some places pay their own rate, and notable people ask for {more(STAR_PAY)} extra. Wages are paid when people clock off. Most of it comes straight back through your shops.</p>
  <H>Getting more out of people</H>
  <ul class="dots"><li>Someone who loves the job works <b>25% faster</b>. Someone who hates it is 15% slower.</li><li>To give someone a job, open their card and look under <b>Life</b>. It marks the ones they'd love. Nobody will move them but you. Anyone else may be sent to a place that has nobody at all.</li><li>To stop a place hiring, close jobs with the figures under <b>Staff</b>.</li></ul>
</>;

const Moving = () => <>
  <p>The town grows when people decide to stay. There are four ways that happens.</p>
  <Table cls="tall" rows={[
    ['Looking for work', 'They turn up during the day if you have an open job and a free bed. The better your rating, the more often they come.'],
    ['Had a lovely visit', 'A happy visitor may move in on the spot, if there is a bed.'],
    ['You asked', <>Pick a visitor in a good mood, look under <b>Life</b> and press <b>Invite to live here</b>. You need a free bed.</>],
    ['From a card', <>Notable people move in as soon as there's a bed (<See to="notables" />).</>],
  ]} />
  <H>Homes or jobs?</H>
  <p>The People board counts your free beds, open jobs and people out of work, and says in plain words what to build next. Look there first whenever things slow down.</p>
  <H>The tent camp</H>
  <div class="aside"><Pic def="camp" /><p>If people have work but no home, or lose the home they had, a small camp pops up on a quiet block. There's only ever one, with {word(STRUCTURES.camp.beds!)} beds. It packs up by itself when everyone has somewhere better.</p></div>
  <p>Or turn it into a proper home right where it stands. It costs {pct(CAMP_PRICE)} of the usual price, because the campers pitch in, and nobody has to move.</p>
  <Tip><p>A newcomer with no free bed will still sometimes take a tent for the sake of a job. Don't leave them there all winter.</p></Tip>
</>;

const Visitors = () => <>
  <p>Visitors come for the day with a little list of wants, spend what they've got, and go home. They're most of your income early on.</p>
  <H>How many come?</H>
  <p>It starts with your <b>rating</b> and how many <b>places there are to go</b>. Then the season, the weather, perk cards and special events push it up or down. The noticeboard shows how many to expect each day.</p>
  <p>They arrive between 8:00 and 18:30. There's room for <b>{MAX_VISITORS}</b> in town at once, and {VISITORS_PER_DISTRICT} more for every extra district.</p>
  <H>What do they want?</H>
  <p>Mostly things your town could offer, whether you've built them yet or not. If they can't find one they leave it, a bit disappointed, and say so. That's your hint about what to build next.</p>
  <H>Sending them home happy</H>
  <ul class="dots"><li>Keep shops <b>stocked and staffed</b>. Walking across town to a locked door spoils the day.</li><li>Keep prices normal or low. High prices make more on each sale, and leave a sour taste.</li><li>Keep it clean. See <See to="litter" />.</li></ul>
  <p>How they feel on the way out goes into your rating, and the rating brings tomorrow's visitors. A few good days in a row really add up.</p>
  <Tip><p>Being turned away at the door means a place is too small. Upgrade it, hire more staff, or build another one down the road.</p></Tip>
</>;

const Rating = () => <>
  <p>The number by the star on your town sign, out of 100. It moves slowly, a little every hour, towards this total.</p>
  <Table head={['Part', 'Up to', 'How']} rows={[
    ['Happy residents', '35', 'Everyone who lives here, on average'],
    ['Happy visitors', '35', 'How they felt when they left'],
    ['Variety', '20', 'Different kinds of building. Fifteen kinds fill it up'],
    ['Looks', '10', 'The average across town. Can go down to -5'],
    ['Litter', '0', 'Takes off up to 10 when things pile up'],
    ['Overdue loan', '0', 'Takes off 6 until you pay'],
  ]} />
  <H>What it's good for</H>
  <ul class="dots"><li>Many more visitors, every day</li><li>People looking for work turn up more often</li><li>Past 45, tour buses start stopping by</li><li>One of your goals asks for a 70</li></ul>
  <H>Stuck in the middle?</H>
  <p>The cheapest points are in variety. One of everything beats five of the same. After that, open the People board and see who's at the top.</p>
  <Tip><p>A new town starts with very little variety, so a low rating at first is perfectly normal. Everybody starts out as four tents in a field.</p></Tip>
</>;

export const PEOPLE: PageDef[] = [
  { id: 'locals', part: 'people', title: 'Meet the locals', body: Locals },
  { id: 'mood', part: 'people', title: 'Keeping people happy', body: Mood },
  { id: 'work', part: 'people', title: 'Work', body: Work },
  { id: 'moving', part: 'people', title: 'Moving in', body: Moving },
  { id: 'visitors', part: 'people', title: 'Visitors', body: Visitors },
  { id: 'rating', part: 'people', title: 'Town rating', body: Rating },
];
