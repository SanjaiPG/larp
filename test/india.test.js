import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICTS, STATES, districtsIn, statesIn, subjectTamil } from '../lib/india.js';

test('all 38 districts are present, inside Tamil Nadu', () => {
  assert.equal(DISTRICTS.length, 38); assert.equal(new Set(DISTRICTS.map(d => d.id)).size, 38);
  for (const d of DISTRICTS) assert.ok(d.lat > 8 && d.lat < 13.6 && d.lon > 76.2 && d.lon < 80.4, d.name);
  assert.equal(STATES.find(s => s.id === 'tn').name, 'Tamil Nadu');
});
test('finds districts in English and in inflected Tamil', () => {
  assert.deepEqual(districtsIn('Trichy airport and Ooty roads'), ['nilgiris', 'tiruchirappalli']);
  assert.deepEqual(districtsIn('சேலத்தில் மழை; மதுரையில் விழா'), ['madurai', 'salem']);
  assert.deepEqual(districtsIn('Wholesalem goods'), []);
});
test('finds states through their cities', () => assert.deepEqual(statesIn('Bengaluru firm sues in Mumbai'), ['ka', 'mh']));
test('sorts Tamil headlines, and the assembly is not a law story', () => {
  assert.equal(subjectTamil('சென்னை உயர் நீதிமன்றம் உத்தரவு'), 'law');
  assert.equal(subjectTamil('நடிகர் விஜய் சேதுபதி புதிய திரைப்படம்'), 'movies');
  assert.equal(subjectTamil('சட்டமன்ற தேர்தல்'), null);
});
