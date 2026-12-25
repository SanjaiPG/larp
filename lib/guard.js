// Who may use a hosted copy, and how fast.
import { createHash, timingSafeEqual } from 'node:crypto';

const hash = s => createHash('sha256').update(s).digest();

/** 'open', 'ask' (needs the password) or 'locked' (hosted, but nobody has chosen who may see it). */
export function access({ hosted, password, open }, header) {
  if (!password) return hosted && !open ? 'locked' : 'open';
  const sent = /^Basic (.+)$/i.exec(header ?? '')?.[1]; if (!sent) return 'ask';
  const text = Buffer.from(sent, 'base64').toString(), given = text.slice(text.indexOf(':') + 1); // any user name will do
  return timingSafeEqual(hash(given), hash(password)) ? 'open' : 'ask';
}

/** Allows `max` calls a minute for each key. */
export function limiter(max, now = Date.now) {
  let seen = new Map(), from = now();
  return (key, add = 1) => {
    if (now() - from >= 6e4) { seen = new Map(); from = now(); }
    const n = (seen.get(key) ?? 0) + add; seen.set(key, n); return n <= max;
  };
}
