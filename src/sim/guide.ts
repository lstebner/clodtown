import { canBorrow } from './bank';
import { isCamp } from './camp';
import { quote } from './game';
import { MILESTONES, STRUCTURES } from './data';
import { statusOf } from './status';
import type { Emit, GameState, Structure } from './types';
import { earn, index, isBuilt, log } from './util';

/** todo: the player's turn. wait: under way. done: finished for good. */
export interface GuideStep { id: string; def?: string; title: string; text: string; note?: string; state: 'todo' | 'wait' | 'done'; reward: number; /** Dollars missing to take this step, and whether the bank would lend them. */ short?: number; loan?: boolean }

/** Read from the town itself, so steps can be done in any order and never get out of date. */
export function guideSteps(s: GameState): GuideStep[] {
  if (!s.guide) return [];
  const all = index(s).structures, find = (def: string) => all.find((x) => x.def === def);
  // Most steps finish with one of the first goals, which also pays the reward.
  const step = (goal: number, def: string, x: Structure | undefined, title: string, text: string, waiting: string, done = s.goalsDone.includes(goal)): GuideStep => {
    const st = x && statusOf(s, x), stuck = st && (!isBuilt(x!) || st.tone === 'warn' || st.tone === 'alert');
    return { id: def, def, title, text, reward: MILESTONES[goal].cash, state: done ? 'done' : x ? 'wait' : 'todo', note: x && !done ? (stuck ? st.long : waiting) : undefined };
  };
  const home = all.find((x) => STRUCTURES[x.def].beds && !isCamp(x) && isBuilt(x)) ?? all.find((x) => STRUCTURES[x.def].beds && !isCamp(x));
  const farm = find('farm'), sold = Math.floor(Math.min(s.stats.sales, MILESTONES[3].target));
  return [
    step(0, 'apartment', home, 'Homes', 'The founders are sleeping in tents. Build Apartments on any empty block.', 'Nearly there.', !!home && isBuilt(home)),
    step(1, 'farm', farm, 'Farm', 'Build a Farm so they have work. Once it opens, click it to choose the crop.', farm?.farm ? `${statusOf(s, farm).long}. The first harvest takes a day or two.`.replace('..', '.') : ''),
    step(2, 'warehouse', find('warehouse'), 'Warehouse', 'Build a Warehouse. Its trucks carry goods to wherever they are needed.', 'The trucks are ready. They set off when there is something to carry.'),
    step(3, 'stand', find('stand'), "Farmer's Stand", "Build a Farmer's Stand to sell the harvest to visitors.", `Sold $${sold} of $${MILESTONES[3].target} so far. An Arcade would help too.`),
    { id: 'meet', title: 'Meet someone', text: 'Click anyone on the map to see what they are thinking.', state: s.guide.met ? 'done' : 'todo', reward: 0 },
  ];
}
/** The step to show: whatever the player can do next, or else what they are waiting for. */
export function guideNow(s: GameState): GuideStep | undefined {
  const steps = guideSteps(s);
  const q = steps.find((k) => k.state === 'todo') ?? steps.find((k) => k.state === 'wait');
  return q && { ...q, ...shortfall(s, q) };
}
/** What a step still needs that the treasury can't cover. */
function shortfall(s: GameState, q: GuideStep | undefined): Pick<GuideStep, 'short' | 'loan'> {
  const need = q?.def && q.state === 'todo' ? Math.ceil(quote(s, q.def).cost - s.cash) : 0;
  return need > 0 ? { short: need, loan: canBorrow(s) >= need } : {};
}
/** Once a day. A new town that has spent everything, and can't borrow enough, gets each step paid for once. */
export function helpGuide(s: GameState, emit: Emit) {
  const q = guideNow(s);
  if (!s.guide || !q?.short || q.loan || s.guide.helped.includes(q.id)) return;
  s.guide.helped.push(q.id);
  earn(s, q.short);
  log(s, `The county chipped in $${q.short} towards ${STRUCTURES[q.def!].name}.`, 'good');
  emit({ type: 'toast', text: `County grant: +$${q.short}`, mood: 'good' });
}
export function checkGuide(s: GameState, emit: Emit) {
  if (!s.guide || guideNow(s)) return;
  s.guide = undefined;
  log(s, `${s.town} is up and running. The Town tab has goals to aim for.`, 'good');
  emit({ type: 'toast', text: `${s.town} is up and running!`, mood: 'good' });
}
