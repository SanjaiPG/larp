// The daily catch-up: ten stories you care about, one card at a time, then a strange one.
import { pickStories } from './pick.js';

const KEY = 'catchup', LIKES = ['ai', 'code', 'tech', 'movies', 'music', 'sports', 'auto'];
const today = () => new Date().toLocaleDateString('en-CA');

export function createCatchup({ button, dialog, subjects, icon, name, esc, ago, stories }) {
  let mem = { likes: null, day: '', deck: [], i: 0, seen: [] };
  try { mem = { ...mem, ...JSON.parse(localStorage[KEY]) }; } catch {}
  const save = () => { try { localStorage[KEY] = JSON.stringify(mem); } catch {} };
  const part = () => { const h = new Date().getHours(); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };
  const current = () => mem.day === today() && mem.deck.length, done = () => current() && mem.i >= mem.deck.length;
  let making = 0;

  function label() {
    button.innerHTML = `<b>${part()} catch-up</b><span>${done() ? 'You’re caught up' : current() && mem.i ? `Carry on from story ${mem.i + 1}` : '10 stories, 2 minutes'}</span>`;
  }
  const frame = (body, nav, bar = '') => {
    dialog.innerHTML = `<div class="ctop">${bar}<button class="cx" data-go="close" aria-label="Close"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><div class="cbody">${body}</div><div class="cnav">${nav}</div>`;
    dialog.querySelector('h2')?.focus();
  };

  function choose() {
    const on = new Set(mem.likes ?? LIKES);
    frame(`<h2 tabindex="-1">What are you into?</h2><p>Your catch-up is built from these. It always ends with something crazy.</p><div class="cpick">${subjects().filter(c => c !== 'wow').map(c => `<button data-like="${c}" aria-pressed="${on.has(c)}">${icon(c)}${name(c)}</button>`).join('')}</div>`,
      '<button class="cgo" data-go="start">Start</button>');
  }
  async function make() {
    const mine = ++making;
    frame('<h2 tabindex="-1">Picking your stories…</h2><div class="wait"></div><div class="wait"></div><div class="wait"></div>', '');
    const deck = pickStories(await stories(), mem.likes, mem.seen);
    if (mine !== making || !dialog.open) return;
    if (!deck.length) return frame('<h2 tabindex="-1">Nothing new yet</h2><p>You have seen everything in your subjects, or the news sources are resting. Try again in a while, or add more subjects.</p>', '<button data-go="choose">Change subjects</button><button class="cgo" data-go="retry">Try again</button>');
    Object.assign(mem, { day: today(), deck, i: 0 }); show();
  }
  function show(way = 0) {
    const { deck, i } = mem, s = deck[i];
    if (s && !mem.seen.includes(s.url)) mem.seen = [...mem.seen, s.url].slice(-400);
    save(); label();
    if (!s) return frame(`<h2 tabindex="-1">You’re caught up</h2><p>Want to go back to one?</p><ol class="cdone">${deck.map((s, n) => `<li><button data-to="${n}">${esc(s.title)}</button></li>`).join('')}</ol>`, '<button data-go="choose">Change subjects</button><button data-go="more">10 more</button><button class="cgo" data-go="close">Done</button>');
    const last = i === deck.length - 1;
    frame(`<article class="${s.image ? '' : 'plain'}" ${/[\u0b80-\u0bff]/.test(s.title) ? 'lang="ta"' : ''}>${s.image ? `<img src="${esc(s.image)}" alt="">` : ''}<div><p class="ckind">${icon(s.cat)}${last && s.cat === 'wow' ? 'And something crazy' : name(s.cat)}</p><h2 tabindex="-1">${esc(s.title)}</h2>${s.summary ? `<p class="csum">${esc(s.summary)}</p>` : ''}<p class="meta">${ago(s.time)}, ${esc(s.source)}${s.outlets > 1 ? ` and ${s.outlets - 1} more` : ''}${s.where ? `, ${esc(s.where)}` : ''}</p></div></article>`,
      `<button data-go="back" ${i ? '' : 'disabled'}>Back</button><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Read full story</a><button class="cgo" data-go="next">${last ? 'Finish' : 'Next'}</button>`,
      `<div class="cbar" role="img" aria-label="Story ${i + 1} of ${deck.length}">${deck.map((_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div>`);
    const art = dialog.querySelector('article'), im = dialog.querySelector('img');
    if (way) art.animate?.([{ transform: `translateX(${way * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180, easing: 'ease-out' });
    if (im) im.onerror = () => { im.remove(); art.classList.add('plain'); };
    const after = deck[i + 1]?.image; if (after) new Image().src = after; // ready before you get there
  }
  const step = d => { if (!dialog.querySelector('article')) return; const i = mem.i + d; if (i < 0) return; mem.i = i; show(d); };

  button.onclick = () => { dialog.showModal(); mem.likes?.length ? current() ? show() : make() : choose(); };
  dialog.onclick = e => {
    if (e.target === dialog) return dialog.close(); // the dimmed area outside
    const b = e.target.closest('button'); if (!b) return; const go = b.dataset.go;
    if (b.dataset.like) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); dialog.querySelector('.cgo').disabled = !dialog.querySelector('[data-like][aria-pressed=true]'); }
    else if (b.dataset.to) { mem.i = +b.dataset.to; show(); }
    else if (go === 'close') dialog.close();
    else if (go === 'choose') choose();
    else if (go === 'start') { mem.likes = [...dialog.querySelectorAll('[data-like][aria-pressed=true]')].map(b => b.dataset.like); save(); make(); }
    else if (go === 'more' || go === 'retry') make();
    else if (go === 'next') step(1); else if (go === 'back') step(-1);
  };
  dialog.onkeydown = e => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
  let from = null;
  dialog.addEventListener('touchstart', e => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  dialog.addEventListener('touchend', e => { if (!from) return; const t = e.changedTouches[0], x = t.clientX - from.clientX; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(t.clientY - from.clientY)) step(x < 0 ? 1 : -1); from = null; });
  addEventListener('focus', label); label();
}
