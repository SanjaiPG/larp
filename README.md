# larp: Internet weather

The internet as a living planet. A 3D globe turns real public attention data into weather: earthquakes, storms, waves, heat, clouds, wind and lightning, with a forecast that reports its own accuracy.

## Run

    npm install
    npm start

Open http://localhost:4173. A snapshot is included, so it opens at once. The server checks hourly for a new day (one download of about 15 MB; the first refresh fetches three weeks, about 300 MB, and caches a trimmed copy in `.cache/`).

- `npm run collect` rebuilds the snapshot by hand
- `npm test` checks the classification and forecast rules

## How it fits together

| File | Job |
|---|---|
| `scripts/collect.js` | Reads Wikimedia's daily country pageviews, merges languages by Wikidata id, writes `public/data/weather.json` |
| `public/engine.js` | The rules: what counts as a storm, and the forecast |
| `public/globe.js` | The planet and its effects (three.js) |
| `public/live.js` | Live Wikipedia edits, Mastodon and Hacker News |
| `public/app.js` | Bulletin, reports, timeline |

The in-app Field guide explains every measurement and its limits.
