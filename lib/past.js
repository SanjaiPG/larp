// What happened on a day in history: Wikipedia's "On this day" (CC BY-SA 4.0) and Wikidata's film dates (CC0).
import { placesIn } from './feeds.js';
import { DISTRICTS, STATES, districtsIn, statesIn } from './india.js';
import { PLACES } from './places.js';

const DAY = 864e5, two = n => String(n).padStart(2, '0');
// Dates the open data leaves out, each checked against its Wikipedia article: [MM-DD, year, kind, text, article, lat, lon]
const HOME = [
  ['08-22', 1639, 'event', 'The East India Company buys the strip of coast that becomes Madras, now celebrated as Madras Day.', 'Madras Day', 13.08, 80.28],
  ['12-11', 1882, 'birth', 'Subramania Bharati, Tamil poet and freedom fighter', 'Subramania Bharati', 9.17, 77.87], ['12-22', 1887, 'birth', 'Srinivasa Ramanujan, mathematician', 'Srinivasa Ramanujan', 11.34, 77.72],
  ['10-15', 1931, 'birth', 'A. P. J. Abdul Kalam, scientist and 11th President of India', 'A. P. J. Abdul Kalam', 9.29, 79.31], ['12-12', 1950, 'birth', 'Rajinikanth, actor', 'Rajinikanth'], ['11-07', 1954, 'birth', 'Kamal Haasan, actor and filmmaker', 'Kamal Haasan', 9.55, 78.59],
  ['01-06', 1967, 'birth', 'A. R. Rahman, composer', 'A. R. Rahman', 13.08, 80.27], ['12-11', 1969, 'birth', 'Viswanathan Anand, five-time world chess champion', 'Viswanathan Anand'], ['05-29', 2006, 'birth', 'Gukesh Dommaraju, world chess champion', 'Gukesh Dommaraju', 13.08, 80.27],
  ['06-25', 1983, 'event', 'India win their first Cricket World Cup, beating the West Indies at Lord’s.', '1983 Cricket World Cup final', 51.53, -0.17], ['04-02', 2011, 'event', 'India beat Sri Lanka in Mumbai to win the Cricket World Cup.', '2011 Cricket World Cup final', 18.94, 72.83],
  ['09-24', 2014, 'event', 'India’s Mars Orbiter Mission, Mangalyaan, enters orbit around Mars.', 'Mars Orbiter Mission', 13.03, 77.57], ['08-23', 2023, 'event', 'Chandrayaan-3 lands near the Moon’s south pole, a first for any country.', 'Chandrayaan-3', 13.03, 77.57],
  ...[['04-09', 1948, 'Chandralekha', 'Chandralekha (1948 film)'], ['10-17', 1952, 'Parasakthi', 'Parasakthi (1952 film)'], ['10-21', 1987, 'Nayakan'], ['11-05', 1991, 'Thalapathi'], ['08-15', 1992, 'Roja', 'Roja (film)'], ['01-12', 1995, 'Baashha'], ['10-23', 1995, 'Muthu', 'Muthu (1995 film)'], ['05-09', 1996, 'Indian', 'Indian (1996 film)'], ['04-17', 2004, 'Ghilli'], ['06-15', 2007, 'Sivaji: The Boss', 'Sivaji (film)'], ['10-01', 2010, 'Enthiran'], ['06-03', 2022, 'Vikram', 'Vikram (2022 film)'], ['10-19', 2023, 'Leo', 'Leo (2023 Indian film)']].map(([d, y, t, a]) => [d, y, 'film', t, a ?? t])
];
const words = t => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []), shared = (a, b) => { const w = words(b); return [...words(a)].filter(x => w.has(x)).length; };
const wiki = t => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'));
const NOT = /\b(American|Northwest|West|French and) Indian|Indian (War|Territory|Reservation|Removal)|Indiana\b/g;
const isIndian = t => /\b(India|Indian|Tamil|Madras|Chennai|Bombay|Mumbai|Delhi|Calcutta|Kolkata|Bengal|Hyderabad|Punjab|Kerala|Mysore|Mughal|Maratha|Chola)\b/.test(t.replace(NOT, ''));
const byCode = Object.fromEntries(PLACES.map(p => [p.code, p]));

