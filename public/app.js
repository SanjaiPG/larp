import { classify, category, reach, usual, forecast, buildArchive, LOCAL, FLOOR } from './engine.js';
import { createGlobe, heatColor, calmMotion } from './globe.js';
import { startLive, live } from './live.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const big = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n));
const pct = x => (x >= 0 ? '+' : '−') + Math.abs(Math.round(x * 100)) + '%';
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const dayName = (iso, o = { weekday: 'long', month: 'long', day: 'numeric' }) => new Date(iso + 'T12:00').toLocaleDateString('en', o);

const ICON = {
  quake: '<circle cx="17" cy="17" r="15" fill="#e9b44c"/><path d="M3 18h6l3-9 4 17 4-21 4 16 2-3h5" fill="none" stroke="#3b2a10" stroke-width="2.4" stroke-linejoin="round"/>',
  storm: '<circle cx="17" cy="17" r="15" fill="#5b7480"/><path d="M17 13a4 4 0 1 1-4 4c0-7 5-11 13-10M17 21a4 4 0 1 1 4-4c0 7-5 11-13 10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  wave: '<circle cx="17" cy="17" r="15" fill="#1f8f96"/><path d="M5 15c4-5 7-5 11-1s8 4 12 0M6 22c4-5 7-5 11-1s7 4 11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  heat: '<circle cx="17" cy="17" r="15" fill="#c93a1e"/><circle cx="17" cy="17" r="5.5" fill="#ffd77a"/><path d="M17 5v4M17 25v4M5 17h4M25 17h4M8.5 8.500l3 3M22.500 22.500l3 3M25.500 8.500l-3 3M11.500 22.500l-3 3" stroke="#ffd77a" stroke-width="2.4" stroke-linecap="round"/>',
  cloud: '<circle cx="17" cy="17" r="15" fill="#a9bbb6"/><path d="M10 23a4.500 4.500 0 0 1 0-9 7 7 0 0 1 13-1 5 5 0 0 1 1 10z" fill="#fff"/>',
  wind: '<circle cx="17" cy="17" r="15" fill="#3f8a72"/><path d="M6 14h14a3 3 0 1 0-3-3M6 19h18a3 3 0 1 1-3 3M6 24h8" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>',
  bolt: '<circle cx="17" cy="17" r="15" fill="#15302f"/><path d="M19 5 9 19h7l-2 10 11-14h-7z" fill="#ffe45c"/>',
  calm: '<circle cx="17" cy="17" r="15" fill="#d3d5c8"/><path d="M8 17h18" stroke="#526866" stroke-width="2.600" stroke-linecap="round"/>'
};
const icon = (k, c = 'g') => `<svg class="${c}" viewBox="0 0 34 34" aria-hidden="true">${ICON[k]}</svg>`;
const NAME = { quake: 'Earthquakes', storm: 'Storms', wave: 'Waves', heat: 'Heat', cloud: 'Clouds', wind: 'Wind', bolt: 'Lightning' };

