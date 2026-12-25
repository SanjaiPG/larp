// Static server plus a small news API.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { answer, start } from './lib/routes.js';
import { VENDOR } from './lib/vendor.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 4173;
const HOST = process.env.RENDER ? '0.0.0.0' : '127.0.0.1'; // on Render the site must accept outside visitors
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const send = (req, res, type, body, status = 200) => {
  const gz = /gzip/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex', ...(gz && { 'Content-Encoding': 'gzip' }) });
  res.end(gz ? zlib.gzipSync(body) : body);
};

http.createServer(async (req, res) => {
  let at; try { at = new URL(req.url, 'http://x'); } catch { res.writeHead(400).end('Bad address'); return; } // a malformed address must not stop the server
  if (at.pathname === '/healthz') { res.end('ok'); return; } // Render checks this
  const a = await answer(at); if (a) return send(req, res, TYPES['.json'], JSON.stringify(a.body), a.status);
  try {
    const url = decodeURIComponent(at.pathname);
    const pub = path.join(ROOT, 'public');
    const file = VENDOR[url] ? path.join(ROOT, VENDOR[url]) : path.join(pub, url === '/' ? 'index.html' : url);
    if (!VENDOR[url] && !file.startsWith(pub + path.sep)) { res.writeHead(403).end(); return; }
    const body = await fs.readFile(file);
    send(req, res, TYPES[path.extname(file)] ?? 'application/octet-stream', body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, HOST, () => console.log(`larp: http://localhost:${PORT}`));

// Have today's news ready before anyone asks
const today = new Date().toLocaleDateString('en-CA').slice(5), ready = address => answer(new URL(address, 'http://x'));
start().then(async () => { ready('/api/past?day=' + today); for (const id of ['tn', 'in', 'ta']) await ready('/api/edition?id=' + id); ready('/api/world'); ready('/api/films'); });