/** Where an event happened: its article's own position, else a place named in the text. */
export function locate(text, pages = []) {
  const p = pages.find(p => p.coordinates); if (p) return { lat: p.coordinates.lat, lon: p.coordinates.lon };
  const india = isIndian(text), a = india && (DISTRICTS.find(d => d.id === districtsIn(text)[0]) ?? STATES.find(s => s.id === statesIn(text)[0])) || byCode[placesIn(text)[0]];
  return a ? { lat: a.lat, lon: a.lon } : {};
}
export function tidyDay(raw) {
  const picture = pages => pages.map(p => p.thumbnail?.source).find(u => u?.includes('/wikipedia/commons/')) ?? null; // free pictures only
  const make = (e, kind) => { const pages = e.pages ?? []; return { year: e.year, kind, text: e.text, ...(kind === 'event' ? locate(e.text, pages) : {}), image: picture(pages), url: pages[0]?.content_urls?.desktop?.page ?? null, india: isIndian(e.text) || kind === 'event' && pages.some(p => isIndian(p.description ?? '')) }; };
  const key = new Set((raw.selected ?? []).map(e => e.year + (e.pages?.[0]?.title ?? '')));
  return [...(raw.events ?? []).map(e => ({ ...make(e, 'event'), top: key.has(e.year + (e.pages?.[0]?.title ?? '')) })), ...['births', 'deaths'].flatMap(k => (raw[k] ?? []).map(e => make(e, k.slice(0, -1))).filter(e => e.india))].filter(e => Number.isFinite(e.year) && e.text);
}
const FILMS = (m, d) => `SELECT ?film ?name ?date ?lang ?links ?page WHERE {
 VALUES (?l ?lang) { (wd:Q5885 "Tamil") (wd:Q1568 "Hindi") (wd:Q8097 "Telugu") (wd:Q36236 "Malayalam") (wd:Q33673 "Kannada") }
 ?film wdt:P364 ?l; wdt:P31 wd:Q11424; p:P577/psv:P577 ?v; wikibase:sitelinks ?links; rdfs:label ?name.
 ?v wikibase:timeValue ?date; wikibase:timePrecision 11 .
 FILTER(MONTH(?date)=${m} && DAY(?date)=${d} && LANG(?name)="en")
 OPTIONAL { ?page schema:about ?film; schema:isPartOf <https://en.wikipedia.org/> }
}`;
export function tidyFilms(json) {
  const out = new Map();
  for (const b of json.results.bindings) {
    const year = +b.date.value.slice(0, 4), id = b.film.value, have = out.get(id);
    if (have) { have.year = Math.min(have.year, year); if (!have.langs.includes(b.lang.value)) have.langs.push(b.lang.value); }
    else out.set(id, { year, kind: 'film', text: b.name.value, langs: [b.lang.value], links: +b.links.value, url: b.page?.value ?? null, india: true });
  }
  return [...out.values()].sort((a, b) => b.links - a.links);
}

let turn = 0; // two requests at a time, so a second choice does not wait for the first
/** `cached` and `polite` do the fetching, so this runs both on the server and in the browser. */
export async function past(day, { cached, polite } = {}) {
  const [, m, d] = /^(\d\d)-(\d\d)$/.exec(day ?? '') ?? []; if (!m || +m < 1 || +m > 12 || +d < 1 || +d > new Date(2024, +m, 0).getDate()) return null;
  const jobs = [
    cached('past2:' + day, 2 * DAY, async () => tidyDay(JSON.parse(await polite(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${m}/${d}`, 'wiki-days' + (turn ^= 1))))),
    cached('pastfilm1:' + day, 2 * DAY, async () => tidyFilms(JSON.parse(await polite('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(FILMS(+m, +d))))))
  ];
  // The film search can be slow, so it may come with a later call
  const films = jobs[1].then(value => ({ value, state: 'ready' }), () => ({ state: 'down' }));
  const events = await jobs[0], film = await Promise.race([films, new Promise(f => setTimeout(f, 1200, { state: 'late' }))]);
  const home = HOME.filter(h => h[0] === day).map(([, year, kind, text, article, lat, lon]) => ({ year, kind, text, lat, lon, url: wiki(article), india: true, top: true, ...(kind === 'film' && { langs: ['Tamil'], links: 99 }) }));
  const same = (a, b) => a.year === b.year && a.kind === b.kind && (a.url && b.url && decodeURIComponent(a.url) === decodeURIComponent(b.url) || a.text.slice(0, 14).toLowerCase() === b.text.slice(0, 14).toLowerCase() || a.kind === 'event' && shared(a.text, b.text) >= 3);
  const list = [...events, ...(film.value ?? [])].filter(e => { const h = home.find(h => same(h, e)); if (h) h.image ??= e.image; return !h; });
  return { day, films: film.state, items: [...home, ...list].filter(e => e.year < new Date().getFullYear()).sort((a, b) => a.year - b.year) };
}