const [data, topo] = await Promise.all(['data/weather.json', '/vendor/world.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); })))
  .catch(e => { $('headline').textContent = 'The weather snapshot could not be loaded. Run “npm run collect”, then reload.'; throw e; });
const { days, gap, places, topics, skill } = data, LAST = days.length - 1, FIRST = LAST - 13;
// Gap days have no reading of their own: draw a straight line between real ones
for (const p of places) gap.forEach((g, d) => { if (!g) return; let a = d, b = d; while (gap[a]) a--; while (gap[b]) b++; if (p.temps[a] != null && p.temps[b] != null) p.temps[d] = p.temps[a] + (p.temps[b] - p.temps[a]) * (d - a) / (b - a); });
for (const t of topics) if (/^[a-z]{2,}\b/.test(t.name)) t.name = cap(t.name);
const placeOf = Object.fromEntries(places.map(p => [p.code, p]));
const archive = buildArchive(topics.map(t => t.all), gap);

let day = LAST, tab = 'bulletin', open = null, playing = null, query = '', kindFilter = '', phen = '';
const layers = new Set(['quake', 'storm', 'wave', 'heat', 'cloud', 'wind', 'bolt']);
let today = [], memo = new Map();

function reading(t, d) {
  const w = classify(t.all, d), r = reach(t.local, d), before = new Set([...reach(t.local, d - 1), ...(d > 1 ? reach(t.local, d - 2) : [])]);
  w.places = r; w.fresh = r.filter(c => !before.has(c)); w.wind = r.length - reach(t.local, d - 1).length; w.t = t; return w;
}
/** Short instrument reading for a phenomenon. */
function measure(w) {
  switch (w.kind) {
    case 'quake': return `Magnitude ${w.magnitude.toFixed(1)}`;
    case 'storm': return `Category ${category(w.excess)} storm`;
    case 'wave': return `Rising, ${pct(w.change)} in a day`;
    case 'heat': return `${w.ratio.toFixed(1)}× its usual level`;
    case 'cloud': return w.v <= LOCAL ? 'Cleared from the charts' : `Fading, ${pct(w.v / w.peak - 1)} from peak`;
    default: return 'Calm';
  }
}
function weatherOn(d) {
  if (!memo.has(d)) memo.set(d, topics.map(t => reading(t, d)).filter(w => w.kind !== 'calm').sort((a, b) => b.strength - a.strength));
  return memo.get(d);
}

/* Globe events */
const sizeOf = (n, p) => Math.min(0.17, Math.max(0.035, 0.035 + 0.045 * Math.log10(Math.max(1, n / 400))), Math.max(0.035, p.room * 0.75));
for (const p of places) p.room = Math.min(...places.filter(q => q !== p).map(q => Math.hypot(p.lat - q.lat, (p.lon - q.lon) * Math.cos(p.lat * Math.PI / 180)) * Math.PI / 180));
const makeEvent = (t, c, w, extra) => ({ kind: w.kind, topic: t, lat: placeOf[c].lat, lon: placeOf[c].lon, size: sizeOf(w.strength, placeOf[c]), power: Math.min(1.5, w.strength / 1e5), rank: w.strength, ...extra });

function globeEvents(d) {
  const out = [], used = new Map(), tagged = new Set();
  const local = places.map(p => {
    const all = [];
    for (const t of topics) { const s = t.local[p.code]; if (!s || (!s[d] && !s[d - 1])) continue; const w = classify(s, d, LOCAL); if (w.kind !== 'calm') all.push([t, w]); }
    all.sort((a, b) => b[1].strength - a[1].strength);
    return [p, all.filter(x => x[1].kind !== 'cloud'), all.filter(x => x[1].kind === 'cloud')];
  }).sort((a, b) => (b[1][0]?.[1].strength ?? 0) - (a[1][0]?.[1].strength ?? 0));
  for (const [p, up, down] of local) {
    // one story can lead in every country; cap it so local weather shows too
    const lead = up.find(([t]) => (used.get(t) ?? 0) < 6) ?? up[0];
    if (lead) {
      const [t, w] = lead; used.set(t, (used.get(t) ?? 0) + 1);
      out.push(makeEvent(t, p.code, w, tagged.has(t) ? {} : { label: t.name, note: `${measure(w)}, ${p.name}` })); tagged.add(t);
    }
    if (down[0]) {
      const [t, w] = down[0], e = makeEvent(t, p.code, w); e.lat -= Math.min(4, p.room * 20); e.lon += Math.min(5, p.room * 25);
      if (!tagged.has(t)) { e.label = t.name; e.note = `${measure(w)}, ${p.name}`; e.rank *= 0.5; tagged.add(t); }
      out.push(e);
    }
  }
  return out;
}
function jetsFor(w, d, max) {
  if (!w.fresh.length) return [];
  const old = w.places.filter(c => !w.fresh.includes(c)), src = (old.length ? old : w.places).sort((a, b) => w.t.local[b][d] - w.t.local[a][d])[0], A = placeOf[src];
  return w.fresh.filter(c => c !== src).sort((a, b) => w.t.local[b][d] - w.t.local[a][d]).slice(0, max).map(c => [[A.lat, A.lon], [placeOf[c].lat, placeOf[c].lon]]);
}
function paintGlobe(fly) {
  const temps = places.map(p => p.temps[day]);
  if (open?.topic) {
    const t = open.topic, w = reading(t, day), ev = [];
    for (const c in t.local) { const x = classify(t.local[c], day, LOCAL); if (x.kind !== 'calm') ev.push(makeEvent(t, c, x, { label: placeOf[c].name, note: measure(x) })); }
    globe.setWeather({ temps, events: ev, jets: jetsFor(w, day, 24) });
    const top = Object.keys(t.local).sort((a, b) => t.local[b][day] - t.local[a][day])[0];
    if (fly && top) globe.flyTo(placeOf[top].lat, placeOf[top].lon);
  } else globe.setWeather({ temps, events: globeEvents(day), jets: today.filter(w => w.kind !== 'cloud').slice(0, 12).flatMap(w => jetsFor(w, day, 4)).slice(0, 26) });
}

/* Header, timeline */
function headline() {
  const lead = today[0]; if (!lead) return 'Calm across the network.';
  const n = lead.places.length, where = `${n} ${n === 1 ? 'country' : 'countries'}`, t = lead.t.name;
  const first = {
    quake: `A magnitude ${lead.magnitude.toFixed(1)} earthquake struck around ${t}, felt in ${where}.`,
    storm: `A category ${category(lead.excess)} storm is turning over ${t}, across ${where}.`,
    wave: `A wave is building behind ${t}, now in ${where}.`, heat: `A heat dome is holding over ${t}, across ${where}.`,
    cloud: `Clouds are closing over ${t} after its peak.`
  }[lead.kind];
  const hot = places.filter(p => p.temps[day] != null).sort((a, b) => b.temps[day] - a.temps[day])[0];
  return `${dayName(days[day], { weekday: 'long', month: 'short', day: 'numeric' })}. ${first} Hottest: ${hot.name}, ${Math.round(hot.temps[day])}°.`;
}
const mean = d => { const v = places.map(p => p.temps[d]).filter(x => x != null); return v.reduce((a, b) => a + b, 0) / v.length; };
const means = days.map((_, d) => d < FIRST ? 0 : mean(d)), lo = Math.min(...means.slice(FIRST)), hi = Math.max(...means.slice(FIRST));
$('days').innerHTML = days.map((iso, d) => d < FIRST ? '' : `<button data-d="${d}" class="${gap[d] ? 'gap' : ''}" title="${dayName(iso)}: world average ${means[d].toFixed(1)}°${gap[d] ? ' (estimated: the source has no complete file)' : ''}" aria-label="${dayName(iso)}"><i style="height:${8 + 40 * (means[d] - lo) / (hi - lo || 1)}px;background-color:${heatColor(means[d])}"></i><span>${+iso.slice(8)}</span></button>`).join('');
$('days').onclick = e => { const b = e.target.closest('button'); if (b) { stop(); setDay(+b.dataset.d); } };
const drawPlay = () => { $('play').innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor">${playing ? '<path d="M4 3h4v14H4zM12 3h4v14h-4z"/>' : '<path d="M5 2.500v15l13-7.500z"/>'}</svg>`; $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play the last two weeks'); };
const stop = () => { clearInterval(playing); playing = null; drawPlay(); };
$('play').onclick = () => {
  if (playing) return stop();
  if (day === LAST) setDay(FIRST);
  playing = setInterval(() => { setDay(day + 1); if (day === LAST) stop(); }, 2200); drawPlay();
};
function setDay(d) {
  day = d; today = weatherOn(d);
  for (const b of $('days').children) b.setAttribute('aria-pressed', +b.dataset.d === d);
  $('headline').textContent = headline(); paintGlobe(); render(false);
}

/* Layers */
$('layers').innerHTML = Object.keys(NAME).map(k => `<button data-k="${k}" aria-pressed="true" aria-label="${NAME[k]}" title="${NAME[k]}">${icon(k)}<span>${NAME[k]}</span></button>`).join('');
$('layers').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; layers.has(k) ? layers.delete(k) : layers.add(k); b.setAttribute('aria-pressed', layers.has(k)); globe.setLayers(layers); };

/* Panel */
const spark = (s, d) => { const a = s.slice(FIRST - 2, d + 1), m = Math.max(...a, 1), x = i => i / (LAST - FIRST + 2) * 64 + 2; return `<svg class="s" viewBox="0 0 68 28" aria-hidden="true"><polyline points="${a.map((v, i) => `${x(i).toFixed(1)},${(25 - 22 * v / m).toFixed(1)}`).join(' ')}" fill="none" stroke="#17696b" stroke-width="2" stroke-linejoin="round"/><circle cx="${x(a.length - 1)}" cy="${25 - 22 * a.at(-1) / m}" r="3" fill="#15302f"/></svg>`; };
/** Fold stories that share a distinctive word (a surname, a title) under the biggest one. */
function fold(list) {
  const out = [];
  for (const w of list) {
    const words = w.t.name.toLowerCase().match(/[\p{L}]{5,}/gu) ?? [], main = out.find(o => o.words.some(x => words.includes(x)));
    if (main) main.n++; else out.push({ w, words, n: 0 });
  }
  return out;
}
const row = (w, s = w.t.all, after = 0) => `<button class="row" data-t="${w.t.id}">${icon(w.kind)}<span><b>${esc(w.t.name)}</b><span>${measure(w)}${w.wind > 2 ? `, spreading to ${w.wind} more places` : ''}${after ? `. ${after} related ${after > 1 ? 'stories' : 'story'}` : ''}</span></span>${spark(s, day)}</button>`;

function listHTML() {
  const q = query.trim().toLowerCase();
  if (q) {
    const ps = places.filter(p => p.name.toLowerCase().includes(q)).slice(0, 5);
    const ts = topics.filter(t => (t.name + ' ' + t.desc).toLowerCase().includes(q) && (!kindFilter || t.kind === kindFilter)).map(t => reading(t, day)).sort((a, b) => b.v - a.v).slice(0, 30);
    return ps.map(p => `<button class="row" data-p="${p.code}"><svg class="g" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="${p.temps[day] == null ? '#aaa' : heatColor(p.temps[day])}"/></svg><span><b>${p.name}</b><span>${Math.round(p.temps[day])}°, local report</span></span></button>`).join('') + ts.map(w => row(w)).join('') || '<p>Nothing on the instruments by that name in these three weeks.</p>';
  }
  const pool = today.filter(w => (!kindFilter || w.t.kind === kindFilter) && (!phen || w.kind === phen));
  if (phen || kindFilter) return pool.slice(0, 40).map(w => row(w)).join('') || '<p>None today. Try another day on the timeline.</p>';
  const head = { quake: 'Earthquakes', storm: 'Storms', wave: 'Waves building', heat: 'Holding heat', cloud: 'Clouding over' };
  const windy = fold(pool.filter(w => w.wind > 2).sort((a, b) => b.wind - a.wind)).slice(0, 4).map(o => o.w);
  return Object.keys(head).map(k => { const l = pool.filter(w => w.kind === k); return l.length ? `<h3>${head[k]}</h3>${fold(l).slice(0, 5).map(o => row(o.w, undefined, o.n)).join('')}${l.length > 5 ? `<button class="back" data-more="${k}">All ${l.length}</button>` : ''}` : ''; }).join('')
    + (windy.length ? `<h3>Strongest winds</h3>${windy.map(w => `<button class="row" data-t="${w.t.id}">${icon('wind')}<span><b>${esc(w.t.name)}</b><span>From ${w.places.length - w.wind} to ${w.places.length} places since yesterday</span></span>${spark(w.t.all, day)}</button>`).join('')}` : '');
}
const KINDS = [...new Set(topics.map(t => t.kind))].sort();
function bulletin() {
  return `<div class="find"><input id="q" type="search" placeholder="Search topics or places" aria-label="Search topics or places" value="${esc(query)}"><select id="kf" aria-label="Subject"><option value="">All subjects</option>${KINDS.map(k => `<option ${k === kindFilter ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
  ${phen ? '<button class="back" data-more="">Back to the full bulletin</button>' : ''}${gap[day] ? '<p class="soft">The source has no complete file for this day, so it is estimated from the days around it.</p>' : ''}<div id="list">${listHTML()}</div>`;
}

function chart(s, d, fc) {
  const from = 0, W = 372, H = 190, all = s.slice(from, d + 1), n = Math.max(LAST, d + fc.length) - from, top = Math.max(...s, ...fc.map(f => f.high)) * 1.08 || 1;
  const X = i => 4 + i / n * (W - 8), Y = v => H - 24 - v / top * (H - 44), pt = (i, v) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`, now = d - from;
  const later = s.slice(d), band = fc.length ? `<polygon points="${[pt(now, s[d]), ...fc.map((f, i) => pt(now + 1 + i, f.high)), ...fc.map((f, i) => pt(now + 1 + i, f.low)).reverse()].join(' ')}" fill="#e9b44c" opacity=".38"/><polyline points="${[pt(now, s[d]), ...fc.map((f, i) => pt(now + 1 + i, f.mid))].join(' ')}" fill="none" stroke="#8a5a00" stroke-width="2" stroke-dasharray="5 4"/>` : '';
  return `<div class="chart" data-n="${n}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Daily views with forecast"><line x1="0" x2="${W}" y1="${H - 24}" y2="${H - 24}" stroke="#9fafa8"/><line x1="0" x2="${W}" y1="${Y(top / 1.08)}" y2="${Y(top / 1.08)}" stroke="#d3d5c8"/>${band}${later.length > 1 && fc.length ? `<polyline points="${later.map((v, i) => pt(now + i, v)).join(' ')}" fill="none" stroke="#17696b" stroke-width="2" opacity=".35"/>` : ''}<polyline points="${all.map((v, i) => pt(i, v)).join(' ')}" fill="none" stroke="#17696b" stroke-width="2.500" stroke-linejoin="round"/><circle cx="${X(now)}" cy="${Y(s[d])}" r="4.500" fill="#15302f" stroke="#f3f1e7" stroke-width="2"/><line id="cross" y1="10" y2="${H - 24}" stroke="#15302f" visibility="hidden"/></svg><output hidden></output></div><div class="soft" style="display:flex;justify-content:space-between"><span>${dayName(days[from], { month: 'short', day: 'numeric' })}</span><span>Top line: ${big(top / 1.08)} views</span></div>`;
}
let chartData = null;
function topicHTML(t) {
  const w = reading(t, day), fc = t.all[day] > 0 ? forecast(archive, t.all, day) : [], f = fc[0];
  chartData = { s: t.all, fc };
  const move = f ? f.mid / Math.max(FLOOR, w.v) - 1 : 0;
  const call = !f ? 'Too quiet to forecast.' : move < -0.4 ? 'Clearing fast' : move < -0.12 ? 'Easing' : move > 0.12 ? 'Still building' : 'Little change';
  const tops = w.places.map(c => [c, t.local[c][day]]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return `<button class="back" data-back>Back to the bulletin</button><h2>${esc(t.name)}</h2><p>${esc(cap(t.desc))}</p>
  <div class="big"><div><b>${measure(w)}</b><span>${dayName(days[day], { weekday: 'long', month: 'short', day: 'numeric' })}${gap[day] ? ', estimated' : ''}</span></div></div>
  <p>${big(w.v)} views, against a usual ${w.base <= FLOOR ? 'level under 1k' : big(w.base)}. Showing in ${w.places.length} place${w.places.length === 1 ? '' : 's'}${w.wind ? `, ${Math.abs(w.wind)} ${w.wind > 0 ? 'more' : 'fewer'} than the day before` : ''}.</p>
  ${chart(t.all, day, fc)}
  ${f ? `<h3>${call}</h3><p>Next day: about ${big(f.mid)} views, likely between ${big(f.low)} and ${big(f.high)}.${day < LAST ? ` It turned out to be ${big(t.all[day + 1])}${gap[day + 1] ? ' (estimated)' : ''}.` : ''}</p>` : `<p>${call}</p>`}
  ${tops.length ? `<h3>Where it is felt</h3>${tops.map(([c, v]) => `<button class="bar" data-p="${c}"><span>${placeOf[c].name}</span><i style="width:${Math.max(1, 100 * v / tops[0][1])}%"></i><em>${big(v)}</em></button>`).join('')}` : ''}
  <p style="margin-top:18px"><a href="${esc(t.url)}" target="_blank" rel="noopener">Read the Wikipedia article</a></p>`;
}
function placeHTML(p) {
  const l = topics.filter(t => t.local[p.code]).map(t => { const w = classify(t.local[p.code], day, LOCAL); w.t = t; w.wind = 0; return w; }).filter(w => w.kind !== 'calm').sort((a, b) => b.strength - a.strength);
  const T = p.temps[day], diff = Math.round(T - 20);
  return `<button class="back" data-back>Back to the bulletin</button><h2>${p.name}</h2>
  <div class="big"><div><b>${T == null ? 'No reading' : Math.round(T) + '°'}</b><span>${diff > 1 ? `${diff}° hotter than a normal day here` : diff < -1 ? `${-diff}° cooler than a normal day here` : 'A normal day here'}</span></div></div>
  <h3>On the way up</h3>${l.filter(w => w.kind !== 'cloud').slice(0, 9).map(w => row(w, w.t.local[p.code])).join('') || '<p>Nothing is moving.</p>'}
  <h3>Clouding over</h3>${l.filter(w => w.kind === 'cloud').slice(0, 5).map(w => row(w, w.t.local[p.code])).join('') || '<p>Clear skies.</p>'}`;
}
const links = (l, empty) => `<div class="live">${l.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}<span>${esc(x.note)}</span></a>`).join('') || `<p>${empty}</p>`}</div>`;
function liveHTML() {
  return `<h2>Right now</h2><div class="big"><div><b>${live.rate ?? '…'}</b><span>lightning strikes a minute<br>(people editing Wikipedia)</span></div></div>
  <p class="soft">${live.ok ? 'Each strike is one edit, placed by the language it was written in, not by where the editor is.' : 'Connecting to the live edit stream…'}</p>
  <h3>Static building up</h3><p class="soft">Articles edited most since you opened this page.</p>${links(live.busy(), 'Listening. Repeated edits to one article will show here.')}
  <h3>Mastodon’s barometer</h3>${links(live.tags, 'No reading from this station.')}
  <h3>Hacker News buoy</h3>${links(live.news, 'No reading from this station.')}`;
}
const guideHTML = () => `<h2>Field guide</h2><p>The planet runs on what people in ${places.length} places read on Wikipedia, in every language, day by day. It is a good proxy for curiosity, not a census of the whole internet.</p>
  ${[['quake', 'Earthquake', 'At least 6 times yesterday’s views, and 4 times anything in the past five days. Magnitude is the logarithm of the extra views, so 6.0 means a million more than usual.'],
    ['storm', 'Storm', 'At least 3 times its usual level. Category 5 starts at 750k extra views.'], ['wave', 'Wave', 'Growing two days in a row and already above usual.'],
    ['heat', 'Heat', 'Holding at 1.5 times usual or more.'], ['cloud', 'Cloud', 'Down more than 30% from a recent peak.'],
    ['wind', 'Wind', 'Countries where a topic has newly appeared. The moving lines run from where it is biggest to where it just arrived.'],
    ['bolt', 'Lightning', 'Wikipedia edits as they happen.']].map(([k, n, d]) => `<div class="guide">${icon(k)}<div><b>${n}</b><p>${d}</p></div></div>`).join('')}
  <h3>Temperature</h3><p>Each country is measured against itself. 20° is a normal day there, and every degree above is one more percent of its reading going to unusually popular topics. Grey countries publish too little data.</p>
  <h3>The forecast</h3><p>It finds the 60 past moments that moved most like this one and looks at what they did next. Tested on ${skill.cases} known cases, its error was ${Math.round(skill.better * 100)}% smaller than assuming nothing changes, and the real figure fell inside the likely range ${Math.round(skill.inside * 100)}% of the time (60% is the target).</p>
  <h3>Sources</h3><p class="soft">Wikimedia country pageviews (privacy-protected, so counts under 90 are absent and all are slightly blurred), Wikidata, Wikimedia EventStreams, Mastodon and Hacker News. Adult topics are left out. Snapshot covers ${dayName(days[0])} to ${dayName(days[LAST])}.</p>`;

function render(top = true) {
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === tab);
  const v = $('view'), y = v.scrollTop;
  v.innerHTML = tab === 'live' ? liveHTML() : tab === 'guide' ? guideHTML() : open?.topic ? topicHTML(open.topic) : open?.place ? placeHTML(open.place) : bulletin();
  v.scrollTop = top ? 0 : y;
}
function show(next, fly = true) {
  const had = open?.topic; open = next; tab = 'bulletin'; render();
  if (had || next?.topic) paintGlobe(fly);
  if (next?.place && fly) globe.flyTo(next.place.lat, next.place.lon);
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; render(); } };
$('view').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.t) show({ topic: topics.find(t => t.id === b.dataset.t) });
  else if (b.dataset.p) show({ place: placeOf[b.dataset.p] });
  else if ('back' in b.dataset) show(null);
  else if ('more' in b.dataset) { phen = b.dataset.more; render(); }
};
$('view').oninput = e => { if (e.target.id === 'q') query = e.target.value; else if (e.target.id === 'kf') kindFilter = e.target.value; else return; $('list').innerHTML = listHTML(); };
$('view').addEventListener('pointermove', e => {
  const c = e.target.closest('.chart'), all = document.querySelector('.chart'); if (!all) return;
  const o = all.querySelector('output'), x = all.querySelector('#cross');
  if (!c) { o.hidden = true; x.setAttribute('visibility', 'hidden'); return; }
  const r = c.getBoundingClientRect(), n = +c.dataset.n, i = Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))), { s, fc } = chartData;
  const guess = i > day && fc[i - day - 1], val = guess ? `about ${big(guess.mid)} forecast` : i <= LAST ? `${big(s[i])}${gap[i] ? ' estimated' : ''}` : '';
  if (!val) { o.hidden = true; return; }
  const iso = new Date(Date.parse(days[0]) + i * 864e5).toISOString().slice(0, 10);
  o.hidden = false; o.textContent = `${dayName(iso, { month: 'short', day: 'numeric' })}: ${val}`; o.style.left = Math.max(80, Math.min(r.width - 80, i / n * r.width)) + 'px';
  const px = 4 + i / n * 364; x.setAttribute('x1', px); x.setAttribute('x2', px); x.setAttribute('visibility', 'visible');
});
addEventListener('keydown', e => { if (e.key === 'Escape' && open) show(null); });

const globe = createGlobe({
  canvas: $('globe'), labels: $('labels'), places, world: topojson.feature(topo, topo.objects.countries).features,
  onPlace: p => { show({ place: p }); if (innerWidth <= 760) $('panel').scrollIntoView({ behavior: calmMotion ? 'auto' : 'smooth' }); },
  onEvent: e => { if (open?.topic) globe.flyTo(e.lat, e.lon); else show({ topic: e.topic }); },
  onHover: (p, e) => {
    const tip = $('tip'); tip.hidden = !p || e.pointerType === 'touch'; if (tip.hidden) return;
    const r = $('stage').getBoundingClientRect(), T = p.temps[day]; tip.textContent = `${p.name}, ${T == null ? 'no reading' : Math.round(T) + '°'}`;
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 180) + 'px'; tip.style.top = e.clientY - r.top + 14 + 'px';
  }
});
drawPlay(); render(); setDay(LAST);
startLive({ onStrike: (lat, lon) => globe.strike(lat, lon), onChange: () => { if (tab === 'live' && !$('view').contains(document.activeElement)) render(false); } });
