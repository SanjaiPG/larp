// Chooses the stories for a catch-up. No page code, so it can be tested alone.
const HOUR = 36e5;
const words = t => new Set(t.toLowerCase().match(/[\p{L}\p{M}\d]{4,}/gu) ?? []);
const alike = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n >= 3 && n / Math.min(a.size, b.size) >= 0.45; };
const maxAge = c => ['code', 'space', 'careers', 'wow', 'startups'].includes(c) ? 96 * HOUR : 36 * HOUR;
const worth = (s, now) => 2 * Math.log2(1 + (s.outlets ?? 1)) + (s.image ? 3 : 0) + (s.summary ? 1 : 0) - (now - s.time) / HOUR / 8;

/** pools: { tn, in, world } story lists. Takes one story per liked subject in turn, then ends on a strange one. */
export function pickStories(pools, likes, seen = [], size = 10, now = Date.now()) {
  const gone = new Set(seen), used = {}, out = [];
  const all = Object.entries(pools).flatMap(([from, l]) => l.map(s => ({ ...s, from }))).filter(s => !gone.has(s.url) && now - s.time < maxAge(s.cat)).map(s => ({ s, w: words(s.title) }));
  const take = (cat, bonus = () => 0) => {
    // Lean towards whichever of home, India and the world has been shown least
    const best = all.filter(x => x.s.cat === cat && !out.some(o => o.s.url === x.s.url || alike(o.w, x.w)))
      .map(x => ({ x, v: worth(x.s, now) - 1.5 * (used[x.s.from] ?? 0) + bonus(x.s) })).sort((a, b) => b.v - a.v)[0]?.x;
    if (!best) return false;
    out.push(best); used[best.s.from] = (used[best.s.from] ?? 0) + 1; return true;
  };
  const turn = likes.filter(c => c !== 'wow');
  for (let more = true; more && out.length < size;) { more = false; for (const c of turn) if (out.length < size && take(c)) more = true; }
  // Outlets that specialise in oddities beat travel pieces and "goes viral" headlines
  take('wow', s => /Oddity|Odd News/.test(s.source) ? 12 : s.from === 'world' && !/Atlas Obscura/.test(s.source) ? 6 : 0);
  return out.map(o => o.s);
}
