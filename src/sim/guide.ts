import { canBorrow } from './bank';
import { isCamp } from './camp';
import { quote } from './game';
import { STRUCTURES } from './data';
import { statusOf } from './status';
import type { Emit, GameState, Structure } from './types';
import { earn, index, isBuilt, log } from './util';

/** todo: the player's turn. wait: being built. done: open. */
export interface GuideStep { id: string; def?: string; title: string; text: string; note?: string; state: 'todo' | 'wait' | 'done'; /** Dollars missing to take this step, and whether the bank would lend them. */ short?: number; loan?: boolean }

/**
 * Read from the town itself, so steps can be done in any order and never get out of date.
 * A step is done when its building opens. Harvests and sales are goals, not steps, because they take days.
 */
export function guideSteps(s: GameState): GuideStep[] {
  if (!s.guide) return [];
  const all = index(s).structures;
  const step = (def: string, title: string, text: string, fits = (x: Structure) => x.def === def): GuideStep => {
    const x = all.find((q) => fits(q) && isBuilt(q)) ?? all.find(fits);
    return { id: def, def, title, text, state: !x ? 'todo' : isBuilt(x) ? 'done' : 'wait', note: x && !isBuilt(x) ? statusOf(s, x).long : undefined };
  };
  return [
    step('apartment', 'Homes', 'The founders are sleeping in tents. Build Apartments on any empty block.', (x) => !!STRUCTURES[x.def].beds && !isCamp(x)),
    step('farm', 'Farm', 'Build a Farm so they have work. Once it opens, select it to choose the crop.'),
    step('warehouse', 'Warehouse', 'Build a Warehouse. Its trucks carry goods to wherever they are needed.'),
    step('stand', "Farmer's Stand", "Build a Farmer's Stand to sell the harvest to visitors."),
    { id: 'meet', title: 'Meet someone', text: 'Pick anyone on the map to see what they are thinking.', state: s.guide.met ? 'done' : 'todo' },
  ];
}
/** Shown once every step is done, until the player dismisses it. */
const FAREWELL: GuideStep = {
  id: 'end', title: 'Over to you', state: 'done',
  text: 'Crops take a day or two to grow. Then trucks take them to the stand, visitors buy them, and the money comes in. Speed up time if you like. New kinds of building open up as the town grows.',
};
/** What to show: whatever the player can do next, or else what is being built, or else the farewell. */
export function guideNow(s: GameState): GuideStep | undefined {
  if (!s.guide) return undefined;
  const steps = guideSteps(s);
  const q = steps.find((k) => k.state === 'todo') ?? steps.find((k) => k.state === 'wait') ?? FAREWELL;
  return { ...q, ...shortfall(s, q) };
}
/** What a step still needs that the treasury can't cover. */
function shortfall(s: GameState, q: GuideStep): Pick<GuideStep, 'short' | 'loan'> {
  const need = q.def && q.state === 'todo' ? Math.ceil(quote(s, q.def).cost - s.cash) : 0;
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
