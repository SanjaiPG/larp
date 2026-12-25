<p align="center"><img src="docs/logo.svg" width="96" alt="larp logo: a white kolam flower with a gold centre"></p>

<h1 align="center">larp</h1>

<p align="center">The news on a map: Tamil Nadu, India and the world, today and on any day in history.</p>

![Tamil Nadu drawn as a kolam, with a flower for each district in the news, next to the film release calendar](docs/tamil-nadu.jpg)

larp shows what is happening and where. Pick a place on the map to read its news, choose the subjects you care about, or travel back to see what happened on your birthday. It runs on your own computer, with no account and no API keys.

## What it does

### Tamil Nadu, district by district
The state is drawn as a kolam. Each flower is a district, and a bigger flower means more news. Read it in English or Tamil.

### India and the world
Tap a state on the India map, or spin the globe and click a country.

| India | World |
|---|---|
| ![Map of India with headlines pinned to states](docs/india.jpg) | ![Globe with headlines pinned to countries](docs/world.jpg) |

### Time machine
Click the date to pick any day, then drag the slider through the years. The globe flies to where each event happened. Press **Play** to travel by itself, or show only India or only films.

![The globe on 2 April 2011, pinned on Mumbai, when India won the Cricket World Cup](docs/time-machine.jpg)

### Morning catch-up
Ten short stories from the subjects you like, always ending with something strange.

![Choosing subjects for the morning catch-up](docs/catch-up.jpg)

### And more
- **Film releases:** a calendar for Kollywood, Bollywood, Tollywood, Mollywood, Sandalwood, Hollywood, Korean, Japanese and other films
- **Subjects:** news, AI, coding, tech, gaming, movies, music, sports, cars and bikes, crazy stuff, space, startups, jobs and law
- **Search:** any place or topic
- **Phones:** the layout adapts to small screens

## Run it

You need [Node.js](https://nodejs.org). larp is developed on version 24.

```sh
git clone https://github.com/SanjaiPG/larp.git
cd larp
npm install
npm start
```

Open <http://localhost:4173>. The first start takes a little longer while larp collects the news.

To use another port, set `PORT` before starting:

```sh
PORT=8080 npm start                  # macOS, Linux
$env:PORT = 8080; npm start          # Windows PowerShell
```

Run the tests with `npm test`.

## How it works

There is no build step. A small Node server reads the sources, sorts the stories and serves plain JavaScript modules to the browser. [three.js](https://threejs.org) draws the globe, and the flat maps are SVG.

1. **Fetch.** Feeds are read one at a time per site, with a pause between requests, and kept in `.cache/news.json`.
2. **Merge.** Reports of the same event become one story.
3. **Sort.** Headlines are matched to a subject and a place by the words in them.
4. **Show.** The map and the news panel display the same stories.

| Path | What it does |
|---|---|
| `server.js` | Web server and API routes |
| `lib/feeds.js` | Reads feeds, merges reports, sorts them by subject and place |
| `lib/news.js` | Fetches politely and caches |
| `lib/sources.js`, `lib/collected.js` | Extra sources, and search without Google News, for Cloudflare |
| `lib/editions.js` | Sources for Tamil Nadu and India |
| `lib/india.js`, `lib/places.js` | States, districts and countries |
| `lib/films.js`, `lib/past.js` | Film calendar and time machine data |
| `lib/routes.js` | Answers every API route |
| `cloudflare/`, `scripts/build.js` | The Cloudflare helper, and the builder for that version |
| `public/` | Everything in the browser |
| `test/` | Tests |

### API

All routes answer `GET` requests with JSON.

| Route | Returns |
|---|---|
| `/api/world` | World stories |
| `/api/edition?id=tn` | An edition: `tn` (Tamil Nadu), `ta` (Tamil Nadu in Tamil) or `in` (India) |
| `/api/area?id=tn&area=…` | One district or state |
| `/api/place?code=…` | One country |
| `/api/places` | The list of countries |
| `/api/search?q=…` | Search results |
| `/api/films` | Film releases |
| `/api/past?day=04-02` | A day in history, as month-day |

## Privacy

larp has no accounts, analytics or cookies. Your subjects and settings stay in your browser. On your computer, searches go to Google News. On Cloudflare, they stay in your browser. Fonts load from Google Fonts, and pictures load from the publishers and Wikimedia.

## Known limits

- Subjects and places are chosen by keywords, so a story sometimes lands in the wrong one.
- The time machine takes about five seconds the first time you open a new day. Some pins mark only the country.
- Film dates change often, and some languages have no list for next year yet.

## Put it on Cloudflare

larp also runs on [Cloudflare Workers](https://workers.cloudflare.com), so it opens on any device while your computer is off. The free plan is enough for one person, and the repository can stay private.

```sh
npx wrangler login    # opens Cloudflare in your browser to sign in
npm run deploy        # publishes larp and prints its address
```

Open the address on your phone and add it to your home screen from the browser menu. Run `npm run deploy` again after changing the code. To try it on your computer first, run `npx wrangler dev`.

It uses the same news code as your computer. The difference is where that code runs: in the browser, with a small helper on Cloudflare that fetches the feeds. Each device therefore collects and remembers its own news. The first visit takes longest, and the film calendar fills in over a few minutes.

Google News refuses many requests from Cloudflare's network, so this version uses publishers' own feeds instead, with extra ones added. Search, districts and countries look through the stories those feeds have now, so there are fewer results than on your computer.

There is no login, so anyone who has the address can open it. Search engines are asked not to list it. larp is a **personal, non-commercial** project: check each publisher's terms before using it for anything more. Google News RSS, used on your computer, is for personal use only.

## Credits

- **History:** [Wikipedia](https://en.wikipedia.org/wiki/Special:OnThisDay) (CC BY-SA 4.0), with pictures from Wikimedia Commons
- **Films:** Wikipedia's yearly film lists (CC BY-SA 4.0) and [Wikidata](https://www.wikidata.org) (CC0)
- **India map:** [@svg-maps/india](https://www.npmjs.com/package/@svg-maps/india) by Victor Cazanave (CC BY 4.0)
- **World map:** [world-atlas](https://github.com/topojson/world-atlas), from Natural Earth
- **News:** headlines and pictures belong to their publishers, and every story links to the original
