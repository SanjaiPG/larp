// The film release calendar: a month to tap, and the films from that day on.
const GROUPS = { all: 'All', tamil: 'Kollywood', hindi: 'Bollywood', telugu: 'Tollywood', malayalam: 'Mollywood', kannada: 'Sandalwood', india: 'More Indian', hollywood: 'Hollywood', korean: 'Korean', japanese: 'Japanese', world: 'World' };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const local = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +(s.slice(8) || 1));
const shift = (s, n) => { const d = local(s); d.setDate(d.getDate() + n); return iso(d); };

export function createFilms({ get, esc, changed, news }) {
  let data = null, error = false, busy = false, got = 0, group = 'all', from = null, month = null, shown = 25, tba = false;
  try { group = GROUPS[localStorage.films] ? localStorage.films : 'all'; } catch {}
  const today = () => iso(new Date());

  async function load() {
    if (busy || data && !data.late && !data.missing && Date.now() - got < 18e5) return; busy = true;
    try { data = await get('/api/films'); error = false; got = Date.now(); } catch { error = !data; }
    busy = false; changed();
    if (data?.late || data?.missing) setTimeout(load, data.late ? 5000 : 30000);
  }
  const mine = l => group === 'all' ? l : l.filter(f => f.groups.includes(group));
  function calendar(films) {
    const n = {}; for (const f of films) n[f.date] = (n[f.date] ?? 0) + 1;
    const d = local(month + '-01'), blanks = (d.getDay() + 6) % 7, days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), now = new Date(), first = iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7), last = films.at(-1)?.date.slice(0, 7) ?? month;
    const cell = i => { const day = `${month}-${String(i).padStart(2, '0')}`, c = n[day] ?? 0; return `<button data-day="${day}" class="${c > 7 ? 'c3' : c > 3 ? 'c2' : c ? 'c1' : ''}${day === today() ? ' today' : ''}" ${day === from ? 'aria-pressed="true"' : ''} aria-label="${d.toLocaleDateString('en-IN', { month: 'long' })} ${i}, ${c} film${c === 1 ? '' : 's'}"><b>${i}</b>${c ? `<span>${c}</span>` : ''}</button>`; };
    return `<div class="fmonth"><button data-move="-1" aria-label="Previous month" ${month <= first ? 'disabled' : ''}>‹</button><h3>${d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h3><button data-move="1" aria-label="Next month" ${month >= last ? 'disabled' : ''}>›</button></div>
      <div class="fgrid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<i>${x}</i>`).join('')}${'<u></u>'.repeat(blanks)}${Array.from({ length: days }, (_, i) => cell(i + 1)).join('')}</div>`;
  }
  // One-word titles such as King need the lead actor to mean anything
  const query = f => `"${f.title}" ${/\s/.test(f.title) || !f.cast ? 'movie' : f.cast.split(', ')[0]}`;
  const film = f => `<li class="film"><div><b>${f.wiki ? `<a href="https://en.wikipedia.org${esc(f.wiki)}" target="_blank" rel="noopener noreferrer">${esc(f.title)}</a>` : esc(f.title)}</b><span class="flang">${f.langs.join(', ')}${f.stream ? `, streaming on ${f.stream}` : ''}</span>${f.cast ? `<span>${esc(f.cast)}</span>` : ''}${f.director ? `<span class="meta">Directed by ${esc(f.director)}</span>` : ''}</div>
    <div class="facts"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${f.title} ${f.langs[0] === 'Hollywood' ? '' : f.langs[0]} official trailer ${(f.date ?? '').slice(0, 4)}`)}" target="_blank" rel="noopener noreferrer" aria-label="Trailer for ${esc(f.title)}">Trailer</a><button data-news="${esc(query(f))}" aria-label="News about ${esc(f.title)}">News</button></div></li>`;
  const dayName = s => { const t = today(), long = local(s).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }); return s === t ? `Today, ${long}` : s === shift(t, 1) ? `Tomorrow, ${long}` : s === shift(t, -1) ? `Yesterday, ${long}` : long; };

  function html() {
    from ??= today(); month ??= from.slice(0, 7);
    const chips = `<div class="fpick" role="group" aria-label="Film industry">${Object.entries(GROUPS).map(([g, n]) => `<button data-group="${g}" aria-pressed="${g === group}">${n}</button>`).join('')}</div>`, head = '<div class="top"><h2>Film releases</h2></div>' + chips;
    if (error) return head + '<p>Could not load the release dates.</p><button class="back" data-again>Try again</button>';
    if (!data || !data.films.length && data.late + data.missing) return head + '<div class="wait"></div>'.repeat(6);
    const all = mine(data.films), next = all.filter(f => f.date >= from), list = next.slice(0, shown), un = mine(data.undated), days = [...new Set(list.map(f => f.date))];
    const back = shift(today(), -14), recent = from === back;
    const wait = data.late + data.missing;
    return head + (wait ? `<p class="fwait">Still adding films: ${wait} more list${wait > 1 ? 's' : ''} to read. This takes a few minutes the first time.</p>` : '') + calendar(all) + `<div class="fjump"><button data-day="${recent ? today() : back}">${recent ? 'Go to today' : 'Out in the past two weeks'}</button>${from !== today() && !recent ? `<button data-day="${today()}">Go to today</button>` : ''}</div>`
      + (days.map(d => `<h3 class="fday">${dayName(d)}</h3><ul>${list.filter(f => f.date === d).map(film).join('')}</ul>`).join('') || `<p>No ${group === 'all' ? '' : GROUPS[group] + ' '}films have a confirmed date from here on yet.</p>`)
      + (next.length > shown ? '<button class="back" data-more>Show more films</button>' : '')
      + (un.length ? `<details ${tba ? 'open' : ''}><summary>${un.length} announced, no exact date yet</summary><ul>${un.map(film).join('')}</ul></details>` : '')
      + `<p class="foot">Dates from <a href="https://en.wikipedia.org/wiki/Lists_of_films" target="_blank" rel="noopener noreferrer">Wikipedia’s film lists</a>, CC BY-SA 4.0. Release dates often move, so check before you book.</p>`;
  }
  /** Returns true when the click was one of ours. */
  function click(e) {
    if (e.target.closest('summary')) { tba = !tba; return true; }
    const b = e.target.closest('button'); if (!b) return false; const s = b.dataset;
    if (s.group) { group = s.group; shown = 25; try { localStorage.films = group; } catch {} }
    else if (s.day) { from = s.day; month = from.slice(0, 7); shown = 25; }
    else if (s.move) { const d = local(month + '-01'); d.setMonth(d.getMonth() + +s.move); month = iso(d).slice(0, 7); const t = today(); from = month === t.slice(0, 7) ? t : month + '-01'; shown = 25; }
    else if ('more' in s) shown += 25; else if ('again' in s) load();
    else if (s.news) { news(s.news); return true; } else return false;
    changed(); return true;
  }
  return { html, click, load, soon: () => { const t = today(), end = shift(t, 6); return data ? data.films.filter(f => f.date >= t && f.date <= end).length : 0; } };
}
