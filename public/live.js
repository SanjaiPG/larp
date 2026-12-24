// Live instruments. Everything here is public, keyless and read-only.
const HOME = { en: [[39, -98], [53, -1.6], [22, 79], [56, -106], [-25, 134], [9.5, 8]], es: [[40, -3.6], [23, -102], [-35, -65], [4, -73]], pt: [[-10, -52], [39.6, -8]], fr: [[46.6, 2.4], [53, -72], [5, -4]], de: [[51, 10], [47.6, 14.4]], ar: [[26.6, 30], [24, 45], [33, 43]], zh: [[23.7, 121], [22.3, 114]], ru: [[56, 38], [57, 65]], ja: [[36, 138]], it: [[42.8, 12.6]], pl: [[52, 19]], nl: [[52, 5.5]], uk: [[49, 31]], sv: [[62, 15]], fa: [[32, 54]], he: [[31, 35]], tr: [[39, 35]], ko: [[36, 128]], vi: [[16, 108]], id: [[-2, 114]], cs: [[50, 15]], fi: [[64, 26]], hu: [[47, 19]], ro: [[46, 25]], el: [[39, 22]], no: [[62, 9]], da: [[56, 9]], ca: [[41.7, 1.8]], th: [[15, 101]], hi: [[26, 80]], bn: [[24, 90]], ta: [[11, 78]], ur: [[30, 70]], sr: [[44, 21]], bg: [[43, 25]], hy: [[40, 45]], ka: [[42, 43.5]], az: [[40, 48]], kk: [[48, 67]], uz: [[41, 64]], ms: [[4, 102]], tl: [[13, 122]], sw: [[-6, 35]], af: [[-29, 24]], eu: [[43, -2.6]], sk: [[48.7, 19.6]], hr: [[45, 16]], sl: [[46, 15]], lt: [[55, 24]], lv: [[57, 25]], et: [[59, 26]], be: [[53, 28]], ml: [[10, 76]], te: [[17, 79]], mr: [[19, 75]] };
const RUDE = /porn|sex|nsfw|nude|hentai|xxx|fuck|lewd|onlyfans/i;
const edits = new Map(), stamps = [], started = Date.now();
export const live = {
  ok: false, rate: null, tags: [], news: [],
  busy: () => [...edits.values()].filter(e => e.n > 2 && !RUDE.test(e.title)).sort((a, b) => b.n - a.n).slice(0, 6).map(e => ({ title: e.title, url: e.url, note: `${e.n} edits, ${e.lang} Wikipedia` }))
};
const names = new Intl.DisplayNames(['en'], { type: 'language' });
const lang = c => { try { return names.of(c); } catch { return c; } };

export function startLive({ onStrike, onChange }) {
  const es = new EventSource('https://stream.wikimedia.org/v2/stream/recentchange');
  es.onopen = () => { live.ok = true; onChange(); };
  es.onerror = () => { live.ok = false; };
  es.onmessage = m => {
    let e; try { e = JSON.parse(m.data); } catch { return; }
    if (e.bot || e.namespace !== 0 || (e.type !== 'edit' && e.type !== 'new')) return;
    const code = /^([a-z-]+)\.wikipedia\.org$/.exec(e.server_name)?.[1]; if (!code) return;
    stamps.push(Date.now());
    const k = e.meta?.uri ?? e.title, x = edits.get(k) ?? { n: 0, title: e.title, url: `https://${code}.wikipedia.org/wiki/${encodeURIComponent(e.title)}`, lang: lang(code) };
    x.n++; edits.set(k, x);
    if (edits.size > 4000) for (const [key, v] of edits) if (v.n === 1) edits.delete(key);
    const home = HOME[code]; if (!home) return;
    const [lat, lon] = home[Math.floor(Math.random() * home.length)], j = () => (Math.random() - 0.5) * 7;
    onStrike(lat + j(), lon + j());
  };
  setInterval(() => {
    const cut = Date.now() - 60000; while (stamps[0] < cut) stamps.shift();
    const span = Math.min(60, (Date.now() - started) / 1000); live.rate = live.ok && span > 5 ? Math.round(stamps.length * 60 / span) : null; onChange();
  }, 4000);
  const poll = async () => {
    await Promise.allSettled([
      fetch('https://mastodon.social/api/v1/trends/tags?limit=12').then(r => r.json()).then(l => {
        live.tags = l.filter(t => !RUDE.test(t.name)).slice(0, 7).map(t => { const a = +t.history[0].accounts + +t.history[1].accounts; return { title: '#' + t.name, url: `https://mastodon.social/tags/${encodeURIComponent(t.name)}`, note: `${a.toLocaleString('en')} people in two days` }; });
      }),
      fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30').then(r => r.json()).then(j => {
        const heat = h => h.points / Math.max(1, (Date.now() / 1000 - h.created_at_i) / 3600);
        live.news = j.hits.sort((a, b) => heat(b) - heat(a)).slice(0, 7).map(h => ({ title: h.title, url: `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`, note: `${Math.round(heat(h))} points an hour, ${h.num_comments ?? 0} comments` }));
      })
    ]);
    onChange();
  };
  poll(); setInterval(poll, 3e5);
}
