/** Somewhere in the browser with room for whole worlds: a box of texts, each under a name. This is the only file that knows about IndexedDB. */
export interface Box {
  all(): Promise<[string, string][]>;
  get(key: string): Promise<string | undefined>;
  /** Done only once the browser has really kept it. */
  put(key: string, text: string): Promise<void>;
  drop(key: string): Promise<void>;
}
const NAME = 'modtown', SHELF = 'saves', PATIENCE = 4000;

const open = () => new Promise<IDBDatabase>((yes, no) => {
  // Some browsers have been known to say nothing at all.
  const late = setTimeout(() => no(new Error('The browser did not answer.')), PATIENCE), q = indexedDB.open(NAME, 1);
  q.onupgradeneeded = () => { q.result.createObjectStore(SHELF); };
  q.onsuccess = () => { clearTimeout(late); q.result.onversionchange = () => q.result.close(); yes(q.result); };
  q.onerror = q.onblocked = () => { clearTimeout(late); no(q.error ?? new Error('The browser would not open it.')); };
});

/** Fails if the browser has no such thing, or won't allow it. */
export async function openBox(): Promise<Box> {
  let db = await open();
  const once = <R>(mode: IDBTransactionMode, ask: (shelf: IDBObjectStore) => IDBRequest<R>) => new Promise<R>((yes, no) => {
    const t = db.transaction(SHELF, mode), q = ask(t.objectStore(SHELF));
    t.oncomplete = () => yes(q.result); t.onabort = t.onerror = () => no(t.error ?? q.error ?? new Error('It was not kept.'));
  });
  // iPhones sometimes cut the connection while the game is in the background, so it gets one more try with a new one.
  const ask = <R>(mode: IDBTransactionMode, what: (shelf: IDBObjectStore) => IDBRequest<R>) => once(mode, what).catch(async (e: unknown) => {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw e;
    try { db.close(); } catch { /* it was closed already */ }
    db = await open(); return once(mode, what);
  });
  const get = (key: string) => ask('readonly', (s) => s.get(key) as IDBRequest<string | undefined>);
  return {
    get,
    async all() {
      const out: [string, string][] = [];
      for (const key of await ask('readonly', (s) => s.getAllKeys())) { const text = await get(String(key)); if (text !== undefined) out.push([String(key), text]); }
      return out;
    },
    put: async (key, text) => { await ask('readwrite', (s) => s.put(text, key)); },
    drop: async (key) => { await ask('readwrite', (s) => s.delete(key)); },
  };
}
