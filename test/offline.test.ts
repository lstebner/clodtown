import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { GAME } from '../src/ui/brand';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { name: string; short_name: string; display: string; icons: { src: string; sizes: string }[] };

describe('the game as an app', () => {
  it('goes by the same name everywhere, and has all its icons', () => {
    expect(manifest.name).toBe(GAME.name);
    expect(readFileSync('index.html', 'utf8')).toContain(`<title>${GAME.name}</title>`);
    // Under an icon there is no room to waste on a colon.
    const label = GAME.name.replace(':', '');
    expect(manifest.short_name).toBe(label);
    expect(readFileSync('index.html', 'utf8')).toContain(`name="apple-mobile-web-app-title" content="${label}"`);
    expect(manifest.display).toBe('fullscreen');
    // It leaves an empty strip at the foot of an iPhone.
    expect(readFileSync('index.html', 'utf8')).not.toContain('black-translucent');
    for (const { src, sizes } of manifest.icons) {
      expect(existsSync(`public/${src}`), src).toBe(true);
      const png = readFileSync(`public/${src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
    }
    expect(existsSync('public/icons/apple-180.png')).toBe(true);
  });
});

/** The service worker, with a stand-in for the browser around it. */
function worker(version: string, stores: Map<string, Map<string, Response>>, online: (url: string) => Response) {
  const scope = 'https://town.test/play/', on: Record<string, (e: unknown) => void> = {}, full = (u: string) => new URL(u, scope).href;
  const self = { registration: { scope }, clients: { claim: async () => {} }, skipWaiting: () => {}, addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; } };
  const caches = {
    open: async (k: string) => { const m = stores.get(k) ?? new Map<string, Response>(); stores.set(k, m); return { put: async (u: string, r: Response) => { m.set(full(u), r); }, match: async (u: string) => m.get(full(u))?.clone() }; },
    keys: async () => [...stores.keys()], delete: async (k: string) => stores.delete(k),
  };
  runInNewContext(readFileSync('src/sw.js', 'utf8').replace('__VERSION__', `'${version}'`).replace('__FILES__', `['index.html', 'manual.html']`), { self, caches, Response, URL, fetch: async (q: string | { url: string }) => online(full(typeof q === 'string' ? q : q.url)) });
  const run = async (k: string) => { let wait: unknown; on[k]({ waitUntil: (p: unknown) => { wait = p; } }); await wait; };
  const get = async (path: string, method = 'GET') => { let got: Promise<Response> | undefined; on.fetch({ request: { url: full(path), method }, respondWith: (p: Promise<Response>) => { got = p; } }); return got && (await got).text(); };
  return { run, get };
}
describe('playing with no connection', () => {
  const gone = () => { throw new Error('no connection'); };
  it('opens the game and the manual from the copy it kept', async () => {
    let up = true;
    const w = worker('a', new Map(), (u) => (up ? new Response(`from ${u}`) : gone()));
    await w.run('install'); await w.run('activate'); up = false;
    for (const path of ['./', './?from=home', 'index.html', './#x']) expect(await w.get(path)).toBe('from https://town.test/play/index.html');
    expect(await w.get('manual.html#contents')).toBe('from https://town.test/play/manual.html');
    await expect(w.get('elsewhere.html')).rejects.toThrow('no connection');
    // Other games on the same site are none of its business.
    expect(await w.get('https://town.test/other/')).toBeUndefined();
  });
  it('keeps the old version until the new one is whole and in use', async () => {
    const stores = new Map<string, Map<string, Response>>([['someone-else', new Map()]]), old = worker('a', stores, () => new Response('old'));
    await old.run('install'); await old.run('activate');
    await expect(worker('b', stores, (u) => (u.endsWith('manual.html') ? new Response('', { status: 404 }) : new Response('new'))).run('install')).rejects.toThrow('404');
    expect(await old.get('./')).toBe('old');
    const next = worker('b', stores, () => new Response('new'));
    await next.run('install'); expect(await old.get('./')).toBe('old');
    await next.run('activate'); expect(await next.get('./')).toBe('new');
    expect([...stores.keys()]).toEqual(['someone-else', 'modtown-files-b']);
  });
});
