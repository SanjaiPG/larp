// What the news code needs from its surroundings, in a browser: feeds come through the helper, and news is kept in IndexedDB.
const db = new Promise((done, fail) => { const r = indexedDB.open('larp', 1); r.onupgradeneeded = () => r.result.createObjectStore('kept'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
db.catch(() => {}); // private windows may refuse; larp then works without a memory
const run = async (mode, act) => { const box = (await db).transaction('kept', mode).objectStore('kept'); return new Promise((done, fail) => { const r = act(box); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); }); };
export const read = async () => (await run('readonly', b => b.get('news'))) ?? {};
export const write = store => run('readwrite', b => b.put(store, 'news'));
export const ask = (url, signal) => fetch('/feed?u=' + encodeURIComponent(url), { signal });
export const GOOGLE = false;
export const PACE = 2000;
