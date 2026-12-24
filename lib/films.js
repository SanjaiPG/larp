// Film release dates, read from Wikipedia's yearly lists (text under CC BY-SA 4.0).
import { decode } from './feeds.js';
import { cached, polite, soon } from './news.js';

const DAY = 864e5, MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
// [name on Wikipedia, language or country shown, group]
export const LISTS = [
  ['Tamil', 'Tamil', 'tamil'], ['Hindi', 'Hindi', 'hindi'], ['Telugu', 'Telugu', 'telugu'], ['Malayalam', 'Malayalam', 'malayalam'], ['Kannada', 'Kannada', 'kannada'], ['American', 'Hollywood', 'hollywood'],
  ['Marathi', 'Marathi', 'india'], ['Indian Bengali', 'Bengali', 'india'], ['Gujarati', 'Gujarati', 'india'], ['Odia', 'Odia', 'india'],
  ['South Korean', 'Korean', 'korean'], ['Japanese', 'Japanese', 'japanese'],
  ['British', 'British', 'world'], ['Chinese', 'Chinese', 'world'], ['Hong Kong', 'Hong Kong', 'world'], ['French', 'French', 'world'], ['Spanish', 'Spanish', 'world'], ['Australian', 'Australian', 'world']
];
const text = h => decode(h.replace(/<(style|sup)\b[\s\S]*?<\/\1>/g, '').replace(/<\/li>/g, ', ').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]*>/g, '')).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '');
const names = (s, n) => s.split(/\s*[,;/•]\s*|\s+and\s+/).map(x => x.trim()).filter(x => x && x.length < 40).slice(0, n);
const STREAM = [['Netflix', /\bNetflix\b/i], ['Prime Video', /\b(Amazon )?Prime Video\b/i], ['JioHotstar', /\b(Jio ?Hotstar|Disney\+? ?Hotstar)\b/i], ['ZEE5', /\bZEE ?5\b/i], ['Sony LIV', /\bSony ?LIV\b/i], ['Aha', /^Aha$|\bAha Tamil\b/], ['Sun NXT', /\bSun ?NXT\b/i], ['Apple TV', /\bApple TV\b/i], ['Disney+', /\bDisney\+/], ['Hulu', /\bHulu\b/i]];

const NAMED = /^(english )?(title|film|name)\b/i; // how the lists head the title column

