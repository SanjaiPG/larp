import test from 'node:test';
import assert from 'node:assert/strict';
import { isListing, merge, parseFeed, placesIn, rank, subject } from '../lib/feeds.js';

const item = (t, extra = '') => `<item><title>${t}</title><link>https://a.com/x</link><pubDate>Thu, 24 Dec 2026 07:28:14 GMT</pubDate>${extra}</item>`;
test('reads RSS, strips the outlet from the headline and decodes entities', () => {
  const [s] = parseFeed(item('Ben &amp; Co win - The Times', '<source url="https://t.com">The Times</source>'));
  assert.equal(s.title, 'Ben & Co win'); assert.equal(s.source, 'The Times');
});
test('reads Atom and picks the widest picture', () => {
  const [s] = parseFeed('<entry><title><![CDATA[Hi <b>there</b>]]></title><link rel="alternate" href="https://a.com/1"/><published>2026-12-24T00:00:00Z</published><media:content url="https://i.com/s.jpg" width="100"/><media:content url="https://i.com/l.jpg" width="700"/></entry>', { source: 'V' });
  assert.equal(s.title, 'Hi there'); assert.equal(s.url, 'https://a.com/1'); assert.equal(s.image, 'https://i.com/l.jpg');
});
test('drops links that are not web pages', () => assert.equal(parseFeed(item('Bad').replace('https://a.com/x', 'javascript:alert(1)')).length, 0));
test('finds places by name and demonym, without mistaking dinner for a country', () => {
  assert.deepEqual(placesIn('Japanese court rules on French film'), ['FR', 'JP']);
  assert.deepEqual(placesIn('Best Turkey recipes'), []);
  assert.deepEqual(placesIn('Let us go'), []);
});
test('sorts headlines into subjects', () => {
  assert.equal(subject('Judge dismisses lawsuit against city'), 'law');
  assert.equal(subject('New album from the singer tops charts'), 'music');
  assert.equal(subject('Weather warning issued'), null);
  assert.notEqual(subject('Dutch govt opposes US MATCH Act'), 'sports');
});
test('merges reports of the same event and counts outlets', () => {
  const now = Date.now(), m = merge([{ title: 'Apple unveils folding phone in California', source: 'A', time: now }, { title: 'Apple unveils its folding phone', source: 'B', time: now - 5 }, { title: 'Tennis star retires today', source: 'C', time: now }]);
  assert.equal(m.length, 2); assert.equal(rank(m, now)[0].outlets, 2);
});
test('keeps different stories about the same court apart', () => {
  const now = Date.now(), at = title => ({ title, source: title, time: now });
  assert.equal(merge([at('The intensely competitive Supreme Court bar'), at('Supreme Court rejects lawyer bar appeal in Ohio')]).length, 2);
});
test('leaves out betting pages and listings but keeps match news', () => {
  assert.ok(isListing('Argentina vs Peru on 20 Nov, 00:00 in International WC Qual | Live Betting'));
  assert.ok(!isListing('Mexican Football Federation suspends ten players over match-fixing'));
});
test('newer subjects: AI, code, cars, space and jobs', () => {
  assert.equal(subject('OpenAI ships a new LLM'), 'ai');
  assert.equal(subject('Rust compiler gets faster'), 'code');
  assert.equal(subject('Mahindra reveals electric SUV'), 'auto');
  assert.equal(subject('ISRO launches satellite'), 'space');
  assert.equal(subject('Anna University campus placements rise'), 'careers');
  assert.notEqual(subject('Minister said rain will ease'), 'ai');
});
