import { canBorrow, owed } from './bank';
import { isCamp } from './camp';
import { quote } from './game';
import { QUICK_BUILD_TIME } from './config';
import { STRUCTURES } from './data';
import { plansToChoose } from './plans';
import { statusOf } from './status';
import type { Emit, GameState, Structure } from './types';
import { earn, index, isBuilt, log } from './util';

/** step: something to do. tip: the first time something happens. rest: what to get on with until the next tip. */
export type GuideKind = 'step' | 'tip' | 'rest';
/** todo: the player's turn. wait: being built. done: open. */
export interface GuideStep { id: string; kind: GuideKind; def?: string; title: string; text: string; note?: string; state: 'todo' | 'wait' | 'done'; /** Too long a job to stand and watch, so the guide moves on. */ slow?: boolean; /** Dollars missing to take this step, and whether the bank would lend them. */ short?: number; loan?: boolean }
/** What a new player's screen starts without. Each turns up when it first matters, and then stays. */
export type GuidePart = 'speed' | 'people' | 'extras' | 'trade' | 'cards' | 'plans' | 'bank' | 'land';

/** Read from the town itself, so they never get out of date. A step is done when its building opens. */
export function guideSteps(s: GameState): GuideStep[] {
  if (!s.guide) return [];
  const all = index(s).structures, over = s.guide.seen?.includes('steps');
  const step = (def: string, title: string, text: string, fits = (x: Structure) => x.def === def): GuideStep => {
    const x = all.find((q) => fits(q) && isBuilt(q)) ?? all.find(fits), site = !over && x && !isBuilt(x) ? x : undefined;
    return { id: def, kind: 'step', def, title, text, state: over || (x && !site) ? 'done' : site ? 'wait' : 'todo', note: site && statusOf(s, site).long, slow: !!site && site.buildTotal > QUICK_BUILD_TIME };
  };
  return [
    step('apartment', 'Build a home', 'The founders are sleeping in tents. Get them some Apartments!', (x) => !!STRUCTURES[x.def].beds && !isCamp(x)),
    { id: 'meet', kind: 'step', title: 'Say hello', text: 'Pick anyone on the map to see what they are thinking. Nobody about? Look under People.', state: over || s.guide.met ? 'done' : 'todo' },
    step('farm', 'Build a farm', 'Everyone needs a job. A Farm gives them work, and you something to sell.'),
    step('warehouse', 'Get some trucks', 'Nothing moves without trucks. Build a Warehouse.'),
    step('stand', 'Open a shop', "Build a Farmer's Stand to sell the harvest to visitors."),
  ];
}
/** Whatever needs the player, or is nearly built. Steps are taken one at a time, except that nobody has to sit through a long job. */
const current = (steps: GuideStep[]) => steps.find((q) => q.state === 'todo' || (q.state === 'wait' && !q.slow)) ?? steps.find((q) => q.state === 'wait');

const say = (kind: GuideKind, id: string, title: string, text: string): GuideStep => ({ id, kind, title, text, state: 'done' });
const REVEAL: Record<GuidePart, (s: GameState, ready: boolean) => boolean> = {
  speed: (s) => index(s).structures.some((x) => !isCamp(x)),
  people: (s) => { const steps = guideSteps(s); return steps[0]?.state === 'done' || current(steps)?.id === 'meet'; },
  extras: (_, ready) => ready,
  trade: (s, ready) => ready && s.stats.harvests > 0,
  cards: (s, ready) => ready && s.level > 1,
  // One thing to choose at a time: the pack first, and then a blueprint.
  plans: (s, ready) => ready && s.level > 1 && !s.offers.length,
  bank: (s, ready) => owed(s) > 0 || (ready && s.cash < LOW_CASH) || !!shortfall(s, current(guideSteps(s))).loan,
  land: (s, ready) => ready && s.owned.filter(Boolean).length - index(s).structures.length < FEW_BLOCKS,
};
/** The bank turns up at the first. The second buys next to nothing, and is also the least the bank is asked for. */
const LOW_CASH = 1000, NO_CASH = 500, FEW_BLOCKS = 6;
export const GUIDE_PARTS = Object.keys(REVEAL) as GuidePart[];
/** By this level nobody is new any more, whatever they have or haven't done. */
const SETTLED_IN = 3;
/** Whether a part of the screen has turned up yet. Always, in a town that isn't being shown around. */
export function guideShows(s: GameState, part: GuidePart): boolean {
  const g = s.guide;
  return !g?.seen || g.seen.includes(part) || s.level >= SETTLED_IN || !!g.told?.includes('bye') || REVEAL[part](s, g.seen.includes('steps'));
}
/** The buildings the guide has got to, or null once the player can have the run of the cards. */
export function guideDefs(s: GameState): string[] | null {
  if (guideShows(s, 'extras')) return null;
  const steps = guideSteps(s).filter((q) => q.def), at = steps.indexOf(current(steps)!);
  return steps.filter((q, i) => i <= at || q.state !== 'todo').map((q) => q.def!);
}

