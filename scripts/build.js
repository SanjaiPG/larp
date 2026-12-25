// Collects the news once and writes a ready-made site to dist/, for GitHub Pages.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.OWN_FEEDS = '1'; process.env.NEWS_CACHE ??= '.cache/pages.json'; // set before the news code loads
const { open, close, world } = await import('../lib/news.js');
const { edition } = await import('../lib/editions.js');
const { films } = await import('../lib/films.js');
const { VENDOR } = await import('../lib/vendor.js');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'dist');

await open();
/** Ask again until the slow sources have answered, or time is up. */
async function settled(ask, minutes) {
  const until = Date.now() + minutes * 6e4;
  for (;;) { const d = await ask(); if (!d.late || Date.now() > until) return { ...d, late: 0 }; }
}
const lists = settled(films, +process.env.FILM_MINUTES || 10), data = {};
await Promise.all([...['tn', 'in', 'ta'].map(async id => { data[id] = await settled(() => edition(id), 2); data[id + '-all'] = (await edition(id, Infinity)).stories; }),
  (async () => { data.world = await settled(world, 2); data['world-all'] = (await world(Infinity)).stories; })()]);
data.films = await lists;
await close();

// A bad hour must not replace a good site
for (const id of ['tn', 'in', 'ta', 'world']) { console.log(id, data[id].stories.length, 'stories,', data[id + '-all'].length, 'in all'); if (data[id].stories.length < 20) throw new Error(`Too little news for ${id}, so the site was not changed`); }
console.log('films', data.films.films.length, 'dated,', data.films.missing, 'lists missing');

await fs.rm(OUT, { recursive: true, force: true });
await fs.cp(path.join(ROOT, 'public'), OUT, { recursive: true });
for (const d of ['data', 'vendor', 'lib']) await fs.mkdir(path.join(OUT, d), { recursive: true });
for (const [url, file] of Object.entries(VENDOR)) await fs.copyFile(path.join(ROOT, file), path.join(OUT, url));
for (const f of ['past', 'feeds', 'india', 'places']) await fs.copyFile(path.join(ROOT, `lib/${f}.js`), path.join(OUT, `lib/${f}.js`));
for (const [name, d] of Object.entries(data)) await fs.writeFile(path.join(OUT, `data/${name}.json`), JSON.stringify(d));
const page = path.join(OUT, 'index.html'), html = await fs.readFile(page, 'utf8');
await fs.writeFile(page, html.replace('<title>', '<meta name="larp" content="static">\n<meta name="robots" content="noindex">\n<title>'));
console.log('Site written to dist/');
process.exit(0);
