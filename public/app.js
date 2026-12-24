import { createGlobe, calmMotion } from './globe.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const get = async u => { const r = await fetch(u), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const CATS = { tech: 'Tech', movies: 'Movies', music: 'Music', law: 'Law', sports: 'Sports' };
const ICON = {
  all: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
  tech: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  movies: '<path d="M3 10h18v10H3zM3 10l1-5 17-2 0 4zM9 4.500l2 4M15 3.700l2 4"/>',
  music: '<circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/>',
  law: '<path d="M12 3v18M7 21h10M4 7h16M6 7l-3 7h6zM18 7l-3 7h6z"/>',
  sports: '<circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.500 4.500h-5L8 11zM12 3v5M16 11l4.500-1.500M14.500 15.500l3 4M9.500 15.500l-3 4M8 11 3.500 9.500"/>'
};
const icon = c => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[c] ?? ICON.all}</svg>`;
const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`; };

const [topo, places] = await Promise.all([get('/vendor/world.json'), get('/api/places')]);
const byCode = Object.fromEntries(places.map(p => [p.code, p]));
$('countries').innerHTML = places.map(p => p.name).sort().map(n => `<option value="${n}">`).join('');

let cat = 'all', world = null, open = null, ticket = 0; // open: { place } or { query }, plus data or error

