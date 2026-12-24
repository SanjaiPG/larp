// The India and Tamil Nadu editions.
import { CATS, subject } from './feeds.js';
import { feed, google, tidy } from './news.js';
import { DISTRICTS, STATES, districtsIn, statesIn, subjectTamil } from './india.js';

const MIN = 6e4, DAY = 864e5;
const hindu = p => `https://www.thehindu.com/${p}/feeder/default.rss`;
const en = q => google(q, 'en-IN', 'IN', 'en'), ta = q => google(q, 'ta', 'IN', 'ta');
// [source, address, subject if the feed has just one, home district]
const EDITIONS = {
  in: {
    areas: STATES, find: statesIn,
    feeds: [
      ['The Hindu', hindu('news/national')], ['The Indian Express', 'https://indianexpress.com/section/india/feed/'], ['NDTV', 'https://feeds.feedburner.com/ndtvnews-india-news'], ['BBC', 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml'],
      ['The Hindu', hindu('entertainment/movies'), 'movies'], ['The Hindu', hindu('sport/cricket'), 'sports'],
      ['', en('intitle:India (startup OR AI OR ISRO OR tech OR semiconductor) when:2d'), 'tech'], ['', en('(Bollywood OR "Indian music" OR "A.R. Rahman" OR "Arijit Singh" OR Anirudh) (song OR album OR concert) when:4d'), 'music'],
      ['', en('("Supreme Court" OR "High Court") India when:1d'), 'law'], ['', en('India (hockey OR badminton OR chess OR kabaddi OR football) when:3d'), 'sports']
    ],
    areaQuery: a => en(`(${[a.name, ...a.also.slice(0, 2)].map(n => `intitle:"${n}"`).join(' OR ')}) when:3d`)
  },
  tn: {
    areas: DISTRICTS, find: districtsIn,
    feeds: [
      ['The Hindu', hindu('news/national/tamil-nadu')], ['The Hindu', hindu('news/cities/chennai'), null, 'chennai'], ['The Hindu', hindu('news/cities/Madurai'), null, 'madurai'], ['The Hindu', hindu('news/cities/Coimbatore'), null, 'coimbatore'], ['The Hindu', hindu('news/cities/Tiruchirapalli'), null, 'tiruchirappalli'],
      ['The Indian Express', 'https://indianexpress.com/section/cities/chennai/feed/'], ['', en('"Tamil Nadu" when:1d')],
      ['', en('(Kollywood OR "Tamil film" OR "Tamil movie" OR "Tamil cinema") when:3d'), 'movies'], ['', en('(Anirudh OR Ilaiyaraaja OR "A.R. Rahman" OR "Tamil song" OR "Margazhi" OR Carnatic) when:4d'), 'music'],
      ['', en('"Madras High Court" when:2d'), 'law'], ['', en('(Chennai OR "Tamil Nadu") (startup OR AI OR tech OR semiconductor OR electronics) when:3d'), 'tech'],
      ['', en('(CSK OR "Chennai Super Kings" OR "Tamil Nadu" OR Chennai) (cricket OR chess OR football OR kabaddi OR jallikattu) when:3d'), 'sports']
    ],
    areaQuery: a => en(`(${[a.name, ...a.also.slice(0, 2)].map(n => `intitle:"${n}"`).join(' OR ')}) "Tamil Nadu" when:5d`)
  },
  ta: {
    areas: DISTRICTS, find: districtsIn, tamil: true,
    feeds: [
      ['BBC தமிழ்', 'https://feeds.bbci.co.uk/tamil/rss.xml'], ['', ta('தமிழ்நாடு when:1d')], ['', ta('தமிழக when:1d')], ['', ta('தமிழ் சினிமா when:2d'), 'movies'], ['', ta('(பாடல் OR இசையமைப்பாளர் OR கச்சேரி) when:3d'), 'music'],
      ['', ta('(உயர் நீதிமன்றம் OR ஐகோர்ட்) when:2d'), 'law'], ['', ta('(தொழில்நுட்பம் OR செயற்கை நுண்ணறிவு OR இஸ்ரோ) when:3d'), 'tech'], ['', ta('(கிரிக்கெட் OR விளையாட்டு) when:2d'), 'sports'],
      ['', ta('(மதுரை OR கோவை OR திருச்சி OR சேலம் OR நெல்லை) when:1d')]
    ],
    areaQuery: a => ta(`${a.ta} when:4d`)
  }
};

const NOT_NEWS = /^(Facebook|YouTube|Instagram|x\.com)$/i, HASHTAGS = /#\S+.*#\S+/;
function label(list, ed, cat, home, fixed) {
  return list.filter(s => Date.now() - s.time < 5 * DAY && !NOT_NEWS.test(s.source) && !HASHTAGS.test(s.title)
    && (!ed.tamil || /[\u0b80-\u0bff]/.test(s.title))).map(s => {
    // A one-subject search can still return strays; a headline plainly about something else moves
    const seen = ed.tamil ? subjectTamil(s.title) : subject(s.title), found = ed.find(s.title);
    return { ...s, cat: (fixed ? cat : cat && seen) || cat || seen || 'news', areas: found.length ? found : home ? [home] : [] };
  });
}
const ORDER = ['news', ...Object.keys(CATS)];
const arrange = (list, each) => { const seen = new Set(); return ORDER.flatMap(c => tidy(list.filter(s => s.cat === c), each)).filter(s => !seen.has(s.url) && seen.add(s.url)); };

async function gather(id) {
  const ed = EDITIONS[id];
  const got = await Promise.allSettled(ed.feeds.map(([source, url], i) => feed(`${id}${i}`, url, { source }, 10 * MIN)));
  if (got.every(g => g.status === 'rejected')) throw new Error('No sources');
  return got.flatMap((g, i) => label(g.value ?? [], ed, ed.feeds[i][2], ed.feeds[i][3], !!ed.feeds[i][0]));
}
export async function edition(id) {
  const ed = Object.hasOwn(EDITIONS, id) && EDITIONS[id]; if (!ed) return null;
  const all = arrange(await gather(id), 200);
  const areas = ed.areas.map(a => {
    const l = all.filter(s => s.areas.includes(a.id)).sort((x, y) => y.time - x.time), n = { all: l.length }, top = { all: l[0] };
    for (const c of ORDER) { const x = l.filter(s => s.cat === c); n[c] = x.length; top[c] = x[0]; }
    return { id: a.id, name: a.name, ta: a.ta, lat: a.lat, lon: a.lon, n, top };
  });
  const each = {}; // cap what is sent, after counting
  return { at: Date.now(), areas, stories: all.filter(s => (each[s.cat] = (each[s.cat] ?? 0) + 1) <= 40) };
}
export async function area(id, name) {
  const ed = Object.hasOwn(EDITIONS, id) && EDITIONS[id], a = ed && ed.areas.find(a => a.id === name); if (!a) return null;
  const [base, more] = await Promise.allSettled([gather(id), feed(`${id}-${a.id}`, ed.areaQuery(a), {}, 20 * MIN)]);
  if (base.status === 'rejected' && more.status === 'rejected') throw new Error('No sources');
  const list = [...(base.value ?? []), ...label(more.value ?? [], ed, null, a.id)].filter(s => s.areas.includes(a.id));
  return { at: Date.now(), stories: arrange(list, 25) };
}
