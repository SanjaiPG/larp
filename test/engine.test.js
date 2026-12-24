import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, category, forecast, buildArchive, usual, reach } from '../public/engine.js';

const flat = Array(10).fill(10000);
const kind = tail => classify([...flat, ...tail], 9 + tail.length).kind;
test('each phenomenon is recognised', () => {
  assert.equal(kind([10000]), 'calm');
  assert.equal(kind([90000]), 'quake');
  assert.equal(kind([35000]), 'storm');
  assert.equal(kind([12000, 14000]), 'wave');
  assert.equal(kind([18000, 17000]), 'heat');
  assert.equal(kind([90000, 30000]), 'cloud');
});
test('usual level ignores the spike day itself and respects the floor', () => {
  assert.equal(usual([...flat, 99999], 10), 10000);
  assert.equal(usual([0, 0, 0], 2), 1000);
});
test('storm categories step up with extra views', () => {
  assert.deepEqual([1e4, 5e4, 2e5, 5e5, 1e6].map(category), [1, 2, 3, 4, 5]);
});
test('reach counts places charting that day', () => {
  assert.deepEqual(reach({ US: [0, 5], GB: [3, 0] }, 1), ['US']);
});
test('forecast learns decay and never peeks past the given day', () => {
  const spikes = Array.from({ length: 40 }, (_, i) => { const s = Array(21).fill(2000), at = 6 + i % 8; for (let d = at; d < 21; d++) s[d] = 2000 + 200000 * 0.5 ** (d - at); return s; });
  const s = Array(21).fill(2000); s[15] = 202000;
  const [a] = forecast(buildArchive(spikes), s, 15);
  assert.ok(a.mid > 90000 && a.mid < 115000, String(a.mid));
  const tampered = spikes.map(x => x.map((v, d) => d > 15 ? 9e6 : v));
  assert.equal(forecast(buildArchive(tampered), s, 15)[0].mid, a.mid);
});
test('estimated days are never learned from', () => {
  const gap = Array(21).fill(false); gap[10] = true;
  const a = buildArchive([Array(21).fill(5000)], gap);
  assert.ok(a.length && a.every(x => ![10, 11, 12].includes(x.d)));
});
