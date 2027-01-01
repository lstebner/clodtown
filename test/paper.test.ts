import { NOTABLE_IDS, notablePieces } from '../src/ui/notables';
import { describe, expect, it } from 'vitest';
import { CARDS, STRUCTURE_LIST, type Farm, type Good } from '../src/sim';
import { Model, dice, type Sheet } from '../src/ui/paper-kit';
import { paintable } from '../src/ui/theme';
import { foldCow, foldCowHead, foldCowLeg, foldField, foldSite, foldStructure, foldVehicle, hasRecipe, rowsOf } from '../src/ui/paper-models';

// Drawing the real sheet of cut-outs needs a browser. Here every cut-out is a plain square.
const square = { u: 0, v: 0, w: 0.1, h: 0.1, ratio: 1 };
const sheet = { cells: new Proxy({}, { get: () => square }), people: { first: square, across: 1, stars: 2 } } as unknown as Sheet;
const fold = (make: (m: Model) => unknown) => { const m = new Model(sheet, dice(4)); make(m); return m.done(); };
/** Checks that a model is made of real numbers, and stays on its own block. */
function check(name: string, f: ReturnType<typeof fold>, mayBeEmpty = false) {
  if (!mayBeEmpty) expect(f.card ?? f.cut, name).toBeTruthy();
  for (const g of [f.card, f.cut]) if (g) {
    for (const a of Object.values(g.attributes)) expect([...a.array].every(Number.isFinite), `${name} has a broken number`).toBe(true);
    g.computeBoundingBox(); const b = g.boundingBox!;
    // The kerb is 3.85 from the middle. Leaves may hang over it, but not card.
    if (g === f.card) expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${name} sticks out over the road`).toBeLessThan(3.85);
    expect(b.min.y, `${name} goes underground`).toBeGreaterThan(-1);
  }
}

describe('papercraft', () => {
  it('has a recipe for every structure', () => {
    expect(STRUCTURE_LIST.filter((d) => !hasRecipe(d.id)).map((d) => d.id)).toEqual([]);
  });
  it('folds every structure at every level, inside its block', () => {
    for (const d of STRUCTURE_LIST) for (let level = 1; level <= (d.levels ?? 3); level++) for (const variant of d.fair ? [0, 1, 2, 3, 4] : [0, 1, 2]) check(`${d.id} ${level}`, fold((m) => foldStructure(m, d.id, level, variant)));
  });
  it('knows which parts of each structure can be painted', () => {
    for (const d of STRUCTURE_LIST) for (let level = 1; level <= (d.levels ?? 3); level++) {
      const m = new Model(sheet, dice(4)); foldStructure(m, d.id, level, 0);
      expect([...m.parts].sort(), `${d.id} ${level}`).toEqual(paintable({ def: d.id, level }).sort());
    }
  });
  it('paints walls and roofs, and leaves everything else alone', () => {
    const colours = (dye?: { wall?: string; trim?: string }) => { const m = new Model(sheet, dice(4), dye); foldStructure(m, 'diner', 1, 0); return [...m.done().card!.attributes.color.array]; };
    const plain = colours(), wall = colours({ wall: '#123456' }), both = colours({ wall: '#123456', trim: '#654321' }), differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
    expect(wall.length).toBe(plain.length);
    expect(differ(plain, wall)).toBeGreaterThan(0);
    expect(differ(plain, both)).toBeGreaterThan(differ(plain, wall));
    expect(differ(plain, both)).toBeLessThan(plain.length * 0.8);
  });
  it('folds something for a structure it has never heard of', () => {
    check('unknown', fold((m) => foldStructure(m, 'aquadome', 1, 0)));
  });
  it('folds every crop at every stage', () => {
    for (const d of STRUCTURE_LIST) for (const crop of d.crops ?? []) for (const phase of ['till', 'plant', 'grow', 'harvest'] as const) {
      const rows = rowsOf(d.id, { crop, phase, progress: 50 } as Farm);
      check(`${d.id} ${crop}`, fold((m) => foldField(m, d.id, crop as Good, rows)), phase === 'till');
    }
  });
  it('folds building sites and vehicles', () => {
    for (const stage of ['waiting', 'ready', 'working'] as const) check(stage, fold((m) => foldSite(m, stage, 6)));
    for (const kind of ['truck', 'garbage', 'fire', 'bus', 'train', 'plane', 'kart'] as const) check(kind, fold((m) => foldVehicle(m, kind)));
    check('cow', fold(foldCow)); check('cow head', fold(foldCowHead)); check('cow leg', fold((m) => foldCowLeg(m, '#ffffff')));
  });
});

it('every notable person has a look of their own, from the front and behind', () => {
  expect([...NOTABLE_IDS].sort()).toEqual(CARDS.filter((c) => c.person).map((c) => c.id).sort());
  for (const back of [false, true]) expect(new Set(NOTABLE_IDS.map((id) => JSON.stringify(notablePieces(id, back)))).size).toBe(NOTABLE_IDS.length);
});
