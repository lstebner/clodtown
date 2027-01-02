/** The blueprints: a folder for each kind, with what the town could choose, and question marks for what it can't yet. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { BRANCHES, PLAN, PLANS, isKnown, levelProgress, mysteries, nearestPlan, plansLeft, plansToChoose, planState, planTitle, type Branch, type Mystery, type PlanDef } from '../sim';
import { ART } from './theme';
import { send, set, ui } from './store';
import { Close, cap } from './bits';
import { Seeds } from './goods';
import { Icon } from './icons';
import { Picture } from './Paper';
import { openLayer } from './Transit';

const count = (n: number) => `${n} blueprint${n === 1 ? '' : 's'}`;
/** Everything there is to choose has been chosen. */
const allKnown = () => PLANS.every((p) => p.isle || isKnown(ui.game.state, p));
/** Blueprints worth telling the player about: ones they could choose now. */
export const toChoose = () => plansToChoose(ui.game.state);
/** The next level brings a blueprint, because there are more left than the town has saved. */
export const moreToCome = () => ui.game.state.blueprints < plansLeft(ui.game.state);
export const plansButton = () => { const n = toChoose(); return <button class={`plans ${n ? 'main' : ''}`} onClick={() => set({ dialog: 'plans' })}>{n ? `Choose ${n === 1 ? 'a blueprint' : count(n)}` : 'See the blueprints'}</button>; };

const openIn = (b: Branch) => PLANS.filter((p) => p.branch === b && planState(ui.game.state, p.id) === 'open');

/** A building, or a bag of seeds for a blueprint that only brings something to grow. */
function Pic({ p }: { p: PlanDef }) {
  if (!p.unlock && !p.transit) return <Seeds of={p.crop!} />;
  const def = p.transit ?? p.unlock![p.unlock!.length - 1];
  return <Picture def={def}><pre aria-hidden="true">{ART[def]}</pre></Picture>;
}
/** Question marks in a folder before the rest share one. A new town would have a long row of them otherwise. */
const SECRETS = 3;
/** Brings whatever the screen was opened for into view. */
const show = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' });

function Ready({ p, on, fresh, pick, choose }: { p: PlanDef; on: boolean; fresh: boolean; pick: () => void; choose: () => void }) {
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => { if (on) more.current?.scrollIntoView({ block: 'nearest' }); }, [on]);
  return <div class={`plan ${on ? 'on' : ''} ${fresh ? 'fresh' : ''}`} ref={ui.plan === p.id ? show : undefined}>
    <button aria-expanded={on} onClick={pick}><span class="shot"><Pic p={p} /></span><span><b>{planTitle(p)}</b><small>{p.text}</small></span></button>
    {on && <div class="more" ref={more}>{ui.game.state.blueprints > 0 ? <button class="main" onClick={choose}>Pick this one</button> : <p>Yours for the taking at the next level.</p>}</div>}
  </div>;
}
const stepsTo = (m: Mystery) => cap([m.need && `unlock ${planTitle(m.need)}`, m.level && `reach level ${m.level}`].filter(Boolean).join(' and '));
/** What sort of thing it is, and no more than that: "A new building", or "2 new buildings and a new crop". */
function sortOf(m: Mystery) {
  const all = m.plans.map((id) => PLAN[id]), some = (n: number, one: string) => n > 0 && (n > 1 ? `${n} new ${one}s` : `a new ${one}`);
  return cap([some(all.flatMap((p) => p.unlock ?? []).length, 'building'), some(all.flatMap((p) => p.crop ?? []).length, 'crop'), all.some((p) => p.transit) && 'a new way to get around'].filter(Boolean).join(' and '));
}
/** Something the town will find out about later. It never says what. */
function Secret({ title, how, wanted }: { title: string; how: string; wanted: boolean }) {
  return <div class={`plan secret ${wanted ? 'on' : ''}`} ref={wanted ? show : undefined}>
    <span class="shot" aria-hidden="true">?</span>
    <span><b>{title}</b><small>{how} to find out!</small></span>
  </div>;
}

export function Plans({ close }: { close: () => void }) {
  const s = ui.game.state, lv = levelProgress(s), n = toChoose(), kinds = Object.keys(BRANCHES) as Branch[];
  // Somebody asked for something, which may still be a secret. Show the step that leads there.
  const [want] = useState(() => (ui.plan ? nearestPlan(s, ui.plan) : null));
  const [sel, pick] = useState<string | null>(want && planState(s, want.id) === 'open' ? want.id : null), [fresh, setFresh] = useState<string[]>([]), list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Branch[]>(() => (want ? [...ui.folders, want.branch] : ui.folders));
  const flip = (b: Branch) => { const next = open.includes(b) ? open.filter((q) => q !== b) : [...open, b]; setOpen(next); pick(null); setFresh([]); set({ folders: next }); };
  const choose = (p: PlanDef) => {
    const before = openIn(p.branch).map((q) => q.id);
    if (!send({ type: 'choosePlan', plan: p.id }).ok) return;
    if (p.transit) return openLayer(p.transit);
    pick(null); setFresh(openIn(p.branch).map((q) => q.id).filter((id) => !before.includes(id)));
    // The button that had the focus is gone.
    list.current?.querySelector<HTMLElement>(`[data-kind=${p.branch}]`)?.focus({ preventScroll: true });
  };
  return <>
    <header><div><h2>Blueprints</h2>
      <p role="status">{allKnown() ? 'The town has every blueprint there is!' : n ? `You have ${n} to pick!`
        : s.blueprints ? `You have ${count(Math.min(s.blueprints, plansLeft(s)))} saved, but nothing is open at this level yet.` : `Next one at level ${lv.level + 1}. ${(lv.need - lv.now).toLocaleString('en-US')} XP to go!`}</p></div>
      <Close go={close} /></header>
    <div class="folders" ref={list}>{kinds.map((b) => {
      const all = PLANS.filter((p) => p.branch === b && (!p.isle || isKnown(s, p))), mine = all.filter((p) => isKnown(s, p)), ready = openIn(b), on = open.includes(b);
      const near = mysteries(s, b).slice(0, SECRETS), far = all.length - mine.length - ready.length - near.reduce((k, m) => k + m.plans.length, 0), asked = (m: Mystery) => !!want && m.plans.includes(want.id);
      return <section key={b}>
        <h3><button data-kind={b} aria-expanded={on} onClick={() => flip(b)}><Icon of="right" size={16} /><b>{BRANCHES[b]}</b>
          <span class="peek" aria-hidden="true">{!on && ready.map((p) => <span class="shot" key={p.id}><Pic p={p} /></span>)}</span>
          {n > 0 && ready.length > 0 && <i>{ready.length} to pick</i>}<small>{mine.length} of {all.length}</small></button></h3>
        {on && <>
          {mine.length > 0 && <p class="mine"><b>You have</b> {mine.map(planTitle).join(', ')}.</p>}
          {ready.map((p) => <Ready key={p.id} p={p} on={sel === p.id} fresh={fresh.includes(p.id)} pick={() => pick(sel === p.id ? null : p.id)} choose={() => choose(p)} />)}
          {near.map((m) => <Secret key={m.plans[0]} title={sortOf(m)} how={stepsTo(m)} wanted={asked(m)} />)}
          {far > 0 && <Secret title={`${far} more`} how="Keep growing" wanted={want?.branch === b && planState(s, want.id) === 'later' && !near.some(asked)} />}
        </>}
      </section>; })}</div>
  </>;
}
