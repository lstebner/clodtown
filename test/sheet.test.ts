import { afterEach, expect, it, vi } from 'vitest';
import { CROPS, HALVES } from '../src/sim';
import { SIGNS, makeSheet } from '../src/ui/paper-kit';
import { SHIRTS } from '../src/ui/theme';

afterEach(() => vi.unstubAllGlobals());

// There is no canvas here, so nothing is really drawn. Letters are measured a little wider than Overpass ever is, so if this fits, so does the real thing.
it('has room on the sheet for every cut-out, crop and sign', () => {
  let font = '';
  const g = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => (k === 'measureText' ? (text: string) => ({ width: text.length * parseInt(font.split(' ')[1]) * 0.8 }) : o[k] ?? (() => {})),
    set: (o, k: string, v) => { o[k] = v; if (k === 'font') font = v; return true; },
  });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }) });
  vi.stubGlobal('Path2D', class { constructor() { return new Proxy(this, { get: () => () => {} }); } });
  const { cells } = makeSheet(SHIRTS, Object.fromEntries(Object.entries(HALVES).map(([k, q]) => [k, q.twist.toUpperCase()])));
  for (const k of [...Object.keys(CROPS), ...Object.keys(SIGNS).map((q) => `sign-${q}`), ...Object.keys(HALVES).map((q) => `twist-${q}`)]) expect(cells[k], k).toBeTruthy();
  for (const [k, c] of Object.entries(cells)) { expect(c.v, k).toBeGreaterThanOrEqual(0); expect(c.u + c.w, k).toBeLessThanOrEqual(1); }
});
