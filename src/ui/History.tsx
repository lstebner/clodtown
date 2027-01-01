import { useState } from 'preact/hooks';
import { calendar, dayOf, index, DAY, type Day } from '../sim';
import { money } from './bits';
import { set, ui } from './store';

const RANGES: [number, string][] = [[14, '14 days'], [48, '1 year'], [Infinity, 'All']];
const MOST = 60;
const date = (day: number) => { const c = calendar(day * DAY); return `${c.month.slice(0, 3)} ${c.day}, year ${c.year}`; };
const short = (n: number) => { const a = Math.abs(n), t = a >= 1e6 ? `${+(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `${Math.round(a / 1e3)}k` : a >= 1e3 ? `${+(a / 1e3).toFixed(1)}k` : `${Math.round(a)}`; return (n < 0 ? '-' : '') + t; };
/** Long histories are averaged into at most MOST points, so a chart stays readable. */
function condense(days: Day[]): (Day & { from: number })[] {
  const size = Math.ceil(days.length / MOST), out = [];
  for (let i = 0; i < days.length; i += size) {
    const part = days.slice(i, i + size), mean = (f: (d: Day) => number) => part.reduce((n, d) => n + f(d), 0) / part.length;
    out.push({ from: part[0].day, day: part[part.length - 1].day, in: mean((d) => d.in), out: mean((d) => d.out), pop: Math.round(mean((d) => d.pop)), cash: mean((d) => d.cash) });
  }
  return out;
}
/** A round number at or above n, for the top of the scale. */
function ceiling(n: number) { const p = 10 ** Math.floor(Math.log10(Math.max(1, n))); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= n)!; }

interface Series { name: string; cls: string; get: (d: Day) => number }
const W = 440, H = 130, L = 40, R = 8, T = 8, B = 18;
function Chart({ title, days, series, unit }: { title: string; days: ReturnType<typeof condense>; series: Series[]; unit: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = ceiling(Math.max(...days.flatMap((d) => series.map((q) => q.get(d)))));
  const x = (i: number) => L + (i / Math.max(1, days.length - 1)) * (W - L - R), y = (v: number) => T + (1 - v / top) * (H - T - B);
  const find = (e: PointerEvent) => {
    const q = (e.currentTarget as Element).getBoundingClientRect(), px = ((e.clientX - q.left) / q.width) * W;
    setAt(Math.max(0, Math.min(days.length - 1, Math.round(((px - L) / (W - L - R)) * (days.length - 1)))));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (step) { e.preventDefault(); setAt(Math.max(0, Math.min(days.length - 1, (at ?? days.length - 1) + step))); }
  };
  const last = days[days.length - 1], d = days[at ?? days.length - 1];
  const span = (q: typeof last) => (q.from === q.day ? date(q.day) : `${date(q.from)} to ${date(q.day)}, daily average`);
  return <figure class="plot">
    <figcaption><b>{title}</b><span class="legend">{series.map((q) => <span key={q.name}><i class={q.cls} />{series.length > 1 && `${q.name} `}<b>{unit(q.get(d))}</b></span>)}</span></figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={`${title}. ${span(d)}: ${series.map((q) => `${q.name} ${unit(q.get(d))}`).join(', ')}`}
      onPointerMove={find} onPointerDown={find} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
      {[0, 0.5, 1].map((k) => <g key={k}><line class="grid" x1={L} x2={W - R} y1={y(top * k)} y2={y(top * k)} /><text x={L - 5} y={y(top * k) + 3.5} text-anchor="end">{short(top * k)}</text></g>)}
      <text x={L} y={H - 4}>{date(days[0].from)}</text><text x={W - R} y={H - 4} text-anchor="end">{date(last.day)}</text>
      {at !== null && <line class="hair" x1={x(at)} x2={x(at)} y1={T} y2={H - B} />}
      {series.map((q) => <polyline key={q.name} class={q.cls} points={days.map((p, i) => `${x(i)},${y(q.get(p))}`).join(' ')} />)}
      {at !== null && series.map((q) => <circle key={q.name} class={q.cls} cx={x(at)} cy={y(q.get(d))} r="4" />)}
    </svg>
    <p class="hint">{at === null && d.from === d.day ? `${date(d.day)}, the last full day` : span(d)}</p>
  </figure>;
}

export function History() {
  const s = ui.game.state, [range, setRange] = useState(14), days = condense(s.history.slice(range === Infinity ? 0 : -range));
  const pop = index(s).people.filter((p) => p.kind === 'resident').length, age = dayOf(s.time), best = index(s).structures.reduce<(typeof s.structures)[number] | null>((a, x) => (x.total > (a?.total ?? 0) ? x : a), null);
  const since = (day: number) => (day > 0 ? <small class="each"> since {date(day)}</small> : null);
  const n = (v: number) => Math.round(v).toLocaleString('en-US');
  const Row = ({ label, value, note }: { label: string; value: string; note?: preact.ComponentChildren }) => <div class="row"><span>{label}{note}</span><em>{value}</em></div>;
  return <>
    <section class="stats">
      <Row label="Town age" value={`${n(age)} ${age === 1 ? 'day' : 'days'}`} />
      <Row label="Population" value={`${n(pop)}, most ever ${n(Math.max(pop, s.peakPop))}`} />
      <Row label="Profit" value={money(s.stats.earned - s.stats.spent)} note={since(s.counted.cash)} />
      <Row label="Money earned" value={money(s.stats.earned)} note={since(s.counted.cash)} />
      <Row label="Money spent" value={money(s.stats.spent)} note={since(s.counted.cash)} />
      <Row label="Best day" value={s.best ? `${date(s.best.day)}, ${money(s.best.net)} profit` : 'None yet'} />
      {best && <Row label="Top earner" value={`${best.name}, ${money(best.total)}`} />}
      <Row label="Goods exported" value={`${n(s.stats.goods)} items`} note={since(s.counted.goods)} />
      <Row label="Export income" value={money(s.stats.exports)} />
      <Row label="Visitors" value={n(s.stats.visitors)} />
      <Row label="Harvests" value={n(s.stats.harvests)} />
      <Row label="Deliveries" value={n(s.stats.deliveries)} />
    </section>
    {days.length < 2 ? <p class="hint">Charts start after two full days.</p> : <>
      <div class="seg range" role="group" aria-label="Time shown">{RANGES.map(([v, l]) => <button key={l} aria-pressed={range === v} onClick={() => setRange(v)}>{l}</button>)}</div>
      <Chart title="Money each day" days={days} unit={money} series={[{ name: 'In', cls: 's1', get: (d) => d.in }, { name: 'Out', cls: 's2', get: (d) => d.out }]} />
      <Chart title="Population" days={days} unit={n} series={[{ name: 'Residents', cls: 's1', get: (d) => d.pop }]} />
      <details><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Day</th><th>In</th><th>Out</th><th>Residents</th></tr></thead>
        <tbody>{[...days].reverse().map((d) => <tr key={d.day}><td>{date(d.day)}</td><td>{money(d.in)}</td><td>{money(d.out)}</td><td>{d.pop}</td></tr>)}</tbody></table></div></details>
      <p class="hint">Building and upgrading count as money out.</p>
    </>}
    <div class="foot"><button class="main" onClick={() => set({ dialog: null })}>Done</button></div>
  </>;
}
