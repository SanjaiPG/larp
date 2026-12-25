// Fetches news politely, caches it, and keeps the world picture fresh.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWN_FEEDS, worldSources } from './pages.js';
import { PLACES } from './places.js';
import { CATS, ORDER, isListing, merge, parseFeed, placeQuery, placesIn, rank, subject } from './feeds.js';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', process.env.NEWS_CACHE ?? '.cache/news.json');
const MIN = 6e4, DAY = 864e5;
const HEAD = { 'User-Agent': 'news-globe/0.2' };
export const google = (q, hl = 'en-US', gl = 'US', lang = 'en') => `https://news.google.com/rss/search?hl=${hl}&gl=${gl}&ceid=${gl}:${lang}&q=${encodeURIComponent(q)}`;

// [subject, outlet, address, strict]. Unless strict, a headline plainly about another subject moves there.
const WORLD = worldSources([
  ['news', 'BBC', 'https://feeds.bbci.co.uk/news/world/rss.xml'], ['news', 'The Guardian', 'https://www.theguardian.com/world/rss'],
  ['ai', 'TechCrunch', 'https://techcrunch.com/category/artificial-intelligence/feed/', 1], ['ai', 'AI News', 'https://www.artificialintelligence-news.com/feed/', 1],
  ['code', 'Hacker News', 'https://news.ycombinator.com/rss'], ['code', 'DEV', 'https://dev.to/feed', 1], ['code', 'Lobsters', 'https://lobste.rs/rss', 1], ['code', 'GitHub Blog', 'https://github.blog/feed/', 1], ['code', 'Stack Overflow', 'https://stackoverflow.blog/feed/', 1],
  ['tech', 'The Verge', 'https://www.theverge.com/rss/index.xml'], ['tech', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index'], ['tech', 'BBC', 'https://feeds.bbci.co.uk/news/technology/rss.xml'], ['tech', 'The Guardian', 'https://www.theguardian.com/technology/rss'], ['tech', 'TechCrunch', 'https://techcrunch.com/feed/'],
  ['gaming', 'IGN', 'https://feeds.feedburner.com/ign/all'], ['gaming', 'Polygon', 'https://www.polygon.com/rss/index.xml'],
  ['auto', 'Motor1', 'https://www.motor1.com/rss/news/all/', 1], ['auto', 'Electrek', 'https://electrek.co/feed/', 1], ['sports', 'Autosport', 'https://www.autosport.com/rss/f1/news/', 1],
  ['movies', 'The Guardian', 'https://www.theguardian.com/film/rss'], ['movies', 'Variety', 'https://variety.com/v/film/feed/'], ['movies', 'Deadline', 'https://deadline.com/v/film/feed/'], ['movies', 'The Hollywood Reporter', 'https://www.hollywoodreporter.com/c/movies/feed/'],
  ['music', 'The Guardian', 'https://www.theguardian.com/music/rss'], ['music', 'NME', 'https://www.nme.com/news/music/feed'], ['music', 'Pitchfork', 'https://pitchfork.com/feed/feed-news/rss'], ['music', 'Billboard', 'https://www.billboard.com/feed/'],
  ['sports', 'BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 1], ['sports', 'The Guardian', 'https://www.theguardian.com/sport/rss', 1], ['sports', 'ESPN', 'https://www.espn.com/espn/rss/news', 1],
  ['wow', 'Oddity Central', 'https://www.odditycentral.com/feed', 1], ['wow', 'UPI Odd News', 'https://rss.upi.com/news/odd_news.rss', 1], ['wow', 'Hackaday', 'https://hackaday.com/blog/feed/', 1], ['wow', 'New Atlas', 'https://newatlas.com/index.rss', 1], ['wow', 'Atlas Obscura', 'https://www.atlasobscura.com/feeds/latest', 1], ['wow', 'Boing Boing', 'https://boingboing.net/feed'],
  ['space', 'Space.com', 'https://www.space.com/feeds/all', 1], ['space', 'ScienceAlert', 'https://www.sciencealert.com/feed', 1], ['space', 'New Scientist', 'https://www.newscientist.com/feed/home/', 1],
  ['startups', 'TechCrunch', 'https://techcrunch.com/category/startups/feed/', 1],
  ['law', 'The Guardian', 'https://www.theguardian.com/law/rss', 1], ['law', 'SCOTUSblog', 'https://www.scotusblog.com/feed/', 1], ['law', '', google('("supreme court" OR "high court" OR lawsuit OR "judge rules" OR "new law") when:1d')],
  ['careers', '', google('("software engineer" OR developer OR graduate OR intern) (hiring OR jobs OR layoffs) when:2d')]
]);

let store = {}; // key -> { at, list }
const loading = new Map();
let saveTimer;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(write, 1500); };
const write = async () => { await fs.mkdir(path.dirname(CACHE), { recursive: true }); await fs.writeFile(CACHE, JSON.stringify(store)); };
export const close = () => { clearTimeout(saveTimer); return write(); };

// One request at a time per site, spaced out, and a site that says "too many" is left alone.
const lanes = new Map(), pausedUntil = new Map();
export function polite(url, host = new URL(url).host) {
  const gapMs = { 'news.google.com': 450, 'en.wikipedia.org': 6000, 'wiki-days0': 1000, 'wiki-days1': 1000, 'query.wikidata.org': 1500 }[host] ?? 100;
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

/** Keep an answer for a while. The old copy is used when a source is down. */
export async function cached(key, maxAge, load) {
  const have = store[key];
  if (have && Date.now() - have.at < maxAge) return have.list;
  if (loading.has(key)) return loading.get(key);
  const job = (async () => {
    try { const list = await load(); store[key] = { at: Date.now(), list }; save(); return list; }
    catch (e) {
      if (!e.message.startsWith('resting')) console.warn(`Feed ${key}: ${e.message}`);
      if (have) return have.list;
      throw e;
    } finally { loading.delete(key); }
  })();
  loading.set(key, job); return job;
}
export const feed = (key, url, opts, maxAge) => cached(key, maxAge, async () => parseFeed(await polite(url), opts).filter(s => Date.now() - s.time < 14 * DAY));
export const tidy = (list, max) => rank(merge(list.filter(s => !isListing(s.title)))).slice(0, max).map(s => ({ ...s, places: placesIn(s.title) }));

/** What has arrived within the wait; the rest keeps loading for the next call. */
export async function soon(jobs, ms = 2500) {
  let late = 0; const timer = new Promise(f => setTimeout(f, ms, 'late'));
  const got = await Promise.all(jobs.map(async j => { const r = await Promise.race([j.catch(() => 'down'), timer]); if (r === 'late') late++; return Array.isArray(r) ? r : []; }));
  return { got, late };
}
const freshFor = c => ['wow', 'code', 'space', 'careers'].includes(c) ? 8 * DAY : 3 * DAY;

export async function world(cap = 36) {
  const { got, late } = await soon(WORLD.map(([, source, url]) => feed('w:' + url, url, { source }, 10 * MIN)));
  const fresh = got.flatMap((l, i) => l.map(s => ({ ...s, cat: WORLD[i][3] ? WORLD[i][0] : subject(s.title) ?? WORLD[i][0] }))).filter(s => Date.now() - s.time < freshFor(s.cat));
  const stories = ORDER.flatMap(c => tidy(fresh.filter(s => s.cat === c), cap));
  const places = {};
  if (OWN_FEEDS) { // no search per country here: count the stories that name it
    const all = ORDER.flatMap(c => tidy(fresh.filter(s => s.cat === c), Infinity));
    for (const p of PLACES) { const mine = all.filter(s => s.places.includes(p.code)); places[p.code] = Object.fromEntries(ORDER.map(c => { const l = mine.filter(s => s.cat === c); return [c, { n: l.length, top: l.slice(0, 1) }]; })); }
  } else for (const p of PLACES) {
    const g = store['o' + p.code]; if (!g) continue;
    const list = g.list.map(s => ({ ...s, cat: subject(s.title) ?? 'news' })).filter(s => Date.now() - s.time < 3 * DAY);
    places[p.code] = Object.fromEntries(ORDER.map(c => { const l = tidy(list.filter(s => s.cat === c), 100); return [c, { n: l.length, top: l.slice(0, 1) }]; }));
  }
  return { at: Date.now(), late, stories, places, scanned: Object.keys(places).length, total: PLACES.length };
}

const ANY = 'AI OR tech OR startup OR gaming OR cars OR space OR film OR movie OR song OR music OR court OR football OR cricket OR championship';
const scan = p => feed('o' + p.code, google(`${placeQuery(p)} (${ANY}) when:3d`), {}, 60 * MIN);
const NOT_INDIA = /Indian (Creek|River|Hills?|Wells|Trail|Lake|Head)|American Indian/;

/** One broad request per country; a second look only at subjects that came back thin. */
export async function place(code) {
  const p = PLACES.find(p => p.code === code); if (!p) return null;
  let failed = false;
  const broad = (await scan(p).catch(() => { failed = true; return []; })).map(s => ({ ...s, cat: subject(s.title) ?? 'news' }));
  const thin = Object.entries(CATS).filter(([c, x]) => x.ask && broad.filter(s => s.cat === c).length < 5);
  const more = failed ? [] : await Promise.allSettled(thin.map(([cat, c]) => feed(`p${code}-${cat}`, google(`${placeQuery(p)} ${c.ask} when:7d`), { cat }, 180 * MIN)));
  if (failed) throw new Error('News source unavailable');
  const all = [...broad, ...more.flatMap(m => m.value ?? []).filter(s => CATS[s.cat].re.test(s.title))].filter(s => code !== 'IN' || !NOT_INDIA.test(s.title));
  const stories = ORDER.flatMap(c => tidy(all.filter(s => s.cat === c), 25)), seen = new Set();
  return { at: Date.now(), stories: stories.filter(s => !seen.has(s.url) && seen.add(s.url)) };
}

const searches = new Map();
export async function search(q) {
  q = q.trim().slice(0, 100); if (!q) return { stories: [] };
  const old = searches.get(q); if (old && Date.now() - old.at < 10 * MIN) return old;
  const out = { at: Date.now(), stories: tidy(parseFeed(await polite(google(q + ' when:14d'))).map(s => ({ ...s, cat: subject(s.title) ?? 'news' })), 40) };
  searches.set(q, out); if (searches.size > 100) searches.delete(searches.keys().next().value);
  return out;
}

export async function open() {
  try { store = JSON.parse(await fs.readFile(CACHE, 'utf8')); } catch {}
  for (const k in store) if (Date.now() - store[k].at > 2 * DAY) delete store[k];
}
/** Walk the countries slowly, one request at a time, refreshing each about every two hours. */
export async function start() {
  await open();
  let fails = 0;
  const step = async () => {
    const p = PLACES.find(p => !store['o' + p.code]) ?? [...PLACES].sort((a, b) => store['o' + a.code].at - store['o' + b.code].at)[0];
    const have = store['o' + p.code]; let wait = 8000;
    if (have && Date.now() - have.at < 120 * MIN) wait = 5 * MIN;
    else try { await scan(p); if (have && store['o' + p.code].at === have.at) throw 0; fails = 0; } catch { wait = Math.min(30 * MIN, 10000 * 2 ** fails++); }
    setTimeout(step, wait);
  };
  setTimeout(step, 25000); // the editions load first
}
