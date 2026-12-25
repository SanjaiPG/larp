// On GitHub Pages there is no server: news is read from files collected every hour.
// The time machine asks Wikipedia and Wikidata straight from the browser.
import { PLACES } from './lib/places.js';
import { past } from './lib/past.js';
import { choose } from './choose.js';

const file = async name => { const r = await fetch(new URL(name, import.meta.url), { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const kept = new Map(); // name -> { at, job }
function pool(name) {
  const have = kept.get(name); if (have && Date.now() - have.at < 3e5) return have.job;
  const job = file(`./data/${name}-all.json`); kept.set(name, { at: Date.now(), job }); job.catch(() => kept.delete(name)); return job;
}
const answers = new Map();
const web = {
  polite: async url => { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); },
  cached: (key, _, load) => { if (!answers.has(key)) { const job = load(); answers.set(key, job); job.catch(() => answers.delete(key)); } return answers.get(key); }
};
const all = async names => (await Promise.all(names.map(pool))).flat();

export async function get(address) {
  const u = new URL(address, 'http://x'), q = k => u.searchParams.get(k);
  switch (u.pathname) {
    case '/vendor/world.json': return file('./vendor/world.json');
    case '/api/places': return PLACES;
    case '/api/world': return file('./data/world.json');
    case '/api/films': return file('./data/films.json');
    case '/api/edition': return file(`./data/${q('id')}.json`);
    case '/api/area': return { stories: choose(await pool(q('id')), s => s.areas.includes(q('area'))) };
    case '/api/place': return { stories: choose(await all(q('code') === 'IN' ? ['world', 'in'] : ['world']), q('code') === 'IN' ? s => s.areas || s.places.includes('IN') : s => s.places.includes(q('code'))) };
    case '/api/search': {
      const words = q('q').toLowerCase().split(/\s+/).filter(Boolean), found = choose(await all(['tn', 'in', 'world', 'ta']), s => { const t = `${s.title} ${s.summary ?? ''} ${s.source}`.toLowerCase(); return words.every(w => t.includes(w)); });
      return { stories: found.sort((a, b) => b.time - a.time).slice(0, 40).map(({ areas, ...s }) => s) };
    }
    case '/api/past': { const d = await past(q('day'), web); if (!d) throw new Error('Unknown day'); return d; }
  }
  throw new Error('Unknown address');
}
