import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFilms } from '../lib/films.js';

const table = rows => `<table class="wikitable"><tbody>${rows}</tbody></table>`, head = '<tr><th colspan="2">Opening</th><th>Title</th><th>Director</th><th>Cast</th><th>Studio</th></tr>';
test('reads spanning month and day cells', () => {
  const l = parseFilms(table(head + '<tr><td rowspan="3"><b>J<br />A<br />N</b></td><td rowspan="2"><b>8</b></td><td><i><a href="/wiki/One">One</a></i></td><td>A. B.</td><td><ul><li>C D</li><li>E F</li></ul></td><td>X, ZEE5</td></tr><tr><td><i>Two</i><sup>[1]</sup></td><td>G</td><td>H, I</td><td>Y</td></tr><tr><td><b>15</b></td><td><i>Three &amp; Four</i></td><td>J</td><td>K</td><td>Z</td></tr>'), 2027);
  assert.deepEqual(l.map(f => [f.title, f.date]), [['One', '2027-01-08'], ['Two', '2027-01-08'], ['Three & Four', '2027-01-15']]);
  assert.equal(l[0].cast, 'C D, E F'); assert.equal(l[0].stream, 'ZEE5'); assert.equal(l[0].wiki, '/wiki/One'); assert.equal(l[1].stream, null);
});
test('splits a combined cast and crew cell', () => {
  const [f] = parseFilms(table('<tr><th colspan="2">Opening</th><th>Title</th><th>Production company</th><th>Cast and crew</th></tr><tr><td>MARCH</td><td>5</td><td><i>Big</i></td><td>S</td><td>Ann Lee (director); Bo Ray (screenplay); Cy Poe, Di Fox</td></tr>'), 2027);
  assert.equal(f.director, 'Ann Lee'); assert.equal(f.cast, 'Cy Poe, Di Fox'); assert.equal(f.date, '2027-03-05');
});
test('skips box office tables and keeps undated films', () => {
  assert.equal(parseFilms(table('<tr><th>Rank</th><th>Title</th><th>Director</th><th>Worldwide gross</th></tr><tr><td>1</td><td><i>Hit</i></td><td>A</td><td>9</td></tr>'), 2026).length, 0);
  assert.equal(parseFilms(table('<tr><th>Title</th><th>Director</th><th>Cast</th></tr><tr><td><i>Later</i></td><td>A</td><td>B</td></tr>'), 2026)[0].date, null);
});
test('reads one-cell dates and lists headed by name', () => {
  const l = parseFilms(table('<tr><th>Opening</th><th>Name</th><th>Genre</th><th>Director</th><th>Cast</th></tr><tr><td rowspan="2">1 January</td><td>Amba</td><td>Drama</td><td>V</td><td>P</td></tr><tr><td>Title Match</td><td>Drama</td><td>W</td><td>Q</td></tr>'), 2026);
  assert.deepEqual(l.map(f => [f.title, f.date, f.director]), [['Amba', '2026-01-01', 'V'], ['Title Match', '2026-01-01', 'W']]);
});
