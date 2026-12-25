import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { HOSTS } from '../cloudflare/worker.js';
import * as here from '../lib/platform.js';
import { choose } from '../lib/collected.js';
import { answer } from '../lib/routes.js';

test('the helper may reach every news source larp uses', () => {
  const code = ['editions', 'news', 'films', 'past', 'sources'].map(f => fs.readFileSync(`lib/${f}.js`, 'utf8')).join('\n');
  const used = [...code.matchAll(/['`]https:\/\/([a-z0-9.-]+)\/[^'`]*(?:rss|feed|xml|api|sparql|rdf)/gi)].map(m => m[1]);
  assert.ok(used.length > 30); for (const h of used) if (h !== 'news.google.com') assert.ok(HOSTS.has(h), h);
});
test('the helper refuses other sites and other pages', async () => {
  const ask = (u, site = 'same-origin') => worker.fetch(new Request('https://larp.test/feed?u=' + encodeURIComponent(u), { headers: { 'Sec-Fetch-Site': site } }), {}).then(r => r.status);
  assert.equal(await ask('https://example.com/feed'), 403); assert.equal(await ask('http://www.thehindu.com/rss'), 403); assert.equal(await ask('https://www.thehindu.com:8080/rss'), 403);
  assert.equal(await ask('https://news.google.com/rss'), 403); // Google refuses automated requests from there
  assert.equal(await ask('https://www.thehindu.com/rss', 'cross-site'), 403); assert.equal(await ask('nonsense'), 400);
});
test('browser and computer offer the news code the same things', () => {
  const web = [...fs.readFileSync('cloudflare/platform.js', 'utf8').matchAll(/export const (\w+)/g)].map(m => m[1]); assert.deepEqual(web.sort(), Object.keys(here).sort());
});
test('news code uses nothing that only exists on a computer', () => { for (const f of fs.readdirSync('lib')) if (f !== 'platform.js') assert.doesNotMatch(fs.readFileSync('lib/' + f, 'utf8'), /node:|process\.|Buffer/, f); });
test('questions are answered or refused', async () => {
  const at = p => answer(new URL(p, 'http://x')); assert.equal((await at('/api/places')).status, 200); assert.equal((await at('/api/past?day=02-30')).status, 404); assert.equal(await at('/app.js'), null); assert.equal(await at('/constructor'), null);
});
test('choose drops repeats and caps each subject', () => {
  const s = (url, cat) => ({ url, cat }); assert.deepEqual(choose([s(1, 'a'), s(1, 'a'), s(2, 'a'), s(3, 'a'), s(4, 'b'), s(5, 'no')], x => x.cat !== 'no', 2).map(x => x.url), [1, 2, 4]);
});
