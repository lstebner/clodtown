import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { DAY, FORMS, Game, SAVE_VERSION, createState, index, quality, seedFrom, statusOf } from '../src/sim';
import { botTurn } from '../scripts/bot';
import { aboutTown, backUp, checkFile, fileName, forgetTown, freeSlot, hurry, keepTown, keptTowns, lastTown, loadTown, openSaves, readTown, refreshSaves, settled } from '../src/ui/saves';
import type { Box } from '../src/ui/box';

let kept: Map<string, string>, full = false;
beforeEach(async () => {
  kept = new Map(); full = false;
  // A browser with nothing but the old place to keep things.
  await openSaves(() => Promise.reject(new Error('no box')));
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

describe('the box that towns are kept in', () => {
  let inside: Map<string, string>, slow: Promise<void> | null, tight: boolean;
  const box = (): Box => ({
    all: async () => [...inside], get: async (k) => inside.get(k), drop: async (k) => { await slow; inside.delete(k); },
    put: async (k, t) => { await slow; if (tight) throw new Error('QuotaExceededError'); inside.set(k, t); },
  });
  const start = (looking = false) => openSaves(async () => box(), looking), names = () => keptTowns().map((k) => k?.about?.town);
  /** Holds up everything on its way into the box until the function it gives back is called. */
  const hold = () => { let go!: () => void; slow = new Promise((r) => { go = () => { slow = null; r(); }; }); return go; };
  beforeEach(() => { inside = new Map(); slow = null; tight = false; });

  it('takes in towns from the old place, backups too, and clears it only once they are safe', async () => {
    const a = town('A'), c = town('C'); kept.set('modtown-save', a); kept.set('modtown-save-3', c); kept.set('modtown-backup', 'old A'); kept.set('modtown-slots', '{"last":3,"played":{"1":5,"3":9}}');
    await start();
    expect(names()).toEqual(['A', undefined, 'C']); expect(lastTown()).toBe(3); expect(readTown(1)).toBe(a);
    expect([...inside]).toEqual(expect.arrayContaining([['modtown-save', a], ['modtown-save-3', c], ['modtown-backup', 'old A']]));
    expect([...kept.keys()]).toEqual(['modtown-slots']);
    await start(); expect(names()).toEqual(['A', undefined, 'C']);
  });
  it('leaves them where they were if there is no room for them, and still opens them', async () => {
    const a = town('A'); kept.set('modtown-save', a); tight = true;
    await start(); expect(names()[0]).toBe('A'); expect(kept.get('modtown-save')).toBe(a); expect(inside.size).toBe(0);
  });
  it('never lets a town from the old place take the place of another', async () => {
    const a = town('A'), b = town('B', 2); inside.set('modtown-save', a); kept.set('modtown-save', b);
    await start(); expect(names()).toEqual(['A', 'B', undefined]); expect(kept.has('modtown-save')).toBe(false);
    for (const [n, name] of [[2, 'X'], [3, 'Y']] as const) inside.set(`modtown-save-${n}`, town(name)); kept.set('modtown-save', b);
    await start(); expect(names()).toEqual(['A', 'X', 'Y']); expect(kept.get('modtown-save')).toBe(b);
  });
  it('only looks when it is the manual asking', async () => {
    const a = town('A'), b = town('B'); kept.set('modtown-save', a); inside.set('modtown-save-2', b); kept.set('modtown-late', `3 99 ${town('C')}`); const was = new Map(kept);
    await start(true); expect(names()).toEqual(['A', 'B', 'C']); expect(kept).toEqual(was); expect(inside.size).toBe(1);
  });
  it('remembers a town at once, and keeps only the newest of those still waiting', async () => {
    await start(); const go = hold(), a = town('A');
    keepTown(1, a); keepTown(1, town('A2')); keepTown(1, town('A3')); keepTown(2, town('B'));
    expect(names()).toEqual(['A3', 'B', undefined]); expect(lastTown()).toBe(2); expect(inside.size).toBe(0); expect(kept.has('modtown-slots')).toBe(false);
    go(); expect(await settled()).toBe(true); expect(inside.get('modtown-save')).toBe(readTown(1)); expect(JSON.parse(kept.get('modtown-slots')!).last).toBe(2);
    await start(); expect(names()).toEqual(['A3', 'B', undefined]);
  });
  it('loses nothing when the page closes before a town has got there', async () => {
    await start(); keepTown(1, town('A')); await settled();
    hold(); keepTown(1, town('A later')); hurry(); slow = null;
    // The page is gone, and with it everything that had not been put away.
    await start(); expect(names()[0]).toBe('A later'); expect(inside.get('modtown-save')).toBe(readTown(1)); expect(kept.has('modtown-late')).toBe(false);
  });
  it('forgets that copy once the town is safe, and never goes back to an older one', async () => {
    await start(); const go = hold(); keepTown(1, town('A')); hurry(); expect(kept.has('modtown-late')).toBe(true);
    go(); await settled(); expect(kept.has('modtown-late')).toBe(false);
    kept.set('modtown-late', `1 5 ${town('Ancient')}`); await start(); expect(names()[0]).toBe('A');
  });
  it('does not bring back a town that was deleted', async () => {
    await start(); const go = hold(); keepTown(1, town('A')); hurry(); forgetTown(1); go(); await settled();
    await start(); expect(names()).toEqual([undefined, undefined, undefined]); expect(inside.size).toBe(0); expect(freeSlot()).toBe(1);
  });
  it('says so when there is no room in either place, and recovers', async () => {
    await start(); tight = full = true; keepTown(1, town('A')); expect(await settled()).toBe(false); expect(keepTown(1, town('A'))).toBe(false); await settled();
    tight = full = false; keepTown(1, town('A')); expect(await settled()).toBe(true); expect(keepTown(1, town('A'))).toBe(true); await settled();
  });
  it('falls back on the old place for one town when the box is full', async () => {
    await start(); tight = true; keepTown(2, town('B')); expect(await settled()).toBe(true); expect(kept.has('modtown-late')).toBe(true);
    tight = false; await start(); expect(names()[1]).toBe('B'); expect(inside.has('modtown-save-2')).toBe(true);
  });
  it('notices what another tab has done, but not over something just saved here', async () => {
    await start(); keepTown(1, town('A')); await settled(); inside.set('modtown-save-2', town('B')); inside.delete('modtown-save');
    await refreshSaves(); expect(names()).toEqual([undefined, 'B', undefined]);
  });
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
  }, 20000);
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
