import { DAY, Game, createState, index, statusOf } from '../src/sim';
import { botTurn } from './bot';
const days = Number(process.argv[2] ?? 40);
for (const seed of process.argv[3] ? [Number(process.argv[3])] : [1, 2, 3]) {
  const g = new Game(createState(seed, 'Modtown', process.argv.includes('settled') ? 'settled' : 'fresh')), t0 = Date.now();
  console.log(`\nseed ${seed}\nday  cash   in   out  pop  vis rating blocks goal`);
  for (let m = 1; m <= days * DAY; m++) {
    g.step(); if (m % 60 === 0) botTurn(g, !process.argv.includes('noup'));
    const d = m / DAY, s = g.state, h = s.history.at(-1);
    if (Number.isInteger(d) && (d < 6 || d % 5 === 0)) {
      const res = Object.values(s.people).filter((p) => p.kind === 'resident');
      console.log([d, Math.round(s.cash), h?.in, h?.out, res.length, s.stats.visitors, s.rating.toFixed(0), Object.keys(s.structures).length, s.goalsDone.length, `people:${Object.keys(s.people).length} up:${s.stats.upgrades} dist:${s.districts.length} LEVEL:${s.level} owe:${s.loans.reduce((n, l) => n + l.left, 0)} jobs:${s.jobs.length} happy:${(res.reduce((a, p) => a + p.happiness, 0) / res.length).toFixed(0)} sat:${s.visitorSat.toFixed(0)} wallet:${(res.reduce((a, p) => a + p.wallet, 0) / res.length).toFixed(0)} exp:${s.stats.exports} deliv:${s.stats.deliveries} unemp:${res.filter((p) => !p.job).length}`].map((v) => String(v).padStart(5)).join(' '));
    }
  }
  if (seed === 1) {
    for (const x of index(g.state).structures) console.log(x.name.padEnd(20), 'yesterday', String(Math.round(x.last.in - x.last.out + x.last.goods)).padStart(5), 'total', String(Math.round(x.total)).padStart(6), statusOf(g.state, x).long);
    console.log(Object.values(g.state.buzz).sort((a, b) => b.n - a.n).slice(0, 10).map((b) => `${b.n.toFixed(0)} ${b.text}`));
  }
  console.log(Date.now() - t0, 'ms');
}
