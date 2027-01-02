/** The last few pages: advice, what to do when it goes wrong, room for notes, and the small print. */
import { useState } from 'preact/hooks';
import { COMBOS, CARDS, DISTRICTS, STRUCTURE_LIST } from '../sim';
import { SLOTS } from '../ui/saves';
import { GAME, STUDIO } from '../ui/brand';
import { Cow } from '../ui/Cow';
import { Icon, type IconName } from '../ui/icons';
import { H, Screen, See, Table, Tip, type PageDef } from './kit';

const Hints = () => <>
  <p class="lead">Passed down from founder to founder, mostly over a fence.</p>
  <ol class="hints">
    <li><b>Keep a bed and a job free.</b> That's all a newcomer needs.</li>
    <li><b>One of each, before two of anything.</b> Variety is the easiest rating there is.</li>
    <li><b>Hire for the evening.</b> People finish work at four and want dinner. If nobody's on the late shift, dinner's off.</li>
    <li><b>Put shops near homes.</b> People count every block.</li>
    <li><b>Look at what's full.</b> Upgrade the place that turns people away, not the one that's empty.</li>
    <li><b>Two kinds of crop, at least.</b> Then a bad price or a fussy order won't stop you.</li>
    <li><b>Keep some cash for a rainy day.</b> Or a dry one. It doesn't catch fire when it rains.</li>
    <li><b>Spend blueprints on what people ask for.</b> They're telling you what would make them happy.</li>
    <li><b>Borrow small, pay early.</b> The bank remembers.</li>
    <li><b>Follow someone for a day.</b> Pick anybody, and watch them from breakfast to bedtime. You'll learn more about your town than from any chart.</li>
  </ol>
  <Tip title="And the most important one"><p>Slow down. Nobody's timing you.</p></Tip>
</>;

const Trouble = () => <>
  <p>Before you call for help, check if your problem is on this list.</p>
  <Table cls="trouble" head={['Problem', 'Try this']} rows={[
    ['Nobody is moving in', <>You're out of free beds or open jobs. The People board says which. <See to="moving" /></>],
    ['A shop is sold out', <>Is there a truck, a driver, and anything to deliver? <See to="trucks" /></>],
    ['A shop is closed', <>Nobody's on shift. Hire for both shifts. <See to="work" /></>],
    ['A site is stuck', <>Its tag says if it's waiting for lumber or a crew. Import the lumber, or wait your turn. <See to="crews" /></>],
    ['The barn is full', <>More trucks, or more drivers. <See to="trucks" /></>],
    ["Crops won't grow", <>Is it dark, wet or snowing? <See to="farms" /></>],
    ['Money keeps going down', <>Look for quiet places with a full staff. Close a few jobs, or sell what's in the warehouse. <See to="cash" /></>],
    ['The rating is stuck', <>Its parts are listed on the noticeboard. <See to="rating" /></>],
    ['The map is slow', 'Switch the map style to Classic in the Town menu.'],
    ['My town is gone!', <>Is this the browser you played in? On an iPhone or iPad, the app has lots of its own. If you exported your town, you can import it again. <See to="starting" /></>],
    ["The cow won't move", 'This is normal.'],
  ]} />
</>;

const NOTES = 'modtown-notes';
function Notes() {
  const [text, set] = useState(() => { try { return localStorage.getItem(NOTES) ?? ''; } catch { return ''; } });
  return <div class="notes"><p>Seeds worth remembering, good combos, people to keep an eye on. What you write here stays in this browser.</p>
    <textarea aria-label="Your notes" spellcheck={false} value={text} onInput={(e) => { const v = e.currentTarget.value; set(v); try { localStorage.setItem(NOTES, v); } catch { /* it stays until the page is closed */ } }} /></div>;
}

const Credits = () => <>
  <H>The cast</H>
  <Table cls="credits" rows={[['Founders', 'Four people with tents'], ['Streets', 'Named by drawing from a hat'], ['Stunt driving', 'The fire engine'], ['Traffic control', 'The Rainbow Cow'], ['Catering', 'Whoever had an idea that week'], ['Balloon', 'Itself']]} />
  <H>Also from {STUDIO.name}</H>
  <div class="herd"><Cow width={120} /><ul>{STUDIO.games.map((g) => <li key={g.url}><a href={g.url} target="_blank" rel="noopener noreferrer">{g.name}</a><span>{g.text}</span></li>)}</ul></div>
  <H>Made with</H>
  <p>Three.js, Preact, and the letters of Lilita One, Baloo 2 and Overpass. Everything else is card, scissors and glue.</p>
  <H>The small print</H>
  <p>Your town is guaranteed to be free of lumps and creases for as long as you keep it flat. This guarantee doesn't cover fire, litter, goats, poems about strawberries, or anything that happens near an open oven.</p>
  <p>All residents are made of paper. Any likeness to real people, living or folded, is down to good scissors.</p>
  <p>No cows were hurried in the making of this game.</p>
  <p class="end">Thank you for playing!</p>
</>;

const FEATS: [IconName, string, string][] = [['home', `${STRUCTURE_LIST.filter((d) => d.id !== 'camp').length} buildings`, 'to fold, paint and name'], ['map', `${DISTRICTS.length} districts`, 'of forest to clear'], ['people', `${CARDS.filter((c) => c.person).length} notable people`, 'to talk into moving in'], ['heart', `${COMBOS.length} combos`, "and we're not telling"]];
const Back = () => <div class="backcover">
  <h2>A whole town. Some assembly required.</h2>
  <p>Four tents, some forest and a lot of sea. That's all you get. The rest is up to you, and to a few hundred small people with opinions.</p>
  <div class="strip-of"><Screen of="land" alt="" /><Screen of="ring" alt="" /><Screen of="town" alt="" /></div>
  <ul>{FEATS.map(([i, t, d]) => <li key={t}><Icon of={i} size={26} /><b>{t}</b><span>{d}</span></li>)}</ul>
  <dl class="box"><div><dt>Players</dt><dd>1</dd></div><div><dt>Save slots</dt><dd>{SLOTS.length}</dd></div><div><dt>Seeds</dt><dd>Lots</dd></div><div><dt>Game overs</dt><dd>0</dd></div></dl>
  <footer><GAME.Logo /><p><Cow width={84} />A {STUDIO.name} game</p></footer>
</div>;

export const BACK: PageDef[] = [
  { id: 'hints', part: 'back', title: 'Hints and tips', body: Hints },
  { id: 'trouble', part: 'back', title: 'If something goes wrong', body: Trouble },
  { id: 'notes', part: 'back', title: 'Notes', body: Notes },
  { id: 'credits', part: 'back', title: 'Credits', body: Credits },
  { id: 'back', part: 'back', title: 'Back cover', body: Back, bare: true },
];
