/**
 * Keeps a copy of the whole game in the browser, so that it opens and plays with no connection. The build fills in the version and the list of files below, and puts
 * this next to index.html (see vite.config.ts). Nothing here runs during `npm run dev`.
 * A new version is fetched in full, then waits until the player asks for it or every window is closed, so a game in progress never loses its files.
 */
const KEPT = 'modtown-files-', CACHE = KEPT + __VERSION__, FILES = __FILES__;

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map(async (f) => {
  const r = await fetch(f, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  // Some hosts send index.html on to another address, and a browser won't open a page from a copy that says so.
  await c.put(f, r.redirected ? new Response(r.body, { headers: r.headers }) : r);
})))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(KEPT) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const q = e.request, { scope } = self.registration, [address] = q.url.split(/[?#]/);
  if (q.method !== 'GET' || !address.startsWith(scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(address === scope ? 'index.html' : address, { ignoreVary: true })).then((r) => r ?? fetch(q)));
});
