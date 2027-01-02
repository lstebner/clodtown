import { describe, expect, it } from 'vitest';
import { DAY, Game, createState, isDaytime, rainbowNow, seasonOf, type GameState } from '../src/sim';
import { updateTown } from '../src/sim/town';

/** Only the town's own step, so that years of weather go by quickly. */
function years(seed: number, n: number, each: (s: GameState, said: string[]) => void) {
  const s = new Game(createState(seed)).state, said: string[] = [];
  for (let i = 0; i < n * DAY; i++) { s.time++; updateTown(s, (e) => { if (e.type === 'toast') said.push(e.text); }); each(s, said); }
  return said;
}

describe('weather', () => {
  it('is foggy now and then in spring and autumn, and never otherwise', () => {
    const foggy: Record<string, number> = { spring: 0, summer: 0, autumn: 0, winter: 0 }; let was = '';
    years(3, 120, (s) => { if (s.weather === 'fog' && was !== 'fog') foggy[seasonOf(s.time)]++; was = s.weather; });
    expect(foggy.spring).toBeGreaterThan(2); expect(foggy.autumn).toBeGreaterThan(2); expect(foggy.summer + foggy.winter).toBe(0);
  }, 30000);
  it('brings a rainbow when the sun comes out after rain, and sometimes two', () => {
    let wetAt = -1e9, now: number | null = null, single = 0, double = 0;
    const said = years(5, 240, (s) => {
      if (s.weather === 'rain' || s.weather === 'storm') wetAt = s.time;
      const q = rainbowNow(s);
      if (q) { expect(s.weather).toBe('clear'); expect(isDaytime(s.time)).toBe(true); expect(s.time - wetAt).toBeLessThan(2 * DAY); if (now !== q.from) q.double ? double++ : single++; }
      now = q?.from ?? null;
    });
    expect(single).toBeGreaterThan(5); expect(double).toBeGreaterThan(0); expect(single).toBeGreaterThan(double * 2);
    expect(said.filter((t) => t.includes('double rainbow')).length).toBe(double);
  }, 30000);
});

it('turns ducks in an older save into the cow', () => {
  const s = JSON.parse(new Game(createState(1)).save()); s.version = 11;
  s.scenes = [{ id: 9001, kind: 'ducks', pos: { x: 3, y: 3 }, trip: null, until: s.time + 90 }];
  expect(Game.load(JSON.stringify(s))!.state.scenes[0].kind).toBe('cow');
});
