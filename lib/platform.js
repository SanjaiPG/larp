// What the news code needs from its surroundings, on a computer. The browser has its own: cloudflare/platform.js
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../.cache/news.json');
export const read = async () => JSON.parse(await fs.readFile(CACHE, 'utf8'));
export const write = async store => { await fs.mkdir(path.dirname(CACHE), { recursive: true }); await fs.writeFile(CACHE, JSON.stringify(store)); };
export const ask = (url, signal) => fetch(url, { headers: { 'User-Agent': 'news-globe/0.2' }, signal });
export const GOOGLE = true; // Google News answers
export const PACE = 8000; // between countries
