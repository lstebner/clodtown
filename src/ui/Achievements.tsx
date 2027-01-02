/** The board of rosettes the town has won, and the ones still to win. */
import { useEffect, useRef } from 'preact/hooks';
import { ACHIEVEMENT, ACHIEVEMENTS, FEAT_GROUPS, calendar, feats, featsWon, type Achievement, type Feat, type FeatGroup } from '../sim';
import { Rosette } from './rosettes';
import { set, ui } from './store';
import { Bar, money, st } from './bits';

const openFeats = (feat: string | null = null) => set({ dialog: 'feats', feat });
const day = (t: number) => { const c = calendar(t); return `${c.month} ${c.day}, year ${c.year}`; };

function Row({ f }: { f: Feat }) {
  const { a, at, secret, now, goal } = f, won = at !== undefined, on = ui.feat === a.id, ref = useRef<HTMLLIElement>(null), n = (v: number) => (a.money ? money(v) : v.toLocaleString('en-US'));
  // A moment later, because opening the board puts it back at the top.
  useEffect(() => { if (on) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'center' })); }, []);
  return <li ref={ref} class={`${won ? 'got' : ''} ${on ? 'on' : ''}`}><Rosette id={a.id} group={a.group} won={won} secret={secret} />
    <div>{secret ? <><b>? ? ?</b><p>Still a secret.</p></> : <><b>{a.name}</b><p>{a.text}</p></>}
      {won ? !!at && <small>{day(at)}</small> : !secret && goal > 1 && <div class="far"><Bar v={now} max={goal} /><small>{n(now)} of {n(goal)}</small></div>}</div></li>;
}
export function Achievements() {
  const all = feats(st()), won = all.filter((f) => f.at !== undefined).length;
  return <>
    <div class="won-all"><b>{won} of {all.length}</b><Bar v={won} max={all.length} />{won === all.length && <p>Every last one. Take a bow!</p>}</div>
    {(Object.keys(FEAT_GROUPS) as FeatGroup[]).map((k) => { const mine = all.filter((f) => f.a.group === k); return <section key={k}><h3>{FEAT_GROUPS[k]}<small>{mine.filter((f) => f.at !== undefined).length} of {mine.length}</small></h3><ul class="feats">{mine.map((f) => <Row key={f.a.id} f={f} />)}</ul></section>; })}
  </>;
}

/** The latest few, for the noticeboard. */
export function LatestFeats() {
  const won = featsWon(st());
  return <>{won.length > 0 && <div class="specials">{won.slice(0, 3).map((a: Achievement) => <button key={a.id} onClick={() => openFeats(a.id)}><Rosette id={a.id} group={a.group} won size={38} /><span><b>{a.name}</b></span></button>)}</div>}
    <button onClick={() => openFeats()}>See them all</button></>;
}
export const featsTitle = () => `Achievements: ${featsWon(st()).length} of ${ACHIEVEMENTS.length}`;

/** Pops up when the town gets one, or several at once. */
export function FeatToast({ ids }: { ids: string[] }) {
  const a = ACHIEVEMENT[ids[0]], many = ids.length > 1;
  return <button class="feat-toast" onClick={() => openFeats(many ? null : a.id)}><Rosette id={a.id} group={a.group} won size={44} /><span><small>{many ? 'Look at you go!' : 'Achievement!'}</small><b>{many ? `${ids.length} achievements` : a.name}</b></span></button>;
}
