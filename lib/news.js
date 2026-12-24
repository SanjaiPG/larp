// Fetches news politely, caches it, and keeps the world picture fresh.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES } from './places.js';
import { CATS, isListing, merge, parseFeed, placeQuery, placesIn, rank, subject } from './feeds.js';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../.cache/news.json');
const MIN = 6e4, DAY = 864e5;
const HEAD = { 'User-Agent': 'news-globe/0.2' };
export const google = (q, hl = 'en-US', gl = 'US', lang = 'en') => `https://news.google.com/rss/search?hl=${hl}&gl=${gl}&ceid=${gl}:${lang}&q=${encodeURIComponent(q)}`;

const WORLD = [
  ['tech', 'BBC', 'https://feeds.bbci.co.uk/news/technology/rss.xml'], ['tech', 'The Guardian', 'https://www.theguardian.com/technology/rss'], ['tech', 'The Verge', 'https://www.theverge.com/rss/index.xml'], ['tech', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index'], ['tech', 'TechCrunch', 'https://techcrunch.com/feed/'],
  ['movies', 'The Guardian', 'https://www.theguardian.com/film/rss'], ['movies', 'Variety', 'https://variety.com/v/film/feed/'], ['movies', 'Deadline', 'https://deadline.com/v/film/feed/'], ['movies', 'The Hollywood Reporter', 'https://www.hollywoodreporter.com/c/movies/feed/'],
  ['music', 'The Guardian', 'https://www.theguardian.com/music/rss'], ['music', 'NME', 'https://www.nme.com/news/music/feed'], ['music', 'Pitchfork', 'https://pitchfork.com/feed/feed-news/rss'], ['music', 'Billboard', 'https://www.billboard.com/feed/'],
  ['law', 'The Guardian', 'https://www.theguardian.com/law/rss'], ['law', 'SCOTUSblog', 'https://www.scotusblog.com/feed/'], ['law', '', google('("supreme court" OR "high court" OR lawsuit OR "judge rules" OR "new law") when:1d')],
  ['sports', 'BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml'], ['sports', 'The Guardian', 'https://www.theguardian.com/sport/rss'], ['sports', 'ESPN', 'https://www.espn.com/espn/rss/news']
];

let store = {}; // key -> { at, list }
const loading = new Map();
let saveTimer;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(async () => { await fs.mkdir(path.dirname(CACHE), { recursive: true }); await fs.writeFile(CACHE, JSON.stringify(store)); }, 1500); };

// One request at a time per site, spaced out, and a site that says "too many" is left alone.
const lanes = new Map(), pausedUntil = new Map();
function polite(url) {
  const host = new URL(url).host, gapMs = host === 'news.google.com' ? 700 : 150;
  const run = async () => {
    if (Date.now() < (pausedUntil.get(host) ?? 0)) throw new Error('resting after a rate limit');
    try {
      const r = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(12000) });
      if (r.status === 429) pausedUntil.set(host, Date.now() + Math.max(60, +r.headers.get('retry-after') || 0) * 1000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } finally { await new Promise(f => setTimeout(f, gapMs)); }
  };
  const job = (lanes.get(host) ?? Promise.resolve()).then(run, run); lanes.set(host, job.catch(() => {})); return job;
}

/** Cached fetch. Old copies are used when a source is down. */
export async function feed(key, url, opts, maxAge) {
  const have = store[key];
  if (have && Date.now() - have.at < maxAge) return have.list;
  if (loading.has(key)) return loading.get(key);
  const job = (async () => {
    try {
      const list = parseFeed(await polite(url), opts).filter(s => Date.now() - s.time < 14 * DAY);
      store[key] = { at: Date.now(), list }; save(); return list;
    } catch (e) {
      console.warn(`Feed ${key}: ${e.message}`);
      if (have) return have.list;
      throw e;
    } finally { loading.delete(key); }
  })();
  loading.set(key, job); return job;
}
export const tidy = (list, max) => rank(merge(list.filter(s => !isListing(s.title)))).slice(0, max).map(s => ({ ...s, places: placesIn(s.title) }));

