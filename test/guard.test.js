import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { access, limiter } from '../lib/guard.js';

const basic = s => 'Basic ' + Buffer.from(s).toString('base64');
test('a hosted copy stays shut until someone chooses who may see it', () => {
  assert.equal(access({ hosted: true }), 'locked'); assert.equal(access({ hosted: true, open: true }), 'open'); assert.equal(access({ hosted: false }), 'open');
});
test('checks the password, whatever the user name', () => {
  const site = { hosted: true, password: 'kolam:123' };
  assert.equal(access(site), 'ask'); assert.equal(access(site, basic('me:wrong')), 'ask'); assert.equal(access(site, basic('me:kolam:123')), 'open'); assert.equal(access(site, 'Basic %%'), 'ask');
  assert.equal(access({ ...site, open: true }), 'ask');
});
test('limits calls and starts again after a minute', () => {
  let t = 0; const ok = limiter(2, () => t);
  assert.deepEqual([ok('a'), ok('a'), ok('a'), ok('b')], [true, true, false, true]); t = 6e4; assert.equal(ok('a'), true);
});
test('a hosted server survives bad requests and keeps its door shut', async t => {
  const port = 4391, child = spawn(process.execPath, ['server.js'], { env: { ...process.env, RENDER: 'true', PORT: port, SITE_PASSWORD: 'kolam-test', OFFLINE: '1' } });
  t.after(() => child.kill());
  await new Promise((f, no) => { child.stdout.once('data', f); child.once('exit', no); });
  const ask = (path, headers = {}, method = 'GET') => new Promise((f, no) => http.request({ port, host: '127.0.0.1', path, headers, method }, r => { r.resume(); r.on('end', () => f(r)); }).on('error', no).end());
  const me = { authorization: basic('x:kolam-test') };
  assert.equal((await ask('/healthz')).statusCode, 200);
  const shut = await ask('/'); assert.equal(shut.statusCode, 401); assert.match(shut.headers['www-authenticate'], /Basic/);
  assert.equal((await ask('/api/places')).statusCode, 401);
  assert.equal((await ask('//', me)).statusCode, 400); assert.equal((await ask('/%', me)).statusCode, 404);
  assert.notEqual((await ask('/..%2fpackage.json', me)).statusCode, 200);
  assert.equal((await ask('/', me, 'POST')).statusCode, 405);
  const page = await ask('/', me); assert.equal(page.statusCode, 200); assert.match(page.headers['content-security-policy'], /sha256-/);
  assert.equal((await ask('/', { ...me, 'if-none-match': page.headers.etag })).statusCode, 304);
  const guesses = []; for (let i = 0; i < 12; i++) guesses.push((await ask('/', { authorization: basic('x:no' + i) })).statusCode);
  assert.equal(guesses.at(-1), 429);
});
