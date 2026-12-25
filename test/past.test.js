import test from 'node:test';
import assert from 'node:assert/strict';
import { locate, past, tidyDay, tidyFilms } from '../lib/past.js';

const page = (x = {}) => ({ title: 'T', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/T' } }, ...x });
test('places events by article position, then by a place named in the text', () => {
  assert.deepEqual(locate('Something', [page(), page({ coordinates: { lat: 1, lon: 2 } })]), { lat: 1, lon: 2 });
  const m = locate('A temple opens in Madurai, Tamil Nadu'); assert.ok(Math.abs(m.lat - 9.9) < 0.4 && Math.abs(m.lon - 78.1) < 0.4);
  assert.deepEqual(locate('A treaty is signed'), {});
});
test('keeps Indian births, drops others, and is not fooled by American Indian wars', () => {
  const l = tidyDay({ events: [{ year: 1793, text: 'Northwest Indian War: a detachment returns', pages: [] }, { year: 1927, text: 'A protest in Maharashtra, India', pages: [] }], births: [{ year: 1950, text: 'Raja, Indian actor', pages: [] }, { year: 1951, text: 'Bob, English actor', pages: [] }] });
  assert.deepEqual(l.map(e => [e.year, e.india]), [[1793, false], [1927, true], [1950, true]]);
});
test('uses only freely licensed pictures', () => {
  const pic = source => tidyDay({ events: [{ year: 2000, text: 'X', pages: [page({ thumbnail: { source } })] }] })[0].image;
  assert.equal(pic('https://upload.wikimedia.org/wikipedia/en/a.jpg'), null); assert.ok(pic('https://upload.wikimedia.org/wikipedia/commons/a.jpg'));
});
test('joins one film listed in several languages and keeps its first year', () => {
  const b = (date, lang) => ({ film: { value: 'Q1' }, name: { value: 'A' }, date: { value: date }, lang: { value: lang }, links: { value: '3' } });
  const [f, ...rest] = tidyFilms({ results: { bindings: [b('2020-01-12', 'Telugu'), b('2019-01-12', 'Malayalam')] } });
  assert.equal(rest.length, 0); assert.equal(f.year, 2019); assert.deepEqual(f.langs, ['Telugu', 'Malayalam']);
});
test('refuses days that do not exist', async () => { for (const d of ['02-30', '13-01', 'x', null]) assert.equal(await past(d), null); });
test('birthdays are not pinned to a guessed spot', () => assert.equal(tidyDay({ births: [{ year: 1950, text: 'Raja, Indian actor', pages: [] }] })[0].lat, undefined));
