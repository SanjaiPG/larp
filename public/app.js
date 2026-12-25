import { createGlobe, calmMotion } from './globe.js';
import { createFlatMap } from './flatmap.js';
import { createCatchup } from './catchup.js';
import { createFilms } from './films.js';
import { createPast } from './past.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ready = !!document.querySelector('meta[name=larp]'); // a ready-made site, with no server
const get = ready ? (await import('./static.js')).get : async u => { const r = await fetch(u), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const NEWS = '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.500h7M7 16h4"/>';
const CATS = { ai: 'AI', code: 'Coding', tech: 'Tech', gaming: 'Gaming', movies: 'Movies', music: 'Music', sports: 'Sports', auto: 'Cars & bikes', wow: 'Crazy stuff', space: 'Space', startups: 'Startups', careers: 'Jobs', law: 'Law' };
const ICON = {
  all: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
  tech: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  movies: '<path d="M3 10h18v10H3zM3 10l1-5 17-2 0 4zM9 4.500l2 4M15 3.700l2 4"/>',
  music: '<circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/>',
  law: '<path d="M12 3v18M7 21h10M4 7h16M6 7l-3 7h6zM18 7l-3 7h6z"/>',
  sports: '<circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.500 4.500h-5L8 11zM12 3v5M16 11l4.500-1.500M14.500 15.500l3 4M9.500 15.500l-3 4M8 11 3.500 9.500"/>'
};
ICON.news = NEWS;
Object.assign(ICON, {
  ai: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.500 18.500h5"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.500 4l-3 16"/>',
  gaming: '<path d="M7 7h10a5 5 0 0 1 4.500 7l-1.500 3.500a2 2 0 0 1-3.300.6L14 15h-4l-2.700 3.100a2 2 0 0 1-3.300-.6L2.500 14A5 5 0 0 1 7 7zM8 9.500v3M6.500 11h3M16 11h.01"/>',
  auto: '<path d="M4 16v-4l2.500-5h11L20 12v4zM4 12h16M6 16v2.500M18 16v2.500M7.500 14h1M15.500 14h1"/>',
  wow: '<path d="M9 18h6M10 21h4M8 14.500a6 6 0 1 1 8 0c-.7.700-1 1.500-1 2.500H9c0-1-.3-1.800-1-2.500zM12 8v3M12 13.500v.01"/>',
  space: '<circle cx="12" cy="12" r="5"/><path d="M7.500 14.500c-4 2-6 4-5 5s7-1.500 12-6 8-8.500 7-9.500-3.500.5-6.500 2.500"/>',
  startups: '<path d="M5 15c-1.500 1-2 5-2 5s4-.5 5-2M9 15l-3-3c2-6 6-9 14-9 0 8-3 12-9 14zM14.500 9.500h.01"/>',
  careers: '<path d="m2 9 10-5 10 5-10 5zM6 11.500V17c3 2.500 9 2.500 12 0v-5.500M22 9v6"/>'
});
const icon = c => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[c] ?? ICON.all}</svg>`;
const TA = { all: 'அனைத்தும்', news: 'செய்திகள்', tech: 'தொழில்நுட்பம்', movies: 'சினிமா', music: 'இசை', films: 'புதுப் படங்கள்', ai: 'ஏஐ', code: 'நிரலாக்கம்', gaming: 'கேமிங்', auto: 'வாகனங்கள்', wow: 'வினோதம்', space: 'அறிவியல்', startups: 'ஸ்டார்ட்அப்', careers: 'வேலை & கல்வி', law: 'சட்டம்', sports: 'விளையாட்டு' };
let mode = 'tn', lang = 'en'; try { mode = localStorage.mode ?? 'tn'; lang = /ta/.test(localStorage.lang) ? 'ta' : 'en'; } catch {}
if (!['tn', 'in', 'world', 'past'].includes(mode)) mode = 'tn';
const tamil = () => mode === 'tn' && lang === 'ta';
const edId = () => tamil() ? 'ta' : mode;
const say = (e, t) => tamil() ? t : e;
const catName = c => tamil() ? TA[c] : c === 'all' ? 'All' : c === 'news' ? 'News' : c === 'films' ? 'Releases' : c === 'movies' && mode === 'tn' ? 'Kollywood' : CATS[c];
const cats = () => ['news', ...Object.keys(CATS)].flatMap(c => c === 'movies' ? [c, 'films'] : [c]);
const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); if (tamil()) return m < 60 ? `${m} நிமிடம் முன்` : m < 1440 ? `${Math.round(m / 60)} மணி நேரம் முன்` : `${Math.round(m / 1440)} நாள் முன்`;
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`; };

