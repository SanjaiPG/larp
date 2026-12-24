# larp: World news globe

Spin the globe and see what is happening: tech, movies, music, law and sports, for the whole world or any of 77 countries.

    npm install
    npm start

Open http://localhost:4173. `npm test` checks feed reading and sorting.

| File | Job |
|---|---|
| `lib/feeds.js` | Reads feeds, merges reports of one event, sorts headlines into subjects and places |
| `lib/news.js` | Fetches politely and caches in `.cache/news.json` |
| `public/` | The globe and headline panel |

World news comes from publisher RSS feeds (BBC, the Guardian, Variety, ESPN and others). Country news and search use Google News RSS, which is licensed for **personal, non-commercial use only**. Swap in a licensed news API before putting this online.
