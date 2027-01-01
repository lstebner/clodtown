/** The card under the porthole that is following someone. */
import { useEffect } from 'preact/hooks';
import { TAG_NAMES, activityOf, dayOf, defOf, happinessTarget, index, isBuilt, wageOf, type Person } from '../sim';
import { CATEGORY } from './theme';
import { send, set, ui, type Side } from './store';
import { Icon, type IconName } from './icons';
import { Card } from './Ring';
import { Claims } from './Inventions';
import { Bar, Confirm, Face, Link, News, Row, money, moodWord, plural, st } from './bits';

const SIDES: [Side, string, IconName][] = [['now', 'Now', 'look'], ['mood', 'Mood', 'heart'], ['life', 'Life', 'home'], ['diary', 'Diary', 'diary']];
function Now({ p }: { p: Person }) {
  const s = st(), res = p.kind === 'resident';
  return <>
    <p class="status good">{activityOf(s, p)}</p>
    {p.critic && <p>A critic, here to judge <Link kind="structure" id={p.critic} /></p>}
    {p.thoughts[0] && <p class="thought">{p.thoughts[0].text}</p>}
    <div class="figures"><div><b>{money(p.wallet)}</b><small>in wallet</small></div><div><b>{res ? dayOf(s.time) - dayOf(p.arrived) : 'Visitor'}</b><small>{res ? 'days in town' : 'here today'}</small></div></div>
    <div class="row"><span>Hunger</span><Bar v={p.hunger} tone={p.hunger > 60 ? 'bad' : ''} /></div>
    <div class="row"><span>Boredom</span><Bar v={p.fun} tone={p.fun > 60 ? 'bad' : ''} /></div>
    {!res && p.wants.length > 0 && <Row label="Looking for">{p.wants.map((t) => TAG_NAMES[t]).join(', ')}</Row>}
    {!res && <button class="main" onClick={() => send({ type: 'invite', person: p.id })}>Invite to live here</button>}
  </>;
}
function Mood({ p }: { p: Person }) {
  const res = p.kind === 'resident';
  return <>
    <p><b>{moodWord(p.happiness)}, {Math.round(p.happiness)} out of 100.</b></p><Bar v={p.happiness} tone={p.happiness < 45 ? 'bad' : ''} />
    {res && happinessTarget(st(), p).map((r) => <Row key={r.label} label={r.label}>{r.value > 0 ? '+' : ''}{r.value}</Row>)}
    <Row label="Likes">{p.likes.map((t) => TAG_NAMES[t]).join(', ')}</Row>
    {p.dislikes.length > 0 && <Row label="Dislikes">{p.dislikes.map((t) => TAG_NAMES[t]).join(', ')}</Row>}
  </>;
}
function Life({ p }: { p: Person }) {
  const s = st();
  if (p.kind === 'visitor') return <>
    <p>Just visiting.</p>
    {!!p.nights && <Row label="Hopes to stay">{plural(p.nights, 'night')}</Row>}
    {!!p.room && <Row label="Room at"><Link kind="structure" id={p.room} /></Row>}
    {!!p.via && s.structures[p.via] && <Row label="Came through"><Link kind="structure" id={p.via} /></Row>}
    <button class="main" onClick={() => send({ type: 'invite', person: p.id })}>Invite to live here</button>
  </>;
  const jobs = index(s).structures.filter((x) => isBuilt(x) && !x.ruined && defOf(x).jobs && (x.id === p.job || (index(s).staff.get(x.id)?.length ?? 0) < x.slots));
  return <>
    <Row label="Home"><Link kind="structure" id={p.home} /></Row>
    <label class="row"><span>Job</span><select value={String(p.job ?? 0)} onChange={(e) => { const v = Number(e.currentTarget.value); send({ type: 'assignJob', person: p.id, job: v || null }); }}>
      <option value="0">None</option>{jobs.map((x) => <option key={x.id} value={String(x.id)}>{x.name}{defOf(x).category === p.jobLike ? ' (would love it)' : defOf(x).category === p.jobDislike ? ' (would hate it)' : ''}</option>)}
    </select></label>
    {!!p.job && s.structures[p.job] && <Row label="Shift">{p.shift === 'early' ? '8:00 to 16:00' : '14:00 to 22:00'}, {money(wageOf(s, p))} a day</Row>}
    <Row label="Dream job">{CATEGORY[p.jobLike].label}</Row>
    <Claims id={p.id} />
    <Row label="Friends">{p.friends.length ? p.friends.map((id) => <Link key={id} kind="person" id={id} />) : 'None yet'}</Row>
    <p><Confirm label="Evict" ask={`Send ${p.name.split(' ')[0]} away?`} go={() => send({ type: 'evict', person: p.id })} /></p>
  </>;
}
const Diary = ({ p }: { p: Person }) => (p.thoughts.length ? <News items={p.thoughts} /> : <p class="hint">Not a thought in their head yet.</p>);
const BODY = { now: Now, mood: Mood, life: Life, diary: Diary };

export function PersonCard({ id }: { id: number }) {
  const p = st().people[id] as Person | undefined, Body = BODY[ui.side];
  useEffect(() => { if (p && st().guide?.met === false) send({ type: 'meet', person: id }); }, [id]);
  if (!p) return <Card title="Gone" cls="who-card"><p>They've left town. Safe travels!</p></Card>;
  return <Card title={<><Face p={p} /> {p.name}</>} cls="who-card">
    <div class="sides" role="group" aria-label={`About ${p.name}`}>{SIDES.map(([k, label, icon]) => <button key={k} aria-pressed={ui.side === k} onClick={() => set({ side: k })}><Icon of={icon} size={20} />{label}</button>)}</div>
    <Body p={p} />
  </Card>;
}