const [topo, places] = await Promise.all([get('/vendor/world.json'), get('/api/places')]);
const byCode = Object.fromEntries(places.map(p => [p.code, p]));
$('countries').innerHTML = places.map(p => p.name).sort().map(n => `<option value="${n}">`).join('');

const editions = {}; // id -> data or { error }
let cat = 'all', world = null, open = null, ticket = 0; // open: { place } or { query }, plus data or error

/* Panel */
function meta(s, showPlace = true) {
  const names = editions[edId()]?.areas;
  const where = !showPlace ? '' : s.areas ? s.areas.slice(0, 2).map(i => { const a = names?.find(a => a.id === i); return a ? (tamil() ? a.ta : a.name) : ''; }).filter(Boolean).join(', ') : (s.places ?? []).slice(0, 2).map(c => byCode[c].name).join(', ');
  const fresh = Date.now() - s.time < 108e5;
  return `<span class="meta"><span class="${fresh ? 'now' : ''}">${ago(s.time)}</span>, ${esc(s.source)}${s.outlets > 1 ? say(` and ${s.outlets - 1} more`, ` மற்றும் ${s.outlets - 1}`) : ''}${where ? `, ${where}` : ''}</span>`;
}
const link = (s, cls, inner) => `<a class="${cls}" ${/[\u0b80-\u0bff]/.test(s.title) ? 'lang="ta"' : ''} href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
const pic = s => s.image ? `<img src="${esc(s.image)}" alt="" loading="lazy">` : '';
const story = (s, p) => link(s, 'story', `<span><b>${esc(s.title)}</b>${meta(s, p)}</span>${pic(s)}`);
const lead = (s, p) => link(s, 'lead', `${pic(s).replace(' loading="lazy"', '')}<b>${esc(s.title)}</b>${meta(s, p)}`);
const waiting = '<div class="wait"></div>'.repeat(6);

function listHTML(stories, showPlace) {
  const of = c => stories.filter(s => s.cat === c);
  if (cat !== 'all') {
    const l = of(cat); if (!l.length) return `<p>${say(`No ${catName(cat)} headlines found here this week.`, 'இந்த வாரம் செய்திகள் எதுவும் கிடைக்கவில்லை.')}</p>`;
    const top = l.slice(0, 6).find(s => s.image) ?? l[0];
    return lead(top, showPlace) + l.filter(s => s !== top).map(s => story(s, showPlace)).join('');
  }
  const top = stories.filter(s => s.image && Date.now() - s.time < 864e5).sort((a, b) => b.outlets - a.outlets || b.time - a.time)[0];
  return (top ? lead(top, showPlace) : '') + cats().map(c => { const l = of(c).filter(s => s !== top); return !l.length ? '' : `<div class="sec"><h3>${icon(c)}${catName(c)}</h3>${l.length > 4 ? `<button data-cat="${c}">${say('See all', 'மேலும்')}</button>` : ''}</div>${l.slice(0, 4).map(s => story(s, showPlace)).join('')}`; }).join('') || (top ? '' : `<p>${say('No headlines found this week.', 'செய்திகள் எதுவும் கிடைக்கவில்லை.')}</p>`);
}
// Thirukkural 423, on hearing news
const KURAL = '<div class="kural"><p lang="ta">எப்பொருள் யார்யார்வாய்க் கேட்பினும் அப்பொருள்<br>மெய்ப்பொருள் காண்ப தறிவு.</p><span>Whatever you hear, and whoever says it, wisdom is finding the truth in it. Thirukkural 423</span></div>';
function render(top = true) {
  $('cats').hidden = mode === 'past';
  if (mode === 'past') { const v = $('view'), y = v.scrollTop, was = v.contains(document.activeElement) ? document.activeElement : null, held = was?.dataset.month ? `[data-month="${was.dataset.month}"]` : was?.dataset.day || was?.matches('.pdate') ? '.pdate' : was?.dataset.shift ? `[data-shift="${was.dataset.shift}"]` : null; v.innerHTML = past.html(); if (held) v.querySelector(held)?.focus({ preventScroll: true }); v.scrollTop = top ? 0 : y; for (const im of v.querySelectorAll('img')) im.onerror = () => im.remove(); return; }
  $('cats').innerHTML = ['all', ...cats()].map(c => `<button role="tab" aria-selected="${c === cat}" data-cat="${c}">${catName(c)}</button>`).join('');
  const v = $('view'), y = v.scrollTop, home = mode === 'world' ? world : editions[edId()], d = open ? open.data : home, title = (open?.area && (tamil() ? open.area.ta : open.area.name)) ?? open?.place?.name ?? (open && `“${open.query}”`);
  let body;
  if (cat === 'films') body = '';
  else if ((open ?? home)?.error) body = `<p>${esc((open ?? home).error)}</p><button class="back" data-retry>Try again</button>`;
  else if (!d || (!d.stories.length && d.late)) body = waiting;
  else if (open?.query) { const l = cat === 'all' ? d.stories : d.stories.filter(s => s.cat === cat); body = l.map(s => story(s)).join('') || `<p>Nothing found in ${ready ? 'the latest headlines' : 'the past two weeks'}. Try fewer words, or the All tab.</p>`; }
  else body = listHTML(d.stories, !open);
  if (cat === 'films') { const at = document.activeElement?.closest('#view button')?.dataset, sel = at && Object.entries(at).map(([k, x]) => `[data-${k}="${CSS.escape(x)}"]`)[0]; v.innerHTML = films.html(); v.scrollTop = top ? 0 : y; if (sel) v.querySelector(sel)?.focus({ preventScroll: true }); return; }
  if (cat === 'movies' && !open) body = `<button class="toFilms" data-cat="films"><b>${say('Film releases', 'புதுப் படங்கள்')}</b><span>${films.soon() ? say(`${films.soon()} out this week`, `இந்த வாரம் ${films.soon()}`) : say('See what’s coming', 'பார்க்க')}</span></button>` + body;
  v.innerHTML = (open ? `<button class="back" data-back>${mode === 'world' ? 'Back to world news' : mode === 'in' ? 'Back to India' : say('Back to all Tamil Nadu', 'தமிழ்நாடு முழுவதும்')}</button>` : '') + (open || mode !== 'world' ? `<div class="top"><h2 ${tamil() ? 'lang="ta"' : ''}>${esc(title || say(mode === 'in' ? 'India today' : 'Tamil Nadu today', 'இன்றைய தமிழ்நாடு'))}</h2>${mode === 'tn' ? `<div class="lang" role="group" aria-label="Language"><button data-lang="en" aria-pressed="${lang === 'en'}">English</button><button data-lang="ta" lang="ta" aria-pressed="${lang === 'ta'}">தமிழ்</button></div>` : ''}</div>` : '') + body + (d && mode === 'tn' && !open ? KURAL : '') + (d ? `<p class="foot">Headlines link to the original publisher. ${ready ? 'Collected every hour from publishers’ own feeds.' : mode === 'in' ? 'From The Hindu, The Indian Express, NDTV, BBC and Google News.' : mode === 'tn' ? 'From The Hindu, The Indian Express, BBC Tamil and Google News.' : open ? 'From Google News.' : 'From BBC, the Guardian, trade press and Google News.'} Subjects are sorted automatically, so a few may be misfiled.${mode === 'world' ? '' : ' State outlines: Victor Cazanave, CC BY 4.0.'}</p>` : '');
  v.scrollTop = top ? 0 : y;
  for (const im of v.querySelectorAll('img')) im.onerror = () => im.remove();
}

const films = createFilms({ get, esc, changed: () => { if (cat === 'films' || cat === 'movies' && !open) render(false); }, news: title => { cat = 'all'; show({ query: title }); } });
const topic = () => cat === 'films' ? 'all' : cat; // the map keeps its news

/* Globe */
const flat = createFlatMap({
  stage: $('stage'), onArea: a => show({ area: a }),
  onHover: (text, e) => { const tip = $('tip'); tip.hidden = !text || e.pointerType === 'touch'; if (tip.hidden) return; const r = $('stage').getBoundingClientRect(); tip.textContent = text; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 230) + 'px'; tip.style.top = e.clientY - r.top + 14 + 'px'; }
});
function paintFlat() {
  const d = editions[edId()]; if (!d?.areas) return flat.clear();
  flat.draw({ kind: mode, areas: d.areas, cat: topic(), tamil: tamil(), chosen: open?.area?.id, note: n => say(`${n} ${n === 1 ? 'story' : 'stories'}`, `${n} செய்திகள்`) });
}
const count = p => { const w = world?.places?.[p.code]; return w ? (topic() === 'all' ? Object.values(w).reduce((a, x) => a + x.n, 0) : w[topic()]?.n ?? 0) : null; };
const SHADES = ['#c3cce6', '#dbe1f1', '#eef1f9', '#ffffff'];
const fill = p => { const n = count(p); if (n == null) return '#aab5d6'; const k = topic() === 'all' ? 3 : 1; return SHADES[n > 12 * k ? 3 : n > 5 * k ? 2 : n > 0 ? 1 : 0]; };
function paint() {
  if (mode === 'past') return; // the time machine draws its own pins
  if (mode !== 'world') return paintFlat();
  if (!world?.stories) return;
  const best = places.flatMap(p => {
    const w = world.places[p.code]; if (!w) return [];
    // The country's own top story in this subject, or its most reported across all
    const s = (topic() === 'all' ? Object.values(w).flatMap(x => x.top) : w[topic()]?.top ?? []).filter(s => s.places.includes(p.code)).sort((a, b) => b.outlets - a.outlets || b.time - a.time)[0];
    return s ? [{ p, s, n: count(p) }] : [];
  }).sort((a, b) => b.s.outlets - a.s.outlets || b.n - a.n);
  const seen = new Set();
  globe.setNews({
    fill, place: open?.place?.code,
    stories: best.map(({ p, s, n }) => { const dup = seen.has(s.url); seen.add(s.url); return { lat: p.lat, lon: p.lon, title: dup ? '' : s.title, note: topic() === 'all' ? `${p.name}, ${catName(s.cat)}` : p.name, fresh: Date.now() - s.time < 108e5, size: 0.022 + Math.min(0.02, n * 0.0005), place: p }; })
  });
}
const globe = createGlobe({
  canvas: $('globe'), labels: $('labels'), places, world: topojson.feature(topo, topo.objects.countries).features,
  onPlace: p => { if (mode !== 'past') show({ place: p }); }, onStory: s => { if (mode !== 'past') show({ place: s.place }); else $('view').scrollIntoView({ block: 'nearest', behavior: calmMotion ? 'auto' : 'smooth' }); },
  onHover: (p, e) => {
    const tip = $('tip'); tip.hidden = !p || mode === 'past' || e.pointerType === 'touch'; if (tip.hidden) return;
    const r = $('stage').getBoundingClientRect(), n = count(p); tip.textContent = p.name + (n == null ? '' : `: ${n} ${topic() === 'all' ? '' : catName(topic()) + ' '}${n === 1 ? 'story' : 'stories'} in 3 days`);
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 260) + 'px'; tip.style.top = e.clientY - r.top + 14 + 'px';
  }
});

const past = createPast({ get, esc, dial: $('dial'), globe: () => globe, changed: top => { if (mode === 'past') render(top); } });

/* Actions */
async function show(next) {
  const mine = ++ticket; open = next; if (next && cat === 'films') cat = 'movies'; render(); paint();
  if (!next) return;
  if (next.place) { globe.flyTo(next.place.lat, next.place.lon); $('q').value = ''; }
  if (innerWidth <= 800) $('panel').scrollIntoView({ behavior: calmMotion ? 'auto' : 'smooth' });
  try { next.data = await get(next.area ? `/api/area?id=${edId()}&area=${next.area.id}` : next.place ? `/api/place?code=${next.place.code}` : `/api/search?q=${encodeURIComponent(next.query)}`); next.error = null; }
  catch { next.error = 'The news source is not answering right now. It may need a minute’s rest.'; }
  if (mine === ticket) render();
}
async function loadEdition(id = edId(), tries = 0) {
  try { editions[id] = await get('/api/edition?id=' + id); }
  catch { if (!editions[id]?.areas) editions[id] = { error: 'Could not reach the news sources. Try again in a minute.' }; }
  if (id === edId()) { status(); if (!open) render(false); paint(); }
  // Slow sources arrive a little later
  if (editions[id].late && tries < 12) setTimeout(() => loadEdition(id, tries + 1), 2000);
}
function status() {
  $('status').hidden = mode === 'past'; if (mode === 'past') return;
  const d = mode === 'world' ? world : editions[edId()]; if (!d?.at) { $('status').textContent = say('Getting the latest headlines…', 'செய்திகளைப் பெறுகிறது…'); return; }
  const t = new Date(d.at).toLocaleString([], { hour: 'numeric', minute: '2-digit', ...(Date.now() - d.at > 432e5 && { weekday: 'long' }) });
  $('status').textContent = mode === 'world' ? `Updated ${t}. ` + (d.scanned < d.total ? `Read ${d.scanned} of ${d.total}.` : 'Click any country.') : say(`Updated ${t}. Tap a ${mode === 'in' ? 'state' : 'district. Bigger kolams have more news'}.`, 'மாவட்டத்தைத் தொடவும். பெரிய கோலம், அதிகச் செய்திகள்.');
}
function setMode(m) {
  mode = m; open = null; ticket++; try { localStorage.mode = m; localStorage.lang = lang; } catch {}
  if (!['all', ...cats()].includes(cat)) cat = 'all';
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === m);
  $('stage').className = m; $('tip').hidden = true; $('q').value = '';
  const round = m === 'world' || m === 'past';
  $('globe').hidden = $('labels').hidden = !round; globe.setActive(round); flat.show(!round);
  status(); render(); past.show(m === 'past'); paint(); if (!round) loadEdition();
}
$('modes').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); };
setInterval(() => { if (mode === 'tn' || mode === 'in') loadEdition(); }, 3e5);

async function refresh() {
  try {
    world = await get('/api/world');
  } catch { if (!world?.stories) world = { error: 'Could not reach the news service. Check your connection.' }; }
  setTimeout(refresh, world.late ? 2500 : world.scanned < world.total ? 20000 : 3e5);
  if (mode !== 'world') return;
  status(); if (!open) render(false);
  if (!$('labels').matches(':hover')) paint();
}
const pickCat = c => { cat = c; if (c === 'films') { open = null; ticket++; } if (c === 'films' || c === 'movies') films.load(); render(); paint(); };
$('cats').onclick = e => { const b = e.target.closest('button'); if (b) pickCat(b.dataset.cat); };
$('view').onkeydown = e => { if (mode === 'past') past.key(e); };
$('view').onclick = e => {
  if (mode === 'past') { past.click(e); return; }
  if (cat === 'films' && films.click(e)) return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.lang) { lang = b.dataset.lang; setMode('tn'); } else if (b.dataset.cat) pickCat(b.dataset.cat); else if ('back' in b.dataset) { $('q').value = ''; show(null); } else if ('retry' in b.dataset) open ? show({ ...open, error: null }) : mode === 'world' ? refresh() : loadEdition();
};
$('find').onsubmit = e => {
  e.preventDefault(); const q = $('q').value.trim(); if (!q) return; if (mode === 'past') setMode('world');
  const is = n => n?.toLowerCase() === q.toLowerCase(), a = editions[edId()]?.areas?.find(a => is(a.name) || is(a.ta)), p = places.find(p => is(p.name));
  if (is('India')) setMode('in'); else if (is('Tamil Nadu') || is('தமிழ்நாடு')) setMode('tn'); else if (a && mode !== 'world') show({ area: a }); else if (p && mode !== 'world') { setMode('world'); show({ place: p }); } else if (p) show({ place: p }); else { cat = 'all'; show({ query: q }); }
};
addEventListener('keydown', e => { if (e.key === 'Escape' && open && !$('catch').open) show(null); });

/* Catch-up: stories from Tamil Nadu (in the chosen language), India and the world */
async function everything() {
  const home = lang === 'ta' ? 'ta' : 'tn', until = Date.now() + 9000;
  for (const id of [home, 'in']) if (!editions[id]?.stories) loadEdition(id);
  // Give slow sources a moment, so the pick is not made from half the news
  while (Date.now() < until && [editions[home], editions.in, world].some(d => !d || d.late)) await new Promise(f => setTimeout(f, 200));
  const local = id => (editions[id]?.stories ?? []).map(s => { const a = editions[id].areas.find(a => a.id === s.areas[0]); return { ...s, where: a ? (id === 'ta' ? a.ta : a.name) : '' }; });
  return { home: local(home), in: local('in'), world: (world?.stories ?? []).map(s => ({ ...s, where: byCode[s.places[0]]?.name ?? '' })) };
}
createCatchup({ button: $('catchup'), dialog: $('catch'), subjects: () => ['news', ...Object.keys(CATS)], icon, name: c => c === 'news' ? 'News' : CATS[c], esc, ago, stories: everything });
setMode(mode); refresh();