export async function world() {
  const got = await Promise.allSettled(WORLD.map(([cat, source, url], i) => feed('w' + i, url, { cat, source }, 10 * MIN)));
  const fresh = got.flatMap(g => g.value ?? []).filter(s => Date.now() - s.time < 3 * DAY)
    .map(s => { const c = subject(s.title); return (s.cat === 'music' || s.cat === 'movies') && c && !CATS[s.cat].re.test(s.title) ? { ...s, cat: c } : s; }); // trade press strays off subject
  const stories = Object.keys(CATS).flatMap(c => tidy(fresh.filter(s => s.cat === c), 40));
  const places = {};
  for (const p of PLACES) {
    const g = store['n' + p.code]; if (!g) continue;
    const list = g.list.map(s => ({ ...s, cat: subject(s.title) })).filter(s => s.cat && Date.now() - s.time < 3 * DAY);
    places[p.code] = Object.fromEntries(Object.keys(CATS).map(c => { const l = tidy(list.filter(s => s.cat === c), 100); return [c, { n: l.length, top: l.slice(0, 2) }]; }));
  }
  return { at: Date.now(), down: got.filter(g => g.status === 'rejected').length, stories, places, scanned: Object.keys(places).length, total: PLACES.length };
}

// Google reads only about 32 words of a search, so this stays short and even across subjects
const ANY = 'AI OR tech OR cyber OR film OR movie OR actor OR song OR album OR music OR court OR lawsuit OR law OR football OR cricket OR championship OR league';
const scan = p => feed('n' + p.code, google(`${placeQuery(p)} (${ANY}) when:3d`), {}, 60 * MIN);
const NOT_INDIA = /Indian (Creek|River|Hills?|Wells|Trail|Lake|Head)|American Indian/;

/** One broad request per country; a second look only at subjects that came back thin. */
export async function place(code) {
  const p = PLACES.find(p => p.code === code); if (!p) return null;
  let failed = false;
  const broad = (await scan(p).catch(() => { failed = true; return []; })).map(s => ({ ...s, cat: subject(s.title) })).filter(s => s.cat);
  const thin = Object.entries(CATS).filter(([c]) => broad.filter(s => s.cat === c).length < 5);
  const more = failed ? [] : await Promise.allSettled(thin.map(([cat, c]) => feed(`p${code}-${cat}`, google(`${placeQuery(p)} ${c.ask} when:7d`), { cat }, 180 * MIN)));
  if (failed) throw new Error('News source unavailable');
  const all = [...broad, ...more.flatMap(m => m.value ?? []).filter(s => CATS[s.cat].re.test(s.title))].filter(s => code !== 'IN' || !NOT_INDIA.test(s.title));
  const stories = Object.keys(CATS).flatMap(c => tidy(all.filter(s => s.cat === c), 25)), seen = new Set();
  return { at: Date.now(), stories: stories.filter(s => !seen.has(s.url) && seen.add(s.url)) };
}

const searches = new Map();
export async function search(q) {
  q = q.trim().slice(0, 100); if (!q) return { stories: [] };
  const old = searches.get(q); if (old && Date.now() - old.at < 10 * MIN) return old;
  const out = { at: Date.now(), stories: tidy(parseFeed(await polite(google(q + ' when:14d'))).map(s => ({ ...s, cat: subject(s.title) })), 40) };
  searches.set(q, out); if (searches.size > 100) searches.delete(searches.keys().next().value);
  return out;
}

/** Walk the countries slowly, one request at a time, refreshing each about every two hours. */
export async function start() {
  try { store = JSON.parse(await fs.readFile(CACHE, 'utf8')); } catch {}
  for (const k in store) if (Date.now() - store[k].at > 2 * DAY) delete store[k];
  let fails = 0;
  const step = async () => {
    const p = PLACES.find(p => !store['n' + p.code]) ?? [...PLACES].sort((a, b) => store['n' + a.code].at - store['n' + b.code].at)[0];
    const have = store['n' + p.code]; let wait = 7000;
    if (have && Date.now() - have.at < 120 * MIN) wait = 5 * MIN;
    else try { await scan(p); if (have && store['n' + p.code].at === have.at) throw 0; fails = 0; } catch { wait = Math.min(30 * MIN, 10000 * 2 ** fails++); }
    setTimeout(step, wait);
  };
  world().catch(() => {}); step();
}
