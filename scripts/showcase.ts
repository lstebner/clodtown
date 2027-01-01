/** Makes the town that plays behind the title screen for anyone who hasn't got one yet. It is an ordinary save, so old ones keep working. To make a new one: npm run showcase. */
import { writeFileSync } from 'node:fs';
import { DAY, Game, calendar, createState, index } from '../src/sim';
import { botTurn } from './bot';

/** When to look at each town: late morning, while everyone is out and everything is green. Later ones are bigger, and take longer to load. */
const HOUR = 10.5 * 60, FROM = 20, TO = 24;
let best: { json: string; score: number; about: string } | null = null;
for (const seed of process.argv.slice(2).map(Number).concat(process.argv.length > 2 ? [] : [1, 4, 6])) {
  const g = new Game(createState(seed, 'Modtown', 'fresh'));
  for (let m = 1; m <= TO * DAY; m++) {
    g.step(); if (m % 60 === 0) botTurn(g);
    const s = g.state;
    if (s.time % DAY !== HOUR || s.time < FROM * DAY || s.weather !== 'clear' || !['spring', 'summer'].includes(calendar(s.time).season)) continue;
    const all = index(s), out = all.people.filter((p) => p.at === null && p.doing !== 'drive').length, kinds = new Set(all.structures.map((x) => x.def)).size, same = ['warehouse', 'apartment'].reduce((n, d) => n + Math.max(0, all.structures.filter((x) => x.def === d).length - 3), 0), bad = all.structures.filter((x) => x.fire > 0 || x.ruined).length;
    // Busy streets and plenty of different places, in one compact district.
    const score = out + kinds * 4 - same * 5 + (s.ideas?.made.length ?? 0) * 5 - bad * 50 - (s.districts.length - 1) * 30, about = `seed ${seed}, day ${Math.floor(s.time / DAY)}, ${calendar(s.time).season}: ${all.structures.length} buildings of ${kinds} kinds, ${all.people.length} people, ${out} out, ${s.ideas?.made.length ?? 0} inventions`;
    if (!best || score > best.score) best = { json: g.save(), score, about };
  }
}
if (!best) throw new Error('None of those towns had a clear summer morning. Try other seeds.');
writeFileSync('src/ui/showcase.json', best.json);
console.log(`${best.about}. ${Math.round(best.json.length / 1024)} KB`);
