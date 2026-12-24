// Gathers three weeks of what each country read on Wikipedia, merges the same
// topic across languages via Wikidata, and writes public/data/weather.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES } from './places.js';
import { buildArchive, classify, forecast, usual, FLOOR, LOCAL } from '../public/engine.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache');
export const OUT = path.join(ROOT, 'public/data/weather.json');
const DAYS = 21, MAX_TOPICS = 1600;
const HEAD = { 'User-Agent': 'internet-weather-station/0.1 (hobby visualisation)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = t => new Date(t).toISOString().slice(0, 10);

const BASE = 'https://analytics.wikimedia.org/published/datasets/country_project_page/';
const CODES = new Set(PLACES.map(p => p.code));

async function getText(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(180000) });
      if (r.status === 404) return null;
      if (r.ok) return await r.text();
      await sleep(Math.max(2000 * 2 ** i, 1000 * (+r.headers.get('retry-after') || 0)));
    } catch { await sleep(2000 * 2 ** i); }
  }
  throw new Error('Could not fetch ' + url);
}
async function getJSON(url) { const t = await getText(url); return t && JSON.parse(t); }
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

/** Newest day the source has published. */
export async function newestDay() {
  for (let back = 1; back < 6; back++) {
    const day = iso(Date.now() - back * 864e5);
    const r = await fetch(`${BASE}${day}.tsv`, { method: 'HEAD', headers: HEAD, signal: AbortSignal.timeout(20000) });
    if (r.ok) return day;
  }
  throw new Error('No recent data published');
}

/** One day of [place, wikidata id, project|title, views], cached once trimmed. Null if unpublished. */
async function readDay(day) {
  const f = path.join(CACHE, `day-${day}.json`);
  try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch {}
  const text = await getText(`${BASE}${day}.tsv`);
  if (!text) return null;
  const rows = [];
  for (const line of text.split('\n')) {
    const [, cc, wiki, , title, id, views] = line.split('\t');
    if (CODES.has(cc) && id?.[0] === 'Q' && id !== 'Q5296' && wiki.endsWith('.wikipedia') && !title.includes(':_Featured')) rows.push([cc, id, wiki + '|' + title, +views]);
  }
  await fs.writeFile(f, JSON.stringify(rows));
  return rows;
}

const ADULT = /(^|[^a-z])x{3,}([^a-z]|$)|porn|sex|hentai|erotic|nud(e|ity)|xvideos|xnxx|xhamster|onlyfans|fuck|masturbat|penis|vagina|incest|camgirl|brazzers|playboy/i;
const KINDS = [
  ['Sport', /football|soccer|cricket|basketball|tennis|athlete|olympic|sport|league|championship|wrestl|boxer|boxing|racing|formula one|golfer|hockey|baseball|rugby|swimmer|chess|martial art|tournament|quarterback|cyclist|skier|darts/i],
  ['Screen', /film|actor|actress|television|tv |series|movie|anime|manga|director|sitcom|episode|comedian|presenter|streaming|youtuber|character|drama|media franchise|season of/i],
  ['Music', /singer|musician|band|album|song|rapper|music|composer|k-pop|boy group|girl group|concert|guitarist/i],
  ['Power', /politician|president|prime minister|election|government|king |queen |prince|monarch|royal|party|war|military|minister|senator|conflict|treaty|general|lawyer|activist/i],
  ['Tech', /software|website|company|internet|social media|video game|artificial|chatbot|computer|app |search engine|platform|technology|business|entrepreneur|operating system/i],
  ['Science', /species|planet|disease|chemical|physic|mathemat|scien|astronom|medical|virus|comet|asteroid|biolog|theor|spacecraft|syndrome/i],
  ['Places', /country|city|state (in|of)|capital|island|river|region|town|province|continent|municipality|district|mountain/i],
  ['Culture', /holiday|festival|religio|christ|saint|god|myth|writer|author|novel|book|poet|tradition|calendar|artist|painter|day of|observance|philosoph/i]
];

