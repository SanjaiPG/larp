// The meteorology. Pure functions, shared by the collector, the page and the tests.
// A "series" is daily views; 0 means the topic was below the source's publishing threshold.

export const FLOOR = 1000; // global views assumed when a topic is off every chart
export const LOCAL = 90; // the source publishes nothing below 90 views per place
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + ((s[l + 1] ?? s[l]) - s[l]) * (i - l); };

/** Usual level: the median of the seven days before day d. */
export function usual(s, d, floor = FLOOR) {
  const w = s.slice(Math.max(0, d - 7), d);
  return Math.max(floor, w.length ? median(w) : 0);
}

/** What kind of weather is this topic on day d? */
export function classify(s, d, floor = FLOOR) {
  const v = s[d], base = usual(s, d, floor);
  const prev = Math.max(floor, s[d - 1] ?? 0), prev2 = Math.max(floor, s[d - 2] ?? 0);
  const past = s.slice(Math.max(0, d - 5), d);
  const peak = Math.max(floor, ...past);
  const excess = Math.max(0, v - base), ratio = v / base, change = v / prev - 1;
  let kind = 'calm';
  if (v >= prev * 6 && v >= peak * 4) kind = 'quake';
  else if (v < peak * 0.7 && peak >= base * 1.5) kind = 'cloud';
  else if (ratio >= 3) kind = 'storm';
  else if (change >= 0.12 && prev >= prev2 * 1.05 && ratio >= 1.25) kind = 'wave';
  else if (ratio >= 1.5) kind = 'heat';
  const lost = Math.max(0, peak - v);
  const strength = kind === 'cloud' ? lost : excess;
  return { kind, v, base, prev, peak, excess, lost, ratio, change, strength, magnitude: Math.log10(Math.max(1, excess)) };
}

/** Storm category 1-5, by extra views. */
export const category = excess => 1 + [5e4, 125e3, 3e5, 75e4].filter(x => excess >= x).length;

/** Places where the topic is charting on day d. */
export const reach = (local, d) => Object.keys(local).filter(c => local[c][d] > 0);

const L = (s, d) => Math.log(Math.max(FLOOR, s[d]));
const features = (s, d) => [L(s, d) - L(s, d - 1), L(s, d - 1) - L(s, d - 2), L(s, d) - Math.log(usual(s, d))];

/** Every past moment we can learn from. Estimated (gap) days teach nothing, so they are skipped. */
export function buildArchive(all, gap = []) {
  const out = [];
  for (const s of all) for (let d = 4; d < s.length - 1; d++) {
    if (s[d] <= FLOOR || gap[d] || gap[d - 1] || gap[d - 2]) continue;
    out.push({ d, s, gap, f: features(s, d) });
  }
  return out;
}

/**
 * Analog forecast: find the past moments that moved most like this one and
 * see what they did next. Uses only outcomes already known on day d.
 */
export function forecast(archive, s, d, horizon = 3, k = 60) {
  const f = features(s, d), v = Math.max(FLOOR, s[d]), days = [];
  const near = [];
  for (const a of archive) {
    if (a.d >= d || a.s === s) continue;
    near.push([(a.f[0] - f[0]) ** 2 + 0.5 * (a.f[1] - f[1]) ** 2 + (a.f[2] - f[2]) ** 2, a]);
  }
  near.sort((x, y) => x[0] - y[0]);
  for (let h = 1; h <= horizon; h++) {
    const moves = [];
    for (const [, a] of near) {
      if (a.d + h > d || a.gap[a.d + h]) continue;
      moves.push(L(a.s, a.d + h) - L(a.s, a.d));
      if (moves.length === k) break;
    }
    if (moves.length < 15) break;
    days.push({ mid: v * Math.exp(median(moves)), low: v * Math.exp(quantile(moves, 0.2)), high: v * Math.exp(quantile(moves, 0.8)) });
  }
  return days;
}
