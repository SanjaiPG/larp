// On Cloudflare the page asks its own background engine instead of a server.
const engine = new Worker(new URL('./engine.js', import.meta.url), { type: 'module' }), waiting = new Map(); let n = 0;
engine.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
export const get = address => !address.startsWith('/api/') ? fetch(address).then(r => r.json()) : new Promise((done, fail) => { waiting.set(++n, ({ status, body }) => status === 200 ? done(body) : fail(new Error(body?.error ?? 'Unknown address'))); engine.postMessage({ id: n, address }); });
