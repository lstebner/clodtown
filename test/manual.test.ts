import { readFileSync, readdirSync } from 'node:fs';
import type { ComponentChildren, VNode } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGNS, CARDS, COMBOS, CROPS, FAIRS, GOODS, MILESTONES, STRUCTURE_LIST } from '../src/sim';

// Pages are plain functions, so all it takes to read one is hooks that do nothing.
vi.mock('preact/hooks', () => ({ useState: (v: unknown) => [typeof v === 'function' ? (v as () => unknown)() : v, () => {}], useEffect: () => {}, useLayoutEffect: () => {}, useRef: (v: unknown) => ({ current: v }), useId: () => 'id', useMemo: (f: () => unknown) => f() }));
import { PAGES } from '../src/manual/book';
import { breakAll, knowledge, knowsCrop, sealAll } from '../src/manual/seals';

const links = new Set<string>();
function read(v: ComponentChildren): string {
  if (v === null || v === undefined || typeof v === 'boolean') return '';
  if (Array.isArray(v)) return v.map(read).join(' ');
  if (typeof v !== 'object') return String(v);
  const { type, props } = v as VNode<{ href?: string; children?: ComponentChildren; alt?: string }>;
  if (typeof type === 'function') return read((type as (p: unknown) => ComponentChildren)(props));
  if (props.href?.startsWith('#')) links.add(props.href.slice(1));
  return `${props.alt ?? ''} ${read(props.children)}`;
}
/** The whole booklet, as somebody with no towns would see it. */
const readAll = (open: boolean) => PAGES.map((p) => (!open && p.when && !p.when(knowledge()) ? '' : read(p.body()))).join('\n');
const says = (text: string, name: string) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);

describe('the manual', () => {
  afterEach(sealAll);

  it('never touches the town being played', () => {
    const fine = /^\.\.\/(sim|ui\/(app|brand|Cow|Logo|goods|dishes|notables|icons|theme|decks|saves|box|paper-kit|paper-models))$/;
    for (const f of readdirSync('src/manual')) {
      if (!/\.tsx?$/.test(f)) continue;
      for (const [, path] of readFileSync(`src/manual/${f}`, 'utf8').matchAll(/from '(\.\.\/[^']+)'/g)) expect(path, f).toMatch(fine);
    }
    for (const f of ['app.ts', 'brand.ts', 'Cow.tsx', 'FarmhandLogo.tsx', 'Logo.tsx', 'goods.tsx', 'dishes.tsx', 'notables.tsx', 'icons.tsx', 'theme.ts', 'decks.ts', 'saves.ts', 'box.ts', 'paper-kit.ts', 'paper-models.ts']) expect(readFileSync(`src/ui/${f}`, 'utf8'), f).not.toMatch(/from '\.\/(store|bits|Map|Paper|paper-scene)'/);
  });

  it('folds like a real booklet, and every link in it goes somewhere', () => {
    expect(PAGES.length % 4).toBe(0);
    const ids = PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    links.clear(); breakAll(); readAll(true);
    expect(links.size).toBeGreaterThan(20);
    for (const id of links) expect(ids).toContain(id);
  });

  it('covers everything there is in the game', () => {
    breakAll();
    const text = readAll(true), all = [...STRUCTURE_LIST.filter((d) => d.id !== 'camp').map((d) => d.name), ...COMBOS.map((c) => c.name), ...CARDS.map((c) => c.name), ...CAMPAIGNS.map((c) => c.name), ...MILESTONES.map((m) => m.text), ...Object.values(FAIRS).map((f) => f.name), ...Object.keys(CROPS).map((g) => GOODS[g as keyof typeof GOODS].name)];
    expect(all.filter((name) => !says(text, name))).toEqual([]);
    expect(text).not.toMatch(/undefined|NaN|\[object/);
    // The guide is only there in a town that starts from scratch.
    for (const name of ['Apartments', 'Farm', 'Warehouse', "Farmer's Stand"]) expect(says(read(PAGES.find((p) => p.id === 'first')!.body()), name), name).toBe(true);
  });

  it("doesn't give away what a new player has yet to find", () => {
    const text = readAll(false), k = knowledge();
    const secret = [...STRUCTURE_LIST.filter((d) => !k.defs.has(d.id) && d.id !== 'camp').map((d) => d.name), ...COMBOS.map((c) => c.name), ...CARDS.filter((c) => c.person).map((c) => c.name), ...CAMPAIGNS.map((c) => c.name), ...Object.values(FAIRS).map((f) => f.name), ...Object.keys(CROPS).filter((g) => !knowsCrop(k, g as keyof typeof GOODS)).map((g) => GOODS[g as keyof typeof GOODS].name)];
    expect(secret.length).toBeGreaterThan(80);
    expect(secret.filter((name) => says(text, name))).toEqual([]);
  });
});
