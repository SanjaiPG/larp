// Reading and tidying news feeds. Pure functions, no network.
import { PLACES } from './places.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—' };
export const decode = s => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
const clean = s => decode(decode((s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1];
const web = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };

export function parseFeed(xml, { source, cat } = {}) {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].flatMap(([x]) => {
    let title = clean(tag(x, 'title'));
    const from = clean(tag(x, 'source')) || source || '';
    const url = web(clean(tag(x, 'link')) || decode(x.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? ''));
    const time = Date.parse(clean(tag(x, 'pubDate') ?? tag(x, 'published') ?? tag(x, 'dc:date') ?? tag(x, 'updated')));
    if (!title || !url || !time || isListing(title)) return [];
    if (tag(x, 'source') && title.endsWith(' - ' + from)) title = title.slice(0, -from.length - 3);
    const pics = [...x.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/g)].map(([m]) => ({ url: web(decode(m.match(/\burl="([^"]+)"/)?.[1] ?? '')), w: +(m.match(/\bwidth="(\d+)"/)?.[1] ?? 0), m }))
      .filter(p => p.url && !/type="(audio|video)/.test(p.m)).sort((a, b) => b.w - a.w);
    const image = pics[0]?.url.replace('/ace/standard/240/', '/ace/standard/800/') ?? null; // BBC lists only thumbnails
    return [{ title, url, source: from, time: Math.min(time, Date.now()), cat, image }];
  });
}

/** Betting pages, fixtures and "how to watch" listings are not news. */
export const isListing = t => /\b(live betting|betting tips|odds|lineups?|TV schedule|simulated reality|SRL|h2h|head to head|how to watch|live streams?|live score|promo code)\b|\bvs?\.? .*\bon \d{1,2} \w{3}\b/i.test(t);

const STOP = new Set('the and for with from that this after over into will says said has have are was his her its their what how why who amid than out new about before'.split(' '));
const words = t => new Set((t.toLowerCase().replace(/['’]s\b/g, '').match(/[\p{L}\p{M}\d]{3,}/gu) ?? []).filter(w => !STOP.has(w)));
/** Merge reports of one event. The newest pictured report leads; the rest count as coverage. */
export function merge(list) {
  const groups = [];
  for (const s of [...list].sort((a, b) => !!b.image - !!a.image || b.time - a.time)) {
    const w = words(s.title);
    const g = groups.find(g => { let n = 0; for (const x of w) if (g.w.has(x)) n++; const share = n / Math.min(w.size, g.w.size); return n >= 4 && share >= 0.6 || n >= 3 && share >= 0.8 || g.s.title === s.title; });
    if (!g) groups.push({ w, s: { ...s }, from: new Set([s.source]) });
    else { g.from.add(s.source); g.s.time = Math.max(g.s.time, s.time); }
  }
  return groups.map(g => ({ ...g.s, outlets: g.from.size }));
}
/** Fresh and widely reported first. */
export const rank = (list, now = Date.now()) => [...list].sort((a, b) => heat(b, now) - heat(a, now));
const heat = (s, now) => (1 + Math.log2(s.outlets ?? 1)) / ((now - s.time) / 36e5 + 6) ** 0.8;

// Names that mark a headline as being about a place. Case matters: "Turkey" is also dinner.
const ALSO = {
  US: 'U.S.|American|Americans|Supreme Court|Washington|New York|California|Texas|Hollywood', GB: 'UK|Britain|British|England|Scotland|Wales|London', CA: 'Canadian|Toronto', MX: 'Mexican', CU: 'Cuban', CO: 'Colombian', VE: 'Venezuelan', AR: 'Argentine|Argentinian|Buenos Aires', BR: 'Brazilian|Rio de Janeiro', CL: 'Chilean', PE: 'Peruvian', IE: 'Irish|Dublin', FR: 'French|Paris', ES: 'Spanish|Madrid|Barcelona', PT: 'Portuguese|Lisbon', DE: 'German|Berlin|Munich', NL: 'Dutch|Amsterdam', IT: 'Italian|Rome|Milan', CH: 'Swiss', AT: 'Austrian|Vienna', PL: 'Polish|Warsaw', CZ: 'Czech|Prague', RO: 'Romanian', GR: 'Greek|Athens', SE: 'Swedish|Stockholm', NO: 'Norwegian|Oslo', FI: 'Finnish|Helsinki', DK: 'Danish|Copenhagen', UA: 'Ukrainian|Kyiv', RU: 'Russian|Moscow|Kremlin', TR: 'Türkiye|Turkish|Istanbul|Ankara', IL: 'Israeli', SA: 'Saudi|Riyadh', AE: 'UAE|Dubai|Abu Dhabi', IQ: 'Iraqi', IR: 'Iranian|Tehran', EG: 'Egyptian|Cairo', MA: 'Moroccan', NG: 'Nigerian|Lagos', GH: 'Ghanaian', KE: 'Kenyan|Nairobi', ET: 'Ethiopian', ZA: 'South African|Johannesburg|Cape Town', PK: 'Pakistani|Karachi', IN: 'Indian|Delhi|Mumbai|Bollywood', BD: 'Bangladeshi|Dhaka', LK: 'Sri Lankan', NP: 'Nepali', TH: 'Thai|Bangkok', VN: 'Vietnamese|Hanoi', MY: 'Malaysian', ID: 'Indonesian|Jakarta', PH: 'Philippine|Filipino|Manila', TW: 'Taiwanese|Taipei', JP: 'Japanese|Tokyo', KR: 'South Korean|Seoul|K-pop', CN: 'Chinese|Beijing|Shanghai|Hong Kong', AU: 'Australian|Sydney|Melbourne|Ashes', NZ: 'All Blacks', SG: 'Singaporean', BE: 'Belgian|Brussels', HU: 'Hungarian|Budapest', RS: 'Serbian', BG: 'Bulgarian', HR: 'Croatian', DO: 'Dominican', KW: 'Kuwaiti'
};
const quote = s => s.replace(/[.]/g, '\\.');
const NAMES = PLACES.map(p => [p.code, new RegExp(`(?<![\\p{L}\\d])(${[...(p.code === 'TR' || p.code === 'US' ? [] : [p.name]), ...(ALSO[p.code]?.split('|') ?? [])].map(quote).join('|')})(?![\\p{L}\\d])`, 'u')]);
export const placesIn = title => NAMES.filter(([, re]) => re.test(title)).map(([c]) => c);

/** Search terms that name a place in a headline. */
export function placeQuery(p) {
  const n = { US: ['U.S.', 'American'], GB: ['UK', 'British'], TR: ['Türkiye', 'Turkish'], AE: ['UAE', 'Dubai'] }[p.code] ?? [p.name, ALSO[p.code]?.split('|')[0]];
  return '(' + n.filter(Boolean).map(x => `intitle:"${x}"`).join(' OR ') + ')';
}

export const CATS = {
  tech: { ask: '(technology OR AI OR startup OR software OR chip OR cyber)', re: /\b(tech\w*|AI|A\.I\.|startups?|software|chips?|semiconductor\w*|cyber\w*|apps?|robot\w*|smartphones?|iPhone|Google|Apple|Microsoft|OpenAI|Nvidia|Meta|TikTok|data cent(?:er|re)s?|satellites?|quantum|5G|6G|hack\w*|chatbots?)\b/i },
  movies: { ask: '(movie OR film OR cinema OR "box office" OR actor)', re: /\b(movies?|films?|cinemas?|box office|actors?|actress|director|Netflix|Oscars?|Bollywood|Hollywood|trailer|screenplay|filmmakers?)\b/i },
  music: { ask: '(song OR album OR singer OR music OR concert)', re: /\b(songs?|albums?|singers?|musi\w+|concerts?|rappers?|bands?|K-pop|Eurovision|Spotify|Grammys?|tour dates|DJ|orchestra|opera)\b/i },
  law: { ask: '(court OR judge OR lawsuit OR verdict OR "new law" OR legislation)', re: /\b(courts?|judges?|lawsuits?|sue[sd]?|verdicts?|laws?|legislat\w+|trial|jail\w*|sentenced|convict\w*|prosecut\w*|ruling|bill|appeals?|legal|lawyers?|constitution\w*|ban(?:s|ned)?)\b/i },
  sports: { ask: '(football OR soccer OR cricket OR basketball OR tennis OR Olympic OR championship OR league)', re: /\b(football\w*|soccer|cricket\w*|basketball|tennis|Olympi\w+|champion\w*|league|cup|match|coach|goals?|NBA|NFL|FIFA|UEFA|rugby|hockey|golf|boxing|F1|Grand Prix|T20|ODI|Test series|midfielder|striker|squad|medal\w*|athlet\w*|marathon|sports?)\b/i }
};
/** Best-guess subject of a headline, or null. */
export function subject(title) {
  title = title.replace(/\bMATCH\b|\b[Ww]orld-class\b/g, ''); // the MATCH Act is not a match
  let best = null, top = 0;
  for (const [c, { re }] of Object.entries(CATS)) { const n = (title.match(new RegExp(re.source, 'gi')) ?? []).length; if (n > top) { top = n; best = c; } }
  return best;
}