export async function collect(log = console.log) {
  await fs.mkdir(CACHE, { recursive: true });
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  const last = await newestDay();
  const days = Array.from({ length: DAYS }, (_, i) => iso(Date.parse(last) - (DAYS - 1 - i) * 864e5));
  log(`Reading ${days[0]} to ${last}`);

  // 1. One published file per day. Missing or cut-short days become gaps.
  const raw = [];
  await pool(days.map((_, i) => i), 3, async i => { raw[i] = await readDay(days[i]); });
  const sizes = raw.map(r => r?.length ?? 0), typical = [...sizes].sort((a, b) => a - b)[DAYS >> 1];
  const gap = sizes.map(n => n < typical * 0.7);
  if (gap.at(-1)) throw new Error('Newest day is incomplete; keeping the previous snapshot');
  if (gap.some(Boolean)) log('Gaps at the source: ' + days.filter((_, d) => gap[d]).join(', '));

  // 2. Views per topic, per place. The Wikidata id makes one topic of every language.
  const topics = new Map(), busy = {};
  raw.forEach((rows, d) => {
    if (gap[d]) return;
    for (const [cc, id, title, v] of rows) {
      let o = topics.get(id);
      if (!o) topics.set(id, o = { id, local: {}, titles: {} });
      (o.local[cc] ??= Array(DAYS).fill(0))[d] += v;
      o.titles[title] = (o.titles[title] ?? 0) + v;
      busy[cc] = (busy[cc] ?? 0) + 1;
    }
  });
  const real = gap.filter(g => !g).length;
  const places = PLACES.filter(p => (busy[p.code] ?? 0) / real >= 25), ok = new Set(places.map(p => p.code));
  log(`${places.length} of ${PLACES.length} places are reporting`);

  // 3. Bridge gap days with a smooth line between the real days around them
  const bridge = s => gap.forEach((g, d) => {
    if (!g) return;
    let a = d, b = d; while (a >= 0 && gap[a]) a--; while (b < DAYS && gap[b]) b++;
    const x = Math.max(1, s[a] ?? s[b]), y = Math.max(1, s[b] ?? s[a]);
    const v = x * (y / x) ** ((d - a) / (b - a));
    s[d] = v < LOCAL ? 0 : Math.round(v);
  });
  for (const o of topics.values()) {
    o.all = Array(DAYS).fill(0);
    for (const c in o.local) {
      if (!ok.has(c)) { delete o.local[c]; continue; }
      bridge(o.local[c]);
      o.local[c].forEach((v, d) => { o.all[d] += v; });
    }
  }

  // 4. Keep the biggest stories worldwide, plus each place's own leaders
  const scored = [...topics.values()].map(o => {
    let m = 0; for (let d = 7; d < DAYS; d++) m = Math.max(m, classify(o.all, d).excess + o.all[d] * 0.15);
    return [o, m];
  }).sort((a, b) => b[1] - a[1]);
  const chosen = new Map(scored.slice(0, MAX_TOPICS));
  const byPlace = {};
  for (const o of topics.values()) for (const c in o.local) (byPlace[c] ??= []).push(o);
  for (const p of places) for (let d = 7; d < DAYS; d++) {
    byPlace[p.code].filter(o => o.local[p.code][d]).map(o => [o, classify(o.local[p.code], d, LOCAL).excess])
      .sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([o, s]) => chosen.has(o) || chosen.set(o, s));
  }

  // 5. English names and descriptions
  const nameFile = path.join(CACHE, 'names.json');
  let names = {}; try { names = JSON.parse(await fs.readFile(nameFile, 'utf8')); } catch {}
  const need = [...chosen.keys()].map(o => o.id).filter(id => !names[id]);
  await pool(Array.from({ length: Math.ceil(need.length / 50) }, (_, i) => need.slice(i * 50, i * 50 + 50)), 3, async list => {
    const j = await getJSON(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions&languages=en&languagefallback=1&ids=${list.join('|')}`);
    for (const id of list) { const e = j?.entities?.[id]; names[id] = [e?.labels?.en?.value ?? '', e?.descriptions?.en?.value ?? '']; }
  });
  await fs.writeFile(nameFile, JSON.stringify(names));

  const out = [];
  for (const o of chosen.keys()) {
    const best = Object.entries(o.titles).sort((a, b) => b[1] - a[1]);
    const link = (best.find(([t]) => t.startsWith('en.')) ?? best[0])[0];
    const [label, desc] = names[o.id];
    const name = label || link.split('|')[1].replaceAll('_', ' ');
    if (ADULT.test(name + ' ' + desc + ' ' + link.split('|')[1].replaceAll('_', ' ')) || /disambiguation|^Wikimedia/i.test(desc)) continue;
    const [w, a] = link.split('|');
    out.push({ id: o.id, name, desc, kind: KINDS.find(([, re]) => re.test(desc + ' '))?.[0] ?? 'Other', url: `https://${w}.org/wiki/${encodeURIComponent(a)}`, all: o.all, local: o.local });
  }

  // 6. Temperature. Raw figure: percent of a place's reading that is above usual levels.
  // Thin samples run high, so each place is read against itself: 20 degrees is its normal day.
  const outPlaces = places.map(p => {
    const temps = days.map((_, d) => {
      if (d < 5) return null;
      let total = 0, extra = 0;
      for (const o of byPlace[p.code]) { const s = o.local[p.code], v = s[d]; if (v) { total += v; extra += Math.max(0, v - usual(s, d, LOCAL)); } }
      return total ? +(100 * extra / total).toFixed(1) : null;
    });
    const known = temps.filter((t, d) => t !== null && !gap[d]).sort((a, b) => a - b), normal = known[known.length >> 1];
    return { ...p, temps: temps.map(t => t === null ? null : +(20 + t - normal).toFixed(1)) };
  });

  // 7. Mark our own homework: forecast days we already know
  const archive = buildArchive(out.map(t => t.all), gap);
  let ours = 0, same = 0, n = 0, inside = 0;
  const testDays = days.map((_, d) => d).filter(d => d < DAYS - 1 && !gap[d] && !gap[d + 1]).slice(-4);
  for (const d of testDays) for (const t of out.slice(0, 400)) {
    if (t.all[d] <= FLOOR || classify(t.all, d).kind === 'calm') continue;
    const [f] = forecast(archive, t.all, d, 1); if (!f) continue;
    const real = Math.max(FLOOR, t.all[d + 1]);
    ours += Math.abs(Math.log(f.mid / real)); same += Math.abs(Math.log(t.all[d] / real)); n++;
    if (real >= f.low && real <= f.high) inside++;
  }
  const skill = { cases: n, better: +(1 - ours / same).toFixed(3), inside: +(inside / n).toFixed(3) };
  await fs.writeFile(OUT, JSON.stringify({ made: new Date().toISOString(), days, gap, places: outPlaces, topics: out, skill }));
  for (const f of await fs.readdir(CACHE)) if (f.startsWith('day-') && !days.includes(f.slice(4, 14))) await fs.unlink(path.join(CACHE, f));
  log(`Wrote ${out.length} topics. Forecast check: ${JSON.stringify(skill)}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await collect();
