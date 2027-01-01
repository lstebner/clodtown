import { BANK, DAY, LOAN_DAYS } from './config';
import type { Bank, Emit, GameState } from './types';
import { clamp, earn, index, log } from './util';

export const newBank = (): Bank => ({ owed: 0, due: 0, peak: 0, credit: BANK.credit });
export const owed = (s: GameState) => s.bank.owed;
/** The due date has passed and the town still owes something. */
export const isBehind = (s: GameState) => s.bank.owed > 0 && s.time >= s.bank.due;
/** The most the town may owe. It depends mostly on the credit score, slowly at first and then faster, so big loans have to be earned. A bigger town gets a little more. */
export function creditLimit(s: GameState): number {
  const pop = index(s).people.filter((p) => p.kind === 'resident').length;
  return Math.round((BANK.least + BANK.most * (s.bank.credit / 100) ** 2 + pop * BANK.each) / 100) * 100;
}
/** The share of the debt added every midnight. */
export const interestRate = (s: GameState) => BANK.dear + (BANK.cheap - BANK.dear) * (s.bank.credit / 100);
/** What a debt of this size grows by at midnight. */
export const interestOn = (s: GameState, debt: number) => Math.ceil(debt * interestRate(s));
/** What the debt grows by next midnight. A season after the due date it stops, so that a forgotten loan can't grow for ever. */
export const interestDue = (s: GameState) => (s.bank.owed && Math.ceil(s.time / DAY) * DAY - s.bank.due < LOAN_DAYS * DAY ? interestOn(s, s.bank.owed) : 0);
/** The largest amount the bank would lend right now. */
export const canBorrow = (s: GameState) => (isBehind(s) ? 0 : Math.max(0, Math.floor(creditLimit(s) - s.bank.owed)));
/** How far the credit score would rise if everything were paid off now. Nothing until a night's interest has been charged, or borrowing and repaying at once would raise it for free. */
export function creditGain(s: GameState): number {
  const b = s.bank, left = (b.due - s.time) / (LOAN_DAYS * DAY);
  if (!b.peak || left <= 0) return 0;
  // A loan too small to matter to the town proves little.
  const size = Math.min(1, b.peak / (creditLimit(s) * 0.5));
  return Math.min(100 - b.credit, Math.max(1, Math.round(BANK.gain * size * (0.3 + 0.7 * Math.min(1, left)))));
}

/** Adds to whatever is owed already. */
export function borrow(s: GameState, amount: number) {
  const b = s.bank, left = b.owed ? b.due - s.time : 0;
  // The new money gets the full time to pay and the old debt keeps what it had, so topping up a little can't put off a lot.
  b.due = s.time + Math.round((b.owed * left + amount * LOAN_DAYS * DAY) / (b.owed + amount));
  b.owed += amount;
  // Not income, so it stays out of the day's money in.
  s.cash += amount;
  log(s, `The bank lent the town $${amount}.`, 'meh');
}
/** Pays some of the debt back, and settles up if that was the last of it. */
export function payBank(s: GameState, amount: number) {
  const b = s.bank, gain = creditGain(s);
  earn(s, -amount); b.owed -= amount;
  if (b.owed > 0) return;
  b.credit += gain;
  log(s, gain ? `The bank is paid off ahead of schedule! Credit score up ${gain} to ${b.credit}.` : 'The bank is paid off. All square!', 'good');
  Object.assign(b, { owed: 0, due: 0, peak: 0 });
}
/** Midnight: adds the interest, and marks the town down if it is late. The bank never takes money by itself. */
export function bankNight(s: GameState, emit: Emit) {
  const b = s.bank, left = (b.due - s.time) / DAY;
  if (!b.owed) return;
  b.peak = Math.max(b.peak, b.owed);
  b.owed += interestDue(s);
  if (left > 1 && left <= 2) {
    log(s, `The bank wants its $${b.owed} back within two days.`, 'meh');
    emit({ type: 'toast', text: 'Your loan is due in two days', mood: 'meh' });
  }
  if (left > 0) return;
  // Said once, on the first midnight after the date.
  if (left > -1) {
    log(s, 'The bank wanted its money back by now. The credit score drops every day until it has it.', 'bad');
    emit({ type: 'toast', text: 'Your loan is overdue', mood: 'bad' });
  }
  b.credit = clamp(b.credit - BANK.slip, 0, 100);
}
