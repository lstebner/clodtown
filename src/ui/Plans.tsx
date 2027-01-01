import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BRANCHES, PLANS, isKnown, levelProgress, plansLeft, plansToChoose, planState, planTitle, planWait, type Branch, type PlanDef } from '../sim';
import { ART } from './theme';
import { send, set, ui } from './store';
import { Picture } from './Paper';
import { openLayer } from './Transit';

const count = (n: number) => `${n} blueprint${n === 1 ? '' : 's'}`;
/** Everything there is to choose has been chosen. */
const allKnown = () => PLANS.every((p) => isKnown(ui.game.state, p));
/** Blueprints worth telling the player about: ones they could choose now. */
export const toChoose = () => plansToChoose(ui.game.state);
/** The next level brings a blueprint, because there are more left than the town has saved. */
export const moreToCome = () => ui.game.state.blueprints < plansLeft(ui.game.state);
export const plansButton = () => { const n = toChoose(); return <button class={`plans ${n ? 'main' : ''}`} onClick={() => set({ dialog: 'plans' })}>{n ? `Choose ${n === 1 ? 'a blueprint' : count(n)}` : 'See all blueprints'}</button>; };

/** Details under a blueprint, brought into view as they open. */
function More({ children }: { children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.scrollIntoView({ block: ui.plan ? 'center' : 'nearest' }), []);
  return <div class="more" ref={ref}>{children}</div>;
}
function Node({ p, sel, pick }: { p: PlanDef; sel: string | null; pick: (id: string | null) => void }) {
  const s = ui.game.state, state = planState(s, p.id), on = sel === p.id, ready = state === 'open' && s.blueprints > 0;
  const def = p.transit ?? p.unlock?.[p.unlock.length - 1] ?? 'farm', soon = (p.level ?? 0) > s.level ? `${p.free ? 'Comes with' : 'From'} level ${p.level}` : 'Needs the one above first', kids = PLANS.filter((q) => q.after === p.id);
  return <li>
    <div class={`plan ${state} ${ready ? 'ready' : ''} ${on ? 'on' : ''}`}>
      <button aria-expanded={on} onClick={() => pick(on ? null : p.id)}>
        <Picture def={def} crop={p.unlock || p.transit ? undefined : p.crop![0]}><pre aria-hidden="true">{ART[def] ?? ' v v v\n Y Y Y\n v v v'}</pre></Picture>
        <span><b>{planTitle(p)}</b><small>{state === 'known' ? 'You have this' : state === 'later' ? soon : ready ? 'Ready to choose' : 'Next in line'}</small></span>
      </button>
      {on && <More><p><b>{p.name}.</b> {p.text}</p>
        {state === 'later' && <p>{planWait(s, p.id)}</p>}
        {ready && <button class="main" onClick={() => { if (!send({ type: 'choosePlan', plan: p.id }).ok) return; if (p.transit) openLayer(p.transit); else pick(null); }}>Choose this blueprint</button>}
        {state === 'open' && !ready && <p>Yours for the taking at the next level.</p>}</More>}
    </div>
    {kids.length > 0 && <ul>{kids.map((k) => <Node key={k.id} p={k} sel={sel} pick={pick} />)}</ul>}
  </li>;
}

/** The whole tree, one branch to a column. */
export function Plans({ close }: { close: () => void }) {
  const [sel, pick] = useState<string | null>(ui.plan), s = ui.game.state, lv = levelProgress(s), n = toChoose();
  return <>
    <h2>Blueprints</h2>
    <p>{allKnown() ? 'The town has every blueprint there is.' : n ? <><b>You have {count(n)} to choose.</b> Each one opens up what comes after it.</>
      : s.blueprints ? `You have ${count(Math.min(s.blueprints, plansLeft(s)))} saved, but nothing is open at this level yet.` : `You get one each time the town levels up. ${lv.need - lv.now} XP to go.`}</p>
    <div class="tree">{(Object.keys(BRANCHES) as Branch[]).map((b) => <section key={b}><h3>{BRANCHES[b]}</h3>
      <ul>{PLANS.filter((p) => p.branch === b && !p.after).map((p) => <Node key={p.id} p={p} sel={sel} pick={pick} />)}</ul></section>)}</div>
    <div class="foot"><button class={n ? '' : 'main'} onClick={close}>{n ? 'Decide later' : 'Done'}</button></div>
  </>;
}
