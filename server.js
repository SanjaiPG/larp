// Static server that also keeps the weather snapshot fresh.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { collect, newestDay, OUT } from './scripts/collect.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 4173;
const VENDOR = {
  '/vendor/three.js': 'node_modules/three/build/three.module.min.js',
  '/vendor/orbit.js': 'node_modules/three/examples/jsm/controls/OrbitControls.js',
  '/vendor/topojson.js': 'node_modules/topojson-client/dist/topojson-client.min.js',
  '/vendor/world.json': 'node_modules/world-atlas/countries-110m.json'
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const pub = path.join(ROOT, 'public');
    const file = VENDOR[url] ? path.join(ROOT, VENDOR[url]) : path.join(pub, url === '/' ? 'index.html' : url);
    if (!VENDOR[url] && !file.startsWith(pub + path.sep)) { res.writeHead(403).end(); return; }
    const body = await fs.readFile(file);
    const gz = /gzip/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, { 'Content-Type': (TYPES[path.extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache', ...(gz && { 'Content-Encoding': 'gzip' }) });
    res.end(gz ? zlib.gzipSync(body) : body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`Internet weather station: http://localhost:${PORT}`));

async function refresh() {
  try {
    let have = ''; try { have = JSON.parse(await fs.readFile(OUT, 'utf8')).days.at(-1); } catch {}
    const day = await newestDay();
    if (day <= have) return;
    console.log(`Snapshot ends ${have || 'nowhere'}; fetching ${day}`);
    await collect();
  } catch (e) { console.error('Refresh skipped:', e.message); }
}
refresh();
setInterval(refresh, 36e5);
