import test from 'node:test';
import assert from 'node:assert/strict';
import { pickStories } from '../public/pick.js';
import { summarise } from '../lib/feeds.js';

const now = Date.now(), w = 'alpha bravo carrot delta eagle falcon garden hammer island jacket kettle ladder'.split(' ');
const make = (cat, n, from = 'x') => w.slice(0, n).map((a, i) => ({ title: `${cat} ${a} ${from}`, url: `${from}/${cat}/${i}`, cat, time: now - i * 1000, outlets: 1 }));
test('ten liked stories in turn, then a strange one', () => {
  const p = pickStories({ home: make('movies', 9, 'home'), world: [...make('code', 9, 'world'), ...make('law', 5, 'world'), ...make('wow', 3, 'world')] }, ['movies', 'code'], [], 10, now);
  assert.equal(p.length, 11); assert.equal(p[10].cat, 'wow');
  assert.deepEqual(p.slice(0, 4).map(s => s.cat), ['movies', 'code', 'movies', 'code']); assert.ok(!p.some(s => s.cat === 'law'));
});
test('skips stories already seen, old ones and repeats of one event', () => {
  const s = (title, url, time = now) => ({ title, url, time, cat: 'sports' });
  const p = pickStories({ in: [s('Chennai hosts chess world championship', 'a'), s('Seen before', 'b'), s('Ancient match', 'c', now - 9e8)], world: [s('World chess championship heads for Chennai', 'd')] }, ['sports'], ['b'], 10, now);
  assert.equal(p.length, 1);
});
test('summaries drop feed boilerplate and end on a sentence', () => {
  assert.equal(summarise('<p>A new telescope has found water on a distant planet, scientists say.</p> The post Water found appeared first on Site.', 'Water found'), 'A new telescope has found water on a distant planet, scientists say.');
  assert.equal(summarise('<a href="x">Comments</a>', 'T'), null);
  assert.ok(summarise('word '.repeat(100), 'T').length <= 241);
});
