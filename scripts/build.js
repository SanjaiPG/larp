// Writes the site for Cloudflare to dist/: the same pages and news code, with the browser's own platform file.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VENDOR } from '../lib/vendor.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'dist'), at = (...p) => path.join(ROOT, ...p);
await fs.rm(OUT, { recursive: true, force: true });
await fs.cp(at('public'), OUT, { recursive: true }); await fs.cp(at('lib'), path.join(OUT, 'lib'), { recursive: true }); await fs.mkdir(path.join(OUT, 'vendor'));
for (const [url, file] of Object.entries(VENDOR)) await fs.copyFile(at(file), path.join(OUT, url));
await fs.copyFile(at('cloudflare/platform.js'), path.join(OUT, 'lib/platform.js'));
for (const f of ['web.js', 'engine.js']) await fs.copyFile(at('cloudflare', f), path.join(OUT, f));
const page = path.join(OUT, 'index.html');
await fs.writeFile(page, (await fs.readFile(page, 'utf8')).replace('<title>', '<meta name="larp" content="web">\n<title>'));
await fs.writeFile(path.join(OUT, '_headers'), '/*\n  X-Robots-Tag: noindex\n');
console.log('Site written to dist/');