/* Panel */
function meta(s, showPlace = true) {
  const where = showPlace ? (s.places ?? []).slice(0, 2).map(c => byCode[c].name).join(', ') : '';
  const fresh = Date.now() - s.time < 108e5;
  return `<span class="meta"><span class="${fresh ? 'now' : ''}">${ago(s.time)}</span>, ${esc(s.source)}${s.outlets > 1 ? ` and ${s.outlets - 1} more` : ''}${where ? `, ${where}` : ''}</span>`;
}
const link = (s, cls, inner) => `<a class="${cls}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
const pic = s => s.image ? `<img src="${esc(s.image)}" alt="" loading="lazy">` : '';
const story = (s, p) => link(s, 'story', `<span><b>${esc(s.title)}</b>${meta(s, p)}</span>${pic(s)}`);
const lead = (s, p) => link(s, 'lead', `${pic(s).replace(' loading="lazy"', '')}<b>${esc(s.title)}</b>${meta(s, p)}`);
const waiting = '<div class="wait"></div>'.repeat(6);

function listHTML(stories, showPlace) {
  const of = c => stories.filter(s => s.cat === c);
  if (cat !== 'all') {
    const l = of(cat); if (!l.length) return `<p>No ${CATS[cat].toLowerCase()} headlines found here this week.</p>`;
    const top = l.slice(0, 6).find(s => s.image) ?? l[0];
    return lead(top, showPlace) + l.filter(s => s !== top).map(s => story(s, showPlace)).join('');
  }
  const top = stories.filter(s => s.image && Date.now() - s.time < 864e5).sort((a, b) => b.outlets - a.outlets || b.time - a.time)[0];
  return (top ? lead(top, showPlace) : '') + Object.keys(CATS).map(c => { const l = of(c).filter(s => s !== top); return `<div class="sec"><h3>${icon(c)}${CATS[c]}</h3>${l.length > 4 ? `<button data-cat="${c}">More ${CATS[c].toLowerCase()}</button>` : ''}</div>${l.slice(0, 4).map(s => story(s, showPlace)).join('') || '<p>No headlines found this week.</p>'}`; }).join('');
}
function render(top = true) {
  $('cats').innerHTML = ['all', ...Object.keys(CATS)].map(c => `<button role="tab" aria-selected="${c === cat}" data-cat="${c}">${icon(c)}${CATS[c] ?? 'All'}</button>`).join('');
  const v = $('view'), y = v.scrollTop, d = open ? open.data : world, title = open?.place?.name ?? (open && `“${open.query}”`);
  let body;
  if ((open ?? world)?.error) body = `<p>${esc((open ?? world).error)}</p><button class="back" data-retry>Try again</button>`;
  else if (!d) body = waiting;
  else if (open?.query) { const l = cat === 'all' ? d.stories : d.stories.filter(s => s.cat === cat); body = l.map(s => story(s)).join('') || '<p>Nothing found in the past two weeks. Try fewer words, or the All tab.</p>'; }
  else body = listHTML(d.stories, !open);
  v.innerHTML = (open ? `<button class="back" data-back>Back to world news</button><h2>${esc(title)}</h2>` : '') + body + (d ? `<p class="foot">Headlines link to the original publisher. ${open ? 'From Google News.' : 'From BBC, the Guardian, trade press and Google News.'} Subjects are sorted automatically, so a few may be misfiled.</p>` : '');
  v.scrollTop = top ? 0 : y;
  for (const im of v.querySelectorAll('img')) im.onerror = () => im.remove();
}

/* Globe */
const count = p => { const w = world?.places?.[p.code]; return w ? (cat === 'all' ? Object.values(w).reduce((a, x) => a + x.n, 0) : w[cat].n) : null; };
const SHADES = ['#c3cce6', '#dbe1f1', '#eef1f9', '#ffffff'];
const fill = p => { const n = count(p); if (n == null) return '#aab5d6'; const k = cat === 'all' ? 3 : 1; return SHADES[n > 12 * k ? 3 : n > 5 * k ? 2 : n > 0 ? 1 : 0]; };
function paint() {
  if (!world?.stories) return;
  const best = places.flatMap(p => {
    const w = world.places[p.code]; if (!w) return [];
    // The country's own top story in this subject, or its most reported across all
    const s = (cat === 'all' ? Object.values(w).flatMap(x => x.top) : w[cat].top).filter(s => s.places.includes(p.code)).sort((a, b) => b.outlets - a.outlets || b.time - a.time)[0];
    return s ? [{ p, s, n: count(p) }] : [];
  }).sort((a, b) => b.s.outlets - a.s.outlets || b.n - a.n);
  const seen = new Set();
  globe.setNews({
    fill, place: open?.place?.code,
    stories: best.map(({ p, s, n }) => { const dup = seen.has(s.url); seen.add(s.url); return { lat: p.lat, lon: p.lon, title: dup ? '' : s.title, note: cat === 'all' ? `${p.name}, ${CATS[s.cat].toLowerCase()}` : p.name, fresh: Date.now() - s.time < 108e5, size: 0.022 + Math.min(0.02, n * 0.0005), place: p }; })
  });
}
const globe = createGlobe({
  canvas: $('globe'), labels: $('labels'), places, world: topojson.feature(topo, topo.objects.countries).features,
  onPlace: p => show({ place: p }), onStory: s => show({ place: s.place }),
  onHover: (p, e) => {
    const tip = $('tip'); tip.hidden = !p || e.pointerType === 'touch'; if (tip.hidden) return;
    const r = $('stage').getBoundingClientRect(), n = count(p); tip.textContent = p.name + (n == null ? '' : `: ${n} ${cat === 'all' ? '' : CATS[cat].toLowerCase() + ' '}${n === 1 ? 'story' : 'stories'} in 3 days`);
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 260) + 'px'; tip.style.top = e.clientY - r.top + 14 + 'px';
  }
});

/* Actions */
async function show(next) {
  const mine = ++ticket; open = next; render(); paint();
  if (!next) return;
  if (next.place) { globe.flyTo(next.place.lat, next.place.lon); $('q').value = ''; }
  if (innerWidth <= 800) $('panel').scrollIntoView({ behavior: calmMotion ? 'auto' : 'smooth' });
  try { next.data = await get(next.place ? `/api/place?code=${next.place.code}` : `/api/search?q=${encodeURIComponent(next.query)}`); next.error = null; }
  catch { next.error = 'The news source is not answering right now. It may need a minute’s rest.'; }
  if (mine === ticket) render();
}
async function refresh() {
  try {
    world = await get('/api/world');
    const t = new Date(world.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('status').textContent = `Updated ${t}. ` + (world.scanned < world.total ? `Reading country news, ${world.scanned} of ${world.total} so far.` : `Latest from ${world.total} countries.`);
  } catch { if (!world?.stories) world = { error: 'Could not reach the news service. Check your connection.' }; }
  if (!open) render(false);
  if (!$('labels').matches(':hover')) paint();
  setTimeout(refresh, world.scanned < world.total ? 20000 : 3e5);
}
const pickCat = c => { cat = c; render(); paint(); };
$('cats').onclick = e => { const b = e.target.closest('button'); if (b) pickCat(b.dataset.cat); };
$('view').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cat) pickCat(b.dataset.cat); else if ('back' in b.dataset) { $('q').value = ''; show(null); } else if ('retry' in b.dataset) open ? show({ ...open, error: null }) : refresh();
};
$('find').onsubmit = e => {
  e.preventDefault(); const q = $('q').value.trim(); if (!q) return;
  const p = places.find(p => p.name.toLowerCase() === q.toLowerCase());
  if (p) show({ place: p }); else { cat = 'all'; show({ query: q }); }
};
addEventListener('keydown', e => { if (e.key === 'Escape' && open) show(null); });
render(); refresh();
