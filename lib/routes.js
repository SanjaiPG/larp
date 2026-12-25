// Every question the page can ask, answered the same way by the server and in the browser.
import * as collected from './collected.js';
import { area, edition } from './editions.js';
import { films } from './films.js';
import { cached, place, polite, search, start, world } from './news.js';
import { GOOGLE } from './platform.js';
import { past } from './past.js';
import { PLACES } from './places.js';

const look = GOOGLE ? { place, search } : collected;
export const ROUTES = {
  '/api/places': () => PLACES,
  '/api/world': () => world(),
  '/api/place': q => look.place(q.get('code')),
  '/api/edition': q => edition(q.get('id')),
  '/api/area': q => area(q.get('id'), q.get('area')),
  '/api/search': q => look.search(q.get('q') ?? ''),
  '/api/films': () => films(),
  '/api/past': q => past(q.get('day'), { cached, polite })
};
/** { status, body } for an address, or null when it is not one of ours. */
export async function answer(url) {
  const route = Object.hasOwn(ROUTES, url.pathname) && ROUTES[url.pathname]; if (!route) return null;
  try { const body = await route(url.searchParams); return body ? { status: 200, body } : { status: 404, body: { error: 'Unknown place' } }; }
  catch { return { status: 502, body: { error: 'The news source did not answer.' } }; }
}
export { start };