/** Table rows as cells by column, with spanning cells repeated. */
function grid(table) {
  const out = [], held = [];
  for (const [, tr] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const row = []; let c = 0;
    const carry = () => { while (held[c]?.left > 0) { held[c].left--; row[c] = held[c].html; c++; } };
    for (const [, attr, html] of tr.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/g)) {
      carry(); const span = n => Math.min(200, +(attr.match(new RegExp(`${n}="?(\\d+)`))?.[1] ?? 1)) || 1, down = span('rowspan');
      for (let k = span('colspan'); k > 0; k--) { row[c] = html; held[c] = down > 1 ? { left: down - 1, html } : null; c++; }
    }
    carry(); out.push(row);
  }
  return out;
}
/** Every film in a yearly list. `date` is null when no day is known; `month` may still be. */
export function parseFilms(html, year) {
  const films = [];
  for (const [table] of html.matchAll(/<table\b[^>]*wikitable[\s\S]*?<\/table>/g)) {
    const rows = grid(table), at = rows.findIndex(r => r.some(c => NAMED.test(text(c)))); if (at < 0) continue;
    const head = rows[at].map(c => text(c).toLowerCase()), col = re => head.findIndex(h => re.test(h));
    const title = col(NAMED), direct = col(/^director/), cast = col(/^(main )?cast|starring|actors/), studio = col(/produc|studio|distribut/), when = head.map((h, i) => /opening|release|date/.test(h) && !/ref/.test(h) ? i : -1).filter(i => i >= 0);
    if (head.some(h => /rank|gross|^no\.?$/.test(h)) || direct < 0 && cast < 0) continue; // box office tables
    for (const r of rows.slice(at + 1)) {
      if (!r[title] || r[title] === r[title + 1]) continue;
      const name = text(r[title].match(/<i\b[^>]*>([\s\S]*?)<\/i>/)?.[1] ?? r[title]).replace(/^["“]|["”]$/g, ''); if (!name || /^(title|film)$/i.test(name)) continue;
      const lead = when.map(i => text(r[i] ?? '')), month = lead.map(t => MONTHS.indexOf(t.replace(/[^a-z]/gi, '').slice(0, 3).toLowerCase())).find(m => m >= 0) ?? -1, day = +(lead.map(t => t.replace(/\b\d{4}\b/, '').match(/\b\d{1,2}\b/)?.[0]).find(Boolean) ?? 0);
      const mm = month >= 0 ? `${year}-${String(month + 1).padStart(2, '0')}` : null, people = text(r[cast] ?? ''), crew = /\((director|screenplay)/.test(people), by = text(r[studio] ?? '');
      films.push({
        title: name, month: mm, date: mm && day > 0 && day <= new Date(year, month + 1, 0).getDate() ? `${mm}-${String(day).padStart(2, '0')}` : null,
        director: names(crew ? people.match(/^(.*?)\s*\(director/)?.[1] ?? '' : text(r[direct] ?? ''), 2).join(', '),
        cast: names(crew ? people.split(';').filter(p => !/\(/.test(p)).at(-1) ?? '' : people, 4).join(', '),
        stream: STREAM.find(([, re]) => names(by, 9).some(x => re.test(x)))?.[0] ?? null, wiki: r[title].match(/href="(\/wiki\/[^"#]+)"/)?.[1] ?? null
      });
    }
  }
  return films;
}

async function list([name], year) {
  const page = `List of ${name} films of ${year}`;
  return cached(`film1:${name}:${year}`, 12 * 36e5, async () => {
    const j = JSON.parse(await polite('https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=parse&prop=text&redirects=1&disableeditsection=1&page=' + encodeURIComponent(page)));
    if (j.error?.code === 'missingtitle') return [];
    if (j.error) throw new Error(j.error.code);
    return j.parse.title === page ? parseFilms(j.parse.text, year) : [];
  });
}
/** From the start of last month onwards, oldest first; undated films come separately. */
export async function films() {
  const now = new Date(), from = new Date(now.getFullYear(), now.getMonth() - 1, 1), first = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-01`;
  const years = [...new Set([from.getFullYear(), now.getFullYear(), new Date(+now + 300 * DAY).getFullYear()])];
  const jobs = years.flatMap(y => LISTS.map(l => [l, y])).sort((a, b) => LISTS.indexOf(a[0]) - LISTS.indexOf(b[0]));
  let missing = 0;
  const { got, late } = await soon(jobs.map(([l, y]) => list(l, y).catch(e => { missing++; throw e; }))), all = new Map();
  got.forEach((l, i) => { for (const f of l) {
    if (/^untitled/i.test(f.title)) continue;
    if (f.date ? f.date < first : (f.month ?? '9') < first.slice(0, 7)) continue;
    if (!f.date && !f.month && jobs[i][1] < now.getFullYear()) continue;
    const key = f.title.toLowerCase() + (f.date ?? ''), have = all.get(key), [, lang, group] = jobs[i][0];
    // Made in several languages: one entry that says so
    if (have) { if (!have.langs.includes(lang)) { have.langs.push(lang); have.groups.push(group); } } else all.set(key, { ...f, langs: [lang], groups: [group] });
  } });
  const every = [...all.values()], dated = new Set(every.filter(f => f.date).map(f => f.title.toLowerCase()));
  return { at: Date.now(), late, missing, films: every.filter(f => f.date).sort((a, b) => a.date.localeCompare(b.date) || !!b.wiki - !!a.wiki), undated: every.filter(f => !f.date && !dated.has(f.title.toLowerCase())) };
}
