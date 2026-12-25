// Countries and search without Google News: look through every story already collected.
import { edition } from './editions.js';
import { world } from './news.js';
import { PLACES } from './places.js';

/** Matching stories, each once, with at most `each` for a subject. */
export function choose(stories, fits, each = 25) {
  const seen = new Set(), n = {};
  return stories.filter(s => fits(s) && !seen.has(s.url) && seen.add(s.url) && (n[s.cat] = (n[s.cat] ?? 0) + 1) <= each);
}
/** Ask again for a few seconds, until the slow sources have answered. */
async function full(ask) { for (let i = 0; ; i++) { const d = await ask(); if (!d.late || i > 3) return d.stories; } }
const pool = async names => (await Promise.all(names.map(n => full(() => n === 'world' ? world(Infinity) : edition(n, Infinity))))).flat();

export async function place(code) {
  if (!PLACES.some(p => p.code === code)) return null; const india = code === 'IN';
  return { at: Date.now(), stories: choose(await pool(india ? ['in', 'world'] : ['world']), s => india && s.areas || s.places.includes(code)) };
}
export async function search(q) {
  const words = q.toLowerCase().slice(0, 100).split(/\s+/).filter(Boolean); if (!words.length) return { stories: [] };
  const found = choose(await pool(['tn', 'in', 'world', 'ta']), s => { const t = `${s.title} ${s.summary ?? ''} ${s.source}`.toLowerCase(); return words.every(w => t.includes(w)); }, 40);
  return { at: Date.now(), stories: found.sort((a, b) => b.time - a.time).slice(0, 40).map(({ areas, ...s }) => s) };
}
