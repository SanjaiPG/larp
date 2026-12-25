// Static server plus a small news API.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { place, search, start, world } from './lib/news.js';
import { area, edition } from './lib/editions.js';
import { past } from './lib/past.js';
import { films } from './lib/films.js';
import { PLACES } from './lib/places.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 4173;
const HOST = process.env.RENDER ? '0.0.0.0' : '127.0.0.1'; // on Render the site must accept outside visitors
const VENDOR = {
  '/vendor/three.js': 'node_modules/three/build/three.module.min.js',
  '/vendor/orbit.js': 'node_modules/three/examples/jsm/controls/OrbitControls.js',
  '/vendor/topojson.js': 'node_modules/topojson-client/dist/topojson-client.min.js',
  '/vendor/india.js': 'node_modules/@svg-maps/india/index.js',
  '/vendor/world.json': 'node_modules/world-atlas/countries-110m.json'
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const API = {
  '/api/places': async () => PLACES,
  '/api/world': world,
  '/api/place': q => place(q.get('code')),
  '/api/edition': q => edition(q.get('id')),
  '/api/area': q => area(q.get('id'), q.get('area')),
  '/api/search': q => search(q.get('q') ?? ''),
  '/api/films': films,
  '/api/past': q => past(q.get('day'))
};
const send = (req, res, type, body, status = 200) => {
  const gz = /gzip/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex', ...(gz && { 'Content-Encoding': 'gzip' }) });
  res.end(gz ? zlib.gzipSync(body) : body);
};

http.createServer(async (req, res) => {
  let at; try { at = new URL(req.url, 'http://x'); } catch { res.writeHead(400).end('Bad address'); return; } // a malformed address must not stop the server
  if (at.pathname === '/healthz') { res.end('ok'); return; } // Render checks this
  if (API[at.pathname]) {
    try { const out = await API[at.pathname](at.searchParams); return send(req, res, TYPES['.json'], JSON.stringify(out ?? { error: 'Unknown place' }), out ? 200 : 404); }
    catch (e) { return send(req, res, TYPES['.json'], JSON.stringify({ error: 'The news source did not answer.' }), 502); }
  }
  try {
    const url = decodeURIComponent(at.pathname);
    const pub = path.join(ROOT, 'public');
    const file = VENDOR[url] ? path.join(ROOT, VENDOR[url]) : path.join(pub, url === '/' ? 'index.html' : url);
    if (!VENDOR[url] && !file.startsWith(pub + path.sep)) { res.writeHead(403).end(); return; }
    const body = await fs.readFile(file);
    send(req, res, TYPES[path.extname(file)] ?? 'application/octet-stream', body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, HOST, () => console.log(`larp: http://localhost:${PORT}`));

start().then(async () => { const d = new Date(); past(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`).catch(() => {}); for (const id of ['tn', 'in', 'ta']) await edition(id).catch(() => {}); world().catch(() => {}); films().catch(() => {}); });
