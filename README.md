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
| `lib/editions.js` | Sources for Tamil Nadu and India |
| `lib/india.js`, `lib/places.js` | States, districts and countries |
| `lib/films.js`, `lib/past.js` | Film calendar and time machine data |
| `lib/pages.js`, `scripts/build.js` | Sources and builder for the GitHub Pages site |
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

larp has no accounts, analytics or cookies. Your subjects and settings stay in your browser. On your computer, searches go to Google News. On GitHub Pages, they stay in your browser, and the time machine asks Wikipedia and Wikidata directly. Your browser also contacts others: fonts load from Google Fonts, and pictures load from the publishers and Wikimedia.

## Known limits

- Subjects and places are chosen by keywords, so a story sometimes lands in the wrong one.
- The time machine takes about five seconds the first time you open a new day. Some pins mark only the country.
- Film dates change often, and some languages have no list for next year yet.

## Put it on GitHub Pages

GitHub can collect the news every hour and publish larp as a ready-made site that opens on any device. `.github/workflows/pages.yml` does the work.

1. On a free GitHub account, make the repository public: **Settings > General > Change repository visibility**.
2. Choose **Settings > Pages > Source > GitHub Actions**.
3. Push to `main`, or open **Actions > Update larp > Run workflow**.
4. Open `https://<your user name>.github.io/larp/`, and add it to your phone's home screen from the browser menu.

It updates every hour from about 5 AM to midnight in India. GitHub sometimes starts late, and it pauses the schedule after 60 days without activity in the repository. **Run workflow** updates it at any time.

The published site differs from the one on your computer:

| | On your computer | On GitHub Pages |
|---|---|---|
| News | Fetched as you read | Collected every hour |
| Sources | Publishers and Google News | Publishers' own feeds only |
| Search, districts and countries | Look up fresh stories | Look through the collected stories |
| Time machine | Live | Live |

To try that version yourself, `npm run build` writes it to `dist/`, which any web server can show.

The site has no login, so anyone who has the address can open it. Search engines are asked not to list it. larp is a **personal, non-commercial** project: check each publisher's terms before using it for anything more. Google News RSS is for personal use only, so the published site never uses it.

`render.yaml` is there too, if you would rather run the full server on [Render](https://render.com).

## Credits

- **History:** [Wikipedia](https://en.wikipedia.org/wiki/Special:OnThisDay) (CC BY-SA 4.0), with pictures from Wikimedia Commons
- **Films:** Wikipedia's yearly film lists (CC BY-SA 4.0) and [Wikidata](https://www.wikidata.org) (CC0)
- **India map:** [@svg-maps/india](https://www.npmjs.com/package/@svg-maps/india) by Victor Cazanave (CC BY 4.0)
- **World map:** [world-atlas](https://github.com/topojson/world-atlas), from Natural Earth
- **News:** headlines and pictures belong to their publishers, and every story links to the original
