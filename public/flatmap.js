// The India state map and the Tamil Nadu kolam. Both are plain SVG.
import india from './vendor/india.js';
import { calmMotion } from './globe.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };
const TN = { west: 76.23, east: 80.35, south: 8.08, north: 13.56 }; // edges of the state, to place towns on the outline

/** A closed loop with k petals, like one line of a sikku kolam. */
function loop(x, y, r, k, turn, depth) {
  let d = ''; const N = k * 16;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = r * (1 - depth + depth * Math.cos(k * a)); d += `${i ? 'L' : 'M'}${(x + q * Math.cos(a + turn)).toFixed(2)} ${(y + q * Math.sin(a + turn)).toFixed(2)}`; }
  return d + 'Z';
}

export function createFlatMap({ stage, onArea, onHover }) {
  const box = document.createElement('div'); box.id = 'flat'; box.hidden = true; stage.prepend(box);
  const svg = el('svg', { role: 'group' }); const cards = document.createElement('div'); cards.id = 'cards'; box.append(svg, cards);
  let redraw = () => {}, drawn = '';

  function draw({ kind, areas, cat, tamil, chosen, note }) {
    svg.replaceChildren(); cards.replaceChildren(); box.className = kind;
    const nameOf = a => tamil && a.ta ? a.ta : a.name, count = a => a.n?.[cat] ?? 0, first = drawn !== kind; drawn = kind;
    const tap = (node, a) => {
      Object.entries({ tabindex: 0, role: 'button', 'aria-label': nameOf(a) + (a.n ? `, ${count(a)}` : ''), class: 'area' + (a.id === chosen ? ' on' : '') }).forEach(([k, v]) => node.setAttribute(k, v));
      node.onclick = () => onArea(a); node.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onArea(a); } };
      node.onpointermove = e => onHover(`${nameOf(a)}${a.n ? `: ${note(count(a))}` : ''}`, e); node.onpointerleave = e => onHover('', e);
    };
    const spots = [];
    if (kind === 'in') {
      svg.setAttribute('viewBox', india.viewBox);
      const by = Object.fromEntries(areas.map(a => [a.id, a])), max = Math.max(1, ...areas.map(count));
      for (const l of india.locations) {
        const p = el('path', { d: l.path }, svg), a = by[l.id]; if (!a) { p.setAttribute('class', 'quiet'); continue; }
        p.style.setProperty('--n', count(a) ? 0.35 + 0.65 * Math.sqrt(count(a) / max) : 0.12); tap(p, a);
        const b = p.getBBox(); spots.push({ a, x: b.x + b.width / 2, y: b.y + b.height / 2, r: 3 });
        if (b.width > 45 && b.height > 25) { const t = el('text', { x: b.x + b.width / 2, y: b.y + b.height / 2 + 4 }, svg); t.textContent = a.name; }
      }
      svg.append(...svg.querySelectorAll('text'));
      for (const s of spots) if (count(s.a) && s.a.top[cat]) el('circle', { cx: s.x, cy: s.y - 9, r: 2.6, class: 'dot' }, svg);
    } else {
      const land = el('path', { d: india.locations.find(l => l.id === 'tn').path, class: 'land' }, svg), b = land.getBBox(), pad = b.width * 0.06;
      svg.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
      el('path', { d: land.getAttribute('d'), class: 'edge' }, svg);
      const X = lon => b.x + (lon - TN.west) / (TN.east - TN.west) * b.width, Y = lat => b.y + (TN.north - lat) / (TN.north - TN.south) * b.height;
      const max = Math.max(1, ...areas.map(count)), u = b.width / 100;
      for (const a of [...areas].sort((p, q) => count(q) - count(p))) {
        const n = count(a); let r = n ? u * (2.6 + 5.6 * Math.sqrt(n / max)) : u * 1.5; const x = X(a.lon), y = Y(a.lat);
        for (const s of spots) r = Math.min(r, Math.max(u * 1.5, Math.hypot(s.x - x, s.y - y) - s.r - u * 0.4)); // flowers never touch
        spots.push({ a, x, y, r });
      }
      // Pulli: the grid of rice-flour dots a kolam is drawn around
      const step = u * 3.6, pt = svg.createSVGPoint(), dots = el('g', { class: 'pulli' }, svg);
      for (let y = b.y, j = 0; y < b.y + b.height; y += step * 0.87, j++) for (let x = b.x + (j % 2) * step / 2; x < b.x + b.width; x += step) {
        pt.x = x; pt.y = y; if (land.isPointInFill(pt) && !spots.some(s => Math.hypot(s.x - x, s.y - y) < s.r + u)) el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: u * 0.36 }, dots);
      }
      spots.forEach((s, i) => {
        const g = el('g', {}, svg); tap(g, s.a); el('circle', { cx: s.x, cy: s.y, r: Math.max(s.r, u * 2.6), class: 'hit' }, g);
        if (count(s.a)) {
          const k = s.r > u * 5 ? 8 : s.r > u * 3.4 ? 6 : 4;
          for (const turn of [0, Math.PI / k]) { const p = el('path', { d: loop(s.x, s.y, s.r, k, turn, 0.3), class: 'line', pathLength: 1 }, g); if (first && !calmMotion) { p.classList.add('drawing'); p.style.animationDelay = i * 45 + 'ms'; } }
          el('circle', { cx: s.x, cy: s.y, r: s.r * 0.24, class: 'heart' }, g);
        } else el('circle', { cx: s.x, cy: s.y, r: u * 0.9, class: 'bud' }, g);
      });
    }
    redraw = () => place({ spots, count, cat, nameOf, kind }); redraw();
  }

  /** Names beside the biggest places, and headline cards down each side where there is room. */
  function place({ spots, count, cat, nameOf, kind }) {
    cards.replaceChildren(); const m = svg.getScreenCTM(), r = box.getBoundingClientRect(); if (!m || !r.width) return;
    const at = s => ({ x: s.x * m.a + m.e - r.left, y: s.y * m.d + m.f - r.top, r: s.r * m.a });
    const ranked = spots.filter(s => count(s.a)).sort((a, b) => count(b.a) - count(a.a)), taken = spots.map(s => { const p = at(s); return [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]; });
    const roomy = r.width > 680, W = Math.min(195, r.width * 0.23), used = new Set(), rows = { left: [], right: [] }, mid = r.width / 2;
    if (roomy) for (const s of ranked) {
      const story = s.a.top[cat]; if (!story || used.has(story.url)) continue;
      const p = at(s), side = p.x < mid ? 'left' : 'right', go = rows[side].length < 3 ? side : side === 'left' ? 'right' : 'left';
      if (rows[go].length >= 3) break; rows[go].push({ s, p, story }); used.add(story.url);
    }
    const wires = el('svg', { class: 'wires', width: r.width, height: r.height }); cards.append(wires);
    for (const side of ['left', 'right']) {
      let y = side === 'left' ? 120 : 84; const items = rows[side].sort((a, b) => a.p.y - b.p.y);
      items.forEach((o, i) => {
        const b = document.createElement('button'), n = document.createElement('small'), t = document.createElement('span'); b.className = 'card'; b.style.width = W + 'px';
        n.textContent = nameOf(o.s.a); t.textContent = o.story.title; b.append(n, t); b.onclick = () => onArea(o.s.a); cards.append(b);
        const h = b.offsetHeight, left = items.length - i, limit = r.height - 90 - left * (h + 14); y = Math.max(y, Math.min(o.p.y - h / 2, limit));
        const x = side === 'left' ? 20 : r.width - W - 20;
        // Slide below any kolam the card would hide
        if (kind === 'tn') for (const f of ranked.map(at).sort((a, b) => a.y - b.y)) if (f.x + f.r > x && f.x - f.r < x + W && f.y + f.r > y && f.y - f.r < y + h) y = f.y + f.r + 6;
        b.style.left = x + 'px'; b.style.top = y + 'px';
        const x1 = side === 'left' ? x + W : x, y1 = y + h / 2, dx = o.p.x - x1, dy = o.p.y - y1, L = Math.hypot(dx, dy) || 1;
        el('line', { x1, y1, x2: o.p.x - dx / L * o.p.r, y2: o.p.y - dy / L * o.p.r }, wires); taken.push([x, y, x + W, y + h]); y += h + 14;
      });
    }
    if (kind !== 'tn') return;
    for (const s of [...ranked, ...spots.filter(s => !count(s.a))]) {
      const t = document.createElement('i'), p = at(s); t.textContent = nameOf(s.a); if (!count(s.a)) t.className = 'faint'; cards.append(t); const w = t.offsetWidth, h = t.offsetHeight;
      const spot = [[p.x - w / 2, p.y + p.r + 1], [p.x + p.r + 3, p.y - h / 2], [p.x - p.r - 3 - w, p.y - h / 2], [p.x - w / 2, p.y - p.r - h - 1]].find(([x, y]) => x > 4 && x + w < r.width - 4 && !taken.some(b => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]));
      if (!spot) { t.remove(); continue; }
      t.style.left = spot[0] + 'px'; t.style.top = spot[1] + 'px'; taken.push([spot[0], spot[1], spot[0] + w, spot[1] + h]);
    }
  }
  const watch = new ResizeObserver(() => redraw()); watch.observe(box); document.fonts?.ready.then(() => redraw());
  return { draw, clear() { svg.replaceChildren(); cards.replaceChildren(); redraw = () => {}; drawn = ''; }, show(on) { box.hidden = !on; if (!on) drawn = ''; } };
}
