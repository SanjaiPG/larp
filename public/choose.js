/** Matching stories, each once, with at most `each` for a subject. */
export function choose(stories, fits, each = 25) {
  const seen = new Set(), n = {};
  return stories.filter(s => fits(s) && !seen.has(s.url) && seen.add(s.url) && (n[s.cat] = (n[s.cat] ?? 0) + 1) <= each);
}
