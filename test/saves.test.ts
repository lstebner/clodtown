import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { DAY, FORMS, Game, SAVE_VERSION, createState, index, quality, seedFrom, statusOf } from '../src/sim';
import { botTurn } from '../scripts/bot';
import { aboutTown, backUp, checkFile, fileName, forgetTown, freeSlot, keepTown, keptTowns, lastTown, loadTown, readTown } from '../src/ui/saves';

let kept: Map<string, string>, full = false;
beforeEach(() => {
  kept = new Map(); full = false;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => { kept.delete(k); },
    setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); kept.set(k, v); },
  };
});
const town = (name: string, seed = 1) => new Game(createState(seed, name, 'fresh')).save();

describe('save slots', () => {
  it('finds a town from before there were slots, exactly where it was', () => {
    const json = town('Oldtown'); kept.set('modtown-save', json);
    expect(keptTowns().map((k) => k?.about?.town)).toEqual(['Oldtown', undefined, undefined]);
    expect(lastTown()).toBe(1); expect(freeSlot()).toBe(2); expect(readTown(1)).toBe(json);
  });
  it('keeps three towns apart, and remembers which was played last', () => {
    keepTown(1, town('A')); keepTown(2, town('B')); keepTown(3, town('C')); keepTown(2, town('B2'));
    expect(keptTowns().map((k) => k?.about?.town)).toEqual(['A', 'B2', 'C']);
    expect(lastTown()).toBe(2); expect(freeSlot()).toBeNull();
  });
  it('deletes only the town it is asked to, with its backup', () => {
    keepTown(1, town('A')); keepTown(2, town('B')); kept.set('modtown-backup-2', 'old'); forgetTown(2);
    expect(readTown(2)).toBeNull(); expect(kept.has('modtown-backup-2')).toBe(false);
    expect(loadTown(1)?.state.town).toBe('A'); expect(lastTown()).toBe(1); expect(freeSlot()).toBe(2);
  });
  it('never offers or overwrites a save it cannot open', () => {
    kept.set('modtown-save', '{broken'); keepTown(2, town('B')); forgetTown(2);
    expect(keptTowns()[0]).toMatchObject({ slot: 1, about: undefined }); expect(lastTown()).toBeNull(); expect(freeSlot()).toBe(2); expect(readTown(1)).toBe('{broken');
  });
  it('gives out copies, so a town playing behind the menu changes nothing', () => {
    keepTown(1, town('A')); const before = readTown(1); loadTown(1)!.step(500);
    expect(readTown(1)).toBe(before);
  });
  it('backs up only saves from another version', () => {
    keepTown(1, town('A')); backUp(1); expect(kept.has('modtown-backup')).toBe(false);
    const old = town('A').replace(`{"version":${SAVE_VERSION},`, '{"version":9,'); kept.set('modtown-save', old); backUp(1); expect(kept.get('modtown-backup')).toBe(old);
  });
  it('says so when there is no room', () => { full = true; expect(keepTown(1, town('A'))).toBe(false); expect(lastTown()).toBeNull(); });
});

describe('town files', () => {
  it('takes back what it gave out', () => {
    const json = town('Pie & Mash'), got = checkFile(json);
    expect(got).toMatchObject({ json, about: { town: 'Pie & Mash' } }); expect(fileName(aboutTown(Game.load(json)!.state))).toBe('pie-mash-level-1.modtown.json');
  });
  it('turns away anything else', () => {
    const s = JSON.parse(town('A'));
    for (const bad of ['', 'hello', 'null', '[]', '{"version":"10"}', JSON.stringify({ ...s, people: null }), JSON.stringify({ ...s, cash: 'lots' }), JSON.stringify({ ...s, market: undefined, structures: { 5: {} } })]) expect(checkFile(bad), bad.slice(0, 40)).toHaveProperty('error');
    expect(checkFile(JSON.stringify({ ...s, version: SAVE_VERSION + 1 }))).toEqual({ error: expect.stringContaining('newer') });
  });
});

describe('seeds', () => {
  it('reads numbers as they are, and turns words into the same number every time', () => {
    expect(seedFrom(' 42 ')).toBe(42); expect(seedFrom('0')).toBe(0); expect(seedFrom('  ')).toBeNull();
    expect(seedFrom('Pickle Juice')).toBe(seedFrom(' pickle juice ')); expect(seedFrom('pickle')).not.toBe(seedFrom('juice'));
    for (const t of ['a', '-5', '3.14', '99999999999999', 'ünïcödé 🏡']) { const n = seedFrom(t)!; expect(Number.isInteger(n) && n >= 0 && n < 2 ** 31, t).toBe(true); expect(seedFrom(String(n))).toBe(n); }
  });
  it('makes the same town from the same seed', () => {
    const play = (seed: number) => { const g = new Game(createState(seed, 'Same', 'fresh')); for (let m = 1; m <= 4 * DAY; m++) { g.step(); if (m % 60 === 0) botTurn(g); } return g.save(); };
    expect(play(seedFrom('pickles')!)).toBe(play(seedFrom('Pickles')!)); expect(play(1)).not.toBe(play(2));
  });
  it('leaves nothing about inventions to any other kind of luck', () => {
    // A town where people have already had ideas, lived twice over.
    const json = readFileSync('src/ui/showcase.json', 'utf8'), live = () => { const g = Game.load(json)!; g.step(3 * DAY); return g; }, a = live();
    expect(a.state.ideas!.made.length).toBeGreaterThan(0); expect(live().save()).toBe(a.save());
  });
  it('gives each seed its own tastes', () => {
    const taste = (seed: number) => ([['strawberry', 'apple'], ['carrot', 'agave'], ['melon', 'saffron']] as const).map((g) => quality(seed, FORMS[0].id, [...g])).join();
    expect(taste(7)).toBe(taste(7)); expect(new Set([1, 2, 3, 4, 5].map(taste)).size).toBe(5);
  });
});

it('the town behind the title screen still loads and runs', () => {
  const g = Game.load(readFileSync('src/ui/showcase.json', 'utf8'))!;
  expect(index(g.state).structures.length).toBeGreaterThan(30);
  g.step(DAY); for (const x of index(g.state).structures) statusOf(g.state, x);
});