/** What to show now. Nothing, once it has said goodbye, except for a first order or an empty till, which may come much later. */
export function guideNow(s: GameState): GuideStep | undefined {
  const g = s.guide;
  if (!g) return undefined;
  const q = current(guideSteps(s));
  if (q) return { ...q, ...shortfall(s, q) };
  const told = (id: string) => !!g.told?.includes(id), { harvests, sales } = s.stats;
  const order = told('harvest') && s.orders.length && !told('order') && say('tip', 'order', "You've got an order!", 'Another town wants something of yours, and pays extra for it.');
  if (s.cash < NO_CASH && canBorrow(s) >= NO_CASH && !told('loan')) return say('tip', 'loan', 'Running low on cash?', 'The bank can lend you some to build with. You pay it back with interest.');
  if (told('bye')) return order || undefined;
  if (s.level > 1 && s.offers.length && !told('pack')) return say('tip', 'pack', `Level ${s.level}!`, 'That earns you a pack of cards. Rip it open and keep your favourite!');
  if (s.level > 1 && !s.offers.length && plansToChoose(s) && !told('plan')) return say('tip', 'plan', 'Pick a blueprint', 'Levels bring these too. Each one is something new for your town.');
  if (harvests && !told('harvest')) return say('tip', 'harvest', 'First harvest!', 'Off to the stand it goes. Anything extra gets sold out of town, over in Trade.');
  if (sales && !told('sale')) return say('tip', 'sale', 'First sale!', 'Money in the till! More people and more shops bring in more of it.');
  if (order) return order;
  if (!harvests) return say('rest', 'grow', 'Next up: first harvest', "Crops take a day or two. Until then, build more homes to bring more people. They'll want somewhere to eat and have fun, too.");
  if (!sales) return say('rest', 'sell', 'Next up: first sale', 'The harvest is on its way to the stand. Keep building while you wait!');
  if (s.offers.length) return say('rest', 'open', 'Next up: open your cards', "They're hanging under the town sign.");
  if (s.level < 2) return say('rest', 'level', 'Next up: level 2', 'More people and more buildings will get you there.');
  return say('tip', 'bye', 'Over to you', 'Your goals are on the town sign. The rest is yours to figure out!');
}
/** Remembers what has turned up, so that it never goes away again, and which tips the player beat the guide to. */
export function noteGuide(s: GameState) {
  const g = s.guide;
  if (!g) return;
  g.told ??= [];
  // Towns that were being shown around before the screen filled in bit by bit already have everything.
  g.seen ??= [...GUIDE_PARTS];
  if (!g.seen.includes('steps') && guideSteps(s).every((q) => q.state === 'done')) g.seen.push('steps');
  for (const part of GUIDE_PARTS) if (!g.seen.includes(part) && guideShows(s, part)) g.seen.push(part);
  const tell = (id: string, when: boolean) => { if (when && !g.told!.includes(id)) g.told!.push(id); };
  tell('pack', s.level > 1 && !s.offers.length); tell('plan', s.level > 1 && !s.offers.length && !plansToChoose(s)); tell('order', s.orders.some((o) => o.accepted)); tell('loan', owed(s) > 0);
  if (['bye', 'order', 'loan'].every((id) => g.told!.includes(id))) s.guide = undefined;
}
/** What a step still needs that the treasury can't cover. */
function shortfall(s: GameState, q?: GuideStep): Pick<GuideStep, 'short' | 'loan'> {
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
