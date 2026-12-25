// The helper on Cloudflare. It fetches news feeds for larp, from larp's own sources only; the pages are plain files.
export const HOSTS = new Set(`en.wikipedia.org query.wikidata.org feeds.bbci.co.uk www.theguardian.com techcrunch.com www.artificialintelligence-news.com news.ycombinator.com dev.to lobste.rs github.blog stackoverflow.blog
www.theverge.com feeds.arstechnica.com feeds.feedburner.com www.polygon.com www.motor1.com electrek.co www.autosport.com variety.com deadline.com www.hollywoodreporter.com www.nme.com pitchfork.com www.billboard.com www.espn.com
www.odditycentral.com rss.upi.com hackaday.com newatlas.com www.atlasobscura.com boingboing.net www.space.com www.sciencealert.com www.newscientist.com www.scotusblog.com www.thehindu.com indianexpress.com yourstory.com inc42.com entrackr.com
timesofindia.indiatimes.com www.gaadiwaadi.com www.barandbench.com www.dtnext.in tamil.news18.com tamil.abplive.com www.dailythanthi.com www.dinamani.com www.maalaimalar.com www.hindutamil.in www.vikatan.com
www.aljazeera.com rss.dw.com www.france24.com en.mercopress.com globalvoices.org www.nasa.gov`.split(/\s+/));
const say = (status, text) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export default {
  async fetch(request, env) {
    const at = new URL(request.url); if (at.pathname !== '/feed') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' || request.headers.get('Sec-Fetch-Site') !== 'same-origin') return say(403, 'Only larp may ask');
    let url; try { url = new URL(at.searchParams.get('u')); } catch { return say(400, 'Bad address'); }
    if (url.protocol !== 'https:' || url.port || !HOSTS.has(url.hostname)) return say(403, 'Not one of larp’s sources');
    let r; try { r = await fetch(url, { headers: { 'User-Agent': 'news-globe/0.2' }, signal: AbortSignal.timeout(11000), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '300-599': 0 } } }); } catch { return say(504, 'No answer'); }
    // Always plain text, so nothing fetched can run as part of larp
    const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }, later = r.headers.get('Retry-After'); if (later) headers['Retry-After'] = later;
    return new Response(r.body, { status: r.status, headers });
  }
};
