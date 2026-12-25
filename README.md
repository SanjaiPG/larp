# larp

Your news: AI, coding, tech, gaming, cars, movies, music, sports, crazy stuff and more, from Tamil Nadu, India and the world, with a kolam map of Tamil Nadu districts, an India state map and a globe.

    npm install
    npm start

Open http://localhost:4173. `npm test` checks feed reading and sorting.

| File | Job |
|---|---|
| `lib/feeds.js` | Reads feeds, merges reports of one event, sorts headlines into subjects and places |
| `lib/news.js` | Fetches politely and caches in `.cache/news.json` |
| `lib/past.js`, `public/past.js` | Time machine: any day through the years, from Wikipedia and Wikidata |
| `lib/films.js`, `public/films.js` | Film release calendar, from Wikipedia's yearly lists (CC BY-SA 4.0) |
| `public/catchup.js`, `public/pick.js` | The daily catch-up: ten stories from your subjects, then a strange one |
| `public/` | The globe and headline panel |

World news comes from publisher RSS feeds (BBC, the Guardian, Variety, ESPN and others). Country news and search use Google News RSS, which is licensed for **personal, non-commercial use only**. Swap in a licensed news API before putting this online.

## India and Tamil Nadu

`lib/editions.js` lists the sources and `lib/india.js` the states, districts and their names in English and Tamil. The Tamil Nadu map is a kolam: each flower is a district headquarters, and its size is the number of recent stories. State outlines are from [@svg-maps/india](https://www.npmjs.com/package/@svg-maps/india) by Victor Cazanave, CC BY 4.0.
