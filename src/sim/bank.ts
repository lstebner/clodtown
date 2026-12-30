import { LOAN_CUSHION, LOAN_DAYS, LOAN_FEE } from './config';
import type { Emit, GameState } from './types';
import { earn, index, log } from './util';

export const owed = (s: GameState) => s.loans.reduce((n, l) => n + l.left, 0);
export const isBehind = (s: GameState) => s.loans.some((l) => l.behind > 0);
/** The most the town may owe. Grows with the town, so a small one can't bury itself. */
export function creditLimit(s: GameState): number {
  const pop = index(s).people.filter((p) => p.kind === 'resident').length;
  return Math.round((1200 + pop * 75 + s.rating * 20) / 100) * 100;
}
export const repayment = (amount: number) => Math.round(amount * (1 + LOAN_FEE));
/** The largest amount the bank would lend right now. */
export const canBorrow = (s: GameState) => (isBehind(s) ? 0 : Math.max(0, Math.floor((creditLimit(s) - owed(s)) / (1 + LOAN_FEE))));

export function borrow(s: GameState, amount: number) {
  const left = repayment(amount);
  // Not income, so it stays out of the day's money in.
  s.cash += amount;
  s.loans.push({ id: s.nextId++, amount, left, daily: Math.ceil(left / LOAN_DAYS), behind: 0 });
  log(s, `The bank lent the town $${amount}.`, 'meh');
}

/** Takes what the town can afford. Anything missed is carried over, with no penalty fee. */
export function collectLoans(s: GameState, emit: Emit) {
  const wasBehind = isBehind(s);
  for (const l of s.loans) {
    const due = Math.min(l.left, l.daily + l.behind);
    const pay = Math.max(0, Math.min(due, Math.floor(s.cash - LOAN_CUSHION)));
    if (pay) earn(s, -pay);
    l.left -= pay; l.behind = due - pay;
    if (!l.left) { log(s, `A $${l.amount} loan is paid off.`, 'good'); emit({ type: 'toast', text: 'Loan paid off!', mood: 'good' }); }
  }
  s.loans = s.loans.filter((l) => l.left > 0);
  if (isBehind(s) && !wasBehind) {
    log(s, 'The town fell behind on its loan. No more borrowing until it catches up.', 'bad');
    emit({ type: 'toast', text: 'Missed a loan payment', mood: 'bad' });
  } else if (wasBehind && !isBehind(s)) log(s, 'Loan payments are caught up.', 'good');
}
