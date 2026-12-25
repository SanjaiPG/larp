// The time machine: one day of the year, and a slider through every year something happened on it.
const two = n => String(n).padStart(2, '0'), FILTERS = { all: 'Everything', india: 'India', film: 'Films' };
const TITLE = { event: 'What happened', film: 'In theatres that day', birth: 'Born', death: 'Died' };

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 1).toLocaleDateString('en-IN', { month: 'long' })), lastDay = m => new Date(2024, m, 0).getDate(); // 2024 so that 29 February counts

export function createPast({ get, esc, dial, globe, changed }) {
  const now = new Date();
  let day = `${two(now.getMonth() + 1)}-${two(now.getDate())}`, want = null, filter = 'all', data = null, error = false, years = [], at = 0, timer = null, wait = null, ticket = 0, on = false, all = false, page = 0; // page: the month open in the calendar, 0 when closed
  const $ = s => dial.querySelector(s);
  const date = () => new Date(2024, +day.slice(0, 2) - 1, +day.slice(3)), dayName = () => date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
  const yearName = y => y < 0 ? `${-y} BC` : String(y);
  const fits = e => filter === 'all' || (filter === 'india' ? e.india : e.kind === 'film');
  const items = () => (data?.items ?? []).filter(fits), here = () => items().filter(e => e.year === years[at]);

  dial.innerHTML = `<div class="dyear" aria-hidden="true"></div><div class="dago"></div><div class="drow"><button data-p="play"></button><button data-p="-1" aria-label="Earlier">‹</button><input type="range" min="0" max="0" value="0" aria-label="Year"><button data-p="1" aria-label="Later">›</button></div>`;
  function face() {
    const y = years[at], n = now.getFullYear() - y;
    $('.dyear').textContent = y === undefined ? '' : yearName(y); $('.dago').textContent = y === undefined ? (error ? 'Could not reach the past' : 'Travelling back… a new day takes a few seconds') : `${dayName()}, ${n} year${n === 1 ? '' : 's'} ago`;
    const r = $('input'); r.max = Math.max(0, years.length - 1); r.value = at; r.disabled = !years.length; r.setAttribute('aria-valuetext', y === undefined ? '' : yearName(y));
    const p = $('[data-p=play]'); p.textContent = timer ? 'Pause' : 'Play'; p.disabled = years.length < 2;
  }
  /** Pins for every event of the day; this year's carry their headline. */
  function pins(fly = true) {
    if (!on) return; const mine = here().filter(e => e.lat !== undefined);
    globe().setNews({ fill: () => '#dbe1f1', lift: 34, floor: 170, stories: [...mine.map(e => ({ lat: e.lat, lon: e.lon, title: e.kind === 'birth' ? `Born: ${e.text}` : e.kind === 'death' ? `Died: ${e.text}` : e.text, note: yearName(e.year), fresh: true, size: 0.045, past: e })), ...items().filter(e => e.lat !== undefined && e.year !== years[at]).map(e => ({ lat: e.lat, lon: e.lon, size: 0.013 }))] });
    if (!fly) return; if (mine[0]) globe().flyTo(mine[0].lat, mine[0].lon); else if (here().some(e => e.india)) globe().flyTo(20, 79);
  }
  function go(i, quick) {
    at = Math.max(0, Math.min(years.length - 1, i)); face(); clearTimeout(wait);
    // While the slider moves only the year changes; the rest follows when it settles
    wait = setTimeout(() => { changed(true); pins(); }, quick ? 140 : 0);
  }
  const stop = () => { clearInterval(timer); timer = null; face(); };
  function refilter(year) {
    years = [...new Set(items().map(e => e.year))];
    const near = year === undefined ? -1 : years.reduce((b, y, i) => Math.abs(y - year) < Math.abs((years[b] ?? 1e9) - year) ? i : b, 0);
    // Open on something close to home when there is no year to return to
    const first = items().filter(e => e.kind === 'event' && e.lat !== undefined && !/kill|massacre|dead|death|burn|crash|bomb|attack|murder|execut|sink|earthquake/i.test(e.text)), start = first.filter(e => e.india).at(-1) ?? first.filter(e => e.top).at(-1) ?? first.at(-1);
    go(near >= 0 ? near : Math.max(0, years.indexOf(start?.year ?? years.at(-1))));
  }
  async function load(d, year) {
    const mine = ++ticket; stop(); day = d; want = year; data = null; error = false; years = []; at = 0; all = false; face(); changed(true); pins(false);
    try { const got = await get('/api/past?day=' + d); if (mine === ticket) data = got; } catch { if (mine === ticket) error = true; }
    if (mine !== ticket) return; if (data) refilter(want); else { face(); changed(true); }
    if (data?.films === 'late') setTimeout(films, 2500, mine, 8);
  }
  /** Add the films once they arrive, without moving the traveller. */
  async function films(mine, left) {
    if (mine !== ticket) return; let got; try { got = await get('/api/past?day=' + day); } catch { return; }
    if (mine !== ticket) return; if (got.films === 'late' && left) return setTimeout(films, 3000, mine, left - 1);
    const y = years[at]; data = got; years = [...new Set(items().map(e => e.year))]; if (y === undefined) return refilter(want ?? undefined);
    at = Math.max(0, years.indexOf(y)); face(); changed(false); pins(false);
  }
  dial.onclick = e => { const p = e.target.closest('button')?.dataset.p; if (!p) return; if (p === 'play') { if (timer) return stop(); if (at === years.length - 1) go(0); timer = setInterval(() => { if (document.hidden) return; if (at >= years.length - 1) return stop(); go(at + 1); }, 4500); face(); } else { stop(); go(at + +p); } };
  $('input').oninput = e => { if (timer) stop(); go(+e.target.value, true); };

  const card = e => `<li class="pcard">${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy">` : ''}<div><b>${esc(e.text)}</b>${e.langs ? `<span class="flang">${e.langs.join(', ')}</span>` : ''}${e.url ? `<a class="more" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" aria-label="Read about ${esc(e.text.slice(0, 80))}">Read more</a>` : ''}</div></li>`;
  const chip = (part, value, text, name, now) => `<button data-${part}="${value}" aria-pressed="${value === now}" aria-label="${name}">${text}</button>`;
  /** Twelve months and the days of the chosen one. Picking a month only turns the page; picking a day travels. */
  const calendar = () => `<div class="pcal" role="group" aria-label="Choose a day"><p>Pick any day, like your birthday</p><div class="pmonths">${MONTHS.map((n, i) => chip('month', i + 1, n.slice(0, 3), n, page)).join('')}</div>
    <div class="pdays">${Array.from({ length: lastDay(page) }, (_, i) => chip('day', i + 1, i + 1, `${i + 1} ${MONTHS[page - 1]}`, page === +day.slice(0, 2) ? +day.slice(3) : 0)).join('')}</div></div>`;
  function html() {
    const top = `<div class="pday"><button data-shift="-1" aria-label="Day before">‹</button><button class="pdate" data-open aria-expanded="${page > 0}"><h2>${dayName()}</h2><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 6l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></button><button data-shift="1" aria-label="Day after">›</button></div>${page ? calendar() : ''}
      <div class="fpick" role="group" aria-label="Show">${Object.entries(FILTERS).map(([f, n]) => `<button data-show="${f}" aria-pressed="${f === filter}">${n}</button>`).join('')}</div>`;
    if (error) return top + '<p>History is not answering right now.</p><button class="back" data-reload>Try again</button>';
    if (!data) return top + '<div class="wait"></div>'.repeat(5);
    if (!years.length) return top + `<p>${filter === 'film' && data.films === 'late' ? 'Looking up the films…' : filter === 'film' && data.films === 'down' ? 'The film records are not answering right now.' : 'Nothing recorded for this day. Try Everything, or another day.'}</p>`;
    const l = here();
    const main = Object.keys(TITLE).map(k => { const x = l.filter(e => e.kind === k); return x.length ? `<h3 class="fday">${TITLE[k]}</h3><ul>${x.map(card).join('')}</ul>` : ''; }).join('');
    const others = items().filter(e => e.year !== years[at]).reverse(), pick = all ? others : [...others.filter(e => e.india && e.kind !== 'death').slice(0, 6), ...others.filter(e => !e.india && e.top).slice(0, 6)].sort((a, b) => b.year - a.year);
    return top + `<p class="pyear">${yearName(years[at])}</p>` + main + (pick.length ? `<h3 class="fday">Other years on this day</h3><ul class="pmore">${pick.map(e => `<li><button data-year="${e.year}"><b>${yearName(e.year)}</b><span>${e.kind === 'birth' ? 'Born: ' : e.kind === 'death' ? 'Died: ' : ''}${esc(e.text)}${e.kind === 'film' ? ` (${e.langs.join(', ')} film)` : ''}</span></button></li>`).join('')}</ul>${all || pick.length >= others.length ? '' : `<button class="back" data-every>Show all ${others.length}</button>`}` : '')
      + '<p class="foot">Events from <a href="https://en.wikipedia.org/wiki/Special:OnThisDay" target="_blank" rel="noopener noreferrer">Wikipedia</a>, CC BY-SA 4.0. Pictures from Wikimedia Commons, credited on each article. Film dates mostly from Wikidata. Some pins mark only the country, and older dates can be uncertain.</p>';
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return false; const s = b.dataset;
    if ('open' in s) { stop(); page = page ? 0 : +day.slice(0, 2); changed(false); }
    else if (s.month) { page = +s.month; changed(false); }
    else if (s.day) { const d = `${two(page)}-${two(s.day)}`; page = 0; filter = 'all'; load(d); }
    else if (s.shift) { page = 0; const d = date(); d.setDate(d.getDate() + +s.shift); load(`${two(d.getMonth() + 1)}-${two(d.getDate())}`); }
    else if (s.show) { stop(); const y = years[at]; filter = s.show; all = false; refilter(filter === 'all' ? y : undefined); }
    else if (s.year) { stop(); go(years.indexOf(+s.year)); }
    else if ('every' in s) { all = true; changed(false); } else if ('reload' in s) load(day, want ?? undefined); else return false;
    return true;
  }
  function key(e) { if (e.key === 'Escape' && page) { page = 0; changed(false); dial.ownerDocument.querySelector('.pdate').focus(); } }
  return { html, click, key, show(v) { on = v; dial.hidden = !v; if (!v) return stop(); if (!data && !years.length) load(day); else { face(); pins(); } } };
}
