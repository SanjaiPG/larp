import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { choose } from '../public/choose.js';
process.env.OWN_FEEDS = '1';
const { sources, worldSources } = await import('../lib/pages.js');
const { STATES, DISTRICTS } = await import('../lib/india.js');

test('the public site never asks Google News', () => {
  const g = 'https://news.google.com/rss/search?q=x', keep = 'https://example.com/feed';
  assert.ok(!JSON.stringify([sources('in', [['', g], ['A', keep]]), worldSources([['law', '', g]])]).includes('news.google.com')); assert.ok(sources('tn', [['A', keep]]).some(f => f[1] === keep));
});
test('every home area exists', () => { for (const [id, areas] of [['in', STATES], ['tn', DISTRICTS], ['ta', DISTRICTS]]) for (const f of sources(id, [])) if (f[3]) assert.ok(areas.some(a => a.id === f[3]), f[3]); });
test('choose drops repeats and caps each subject', () => {
  const s = (url, cat) => ({ url, cat }); assert.deepEqual(choose([s(1, 'a'), s(1, 'a'), s(2, 'a'), s(3, 'a'), s(4, 'b'), s(5, 'no')], x => x.cat !== 'no', 2).map(x => x.url), [1, 2, 4]);
});
test('page addresses work below a folder such as /larp/', () => { for (const f of fs.readdirSync('public')) assert.ok(!/(?:from|src=|href=|"three":) ?['"]\/(?!\/)/.test(fs.readFileSync('public/' + f, 'utf8')), f); });
