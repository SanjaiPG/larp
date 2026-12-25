// The public GitHub Pages site uses publishers' own feeds only. These stand in for the Google News searches.
export const OWN_FEEDS = process.env.OWN_FEEDS === '1';
const hindu = p => `https://www.thehindu.com/${p}/feeder/default.rss`, express = p => `https://indianexpress.com/section/${p}/feed/`;
const guardian = p => `https://www.theguardian.com/${p}/rss`, bbc = p => `https://feeds.bbci.co.uk/news/world/${p}/rss.xml`, times = n => `https://timesofindia.indiatimes.com/rssfeeds/${n}.cms`;

// [source, address, subject, home area, strict], as in editions.js
const EXTRA = {
  in: [
    ...[['kerala', 'kl'], ['karnataka', 'ka'], ['andhra-pradesh', 'ap'], ['telangana', 'tg'], ['other-states']].map(([p, home]) => ['The Hindu', hindu('news/national/' + p), null, home]),
    ...[['Delhi', 'dl'], ['mumbai', 'mh'], ['kolkata', 'wb']].map(([p, home]) => ['The Hindu', hindu('news/cities/' + p), null, home]), ['The Hindu', hindu('news/national/tamil-nadu'), null, 'tn'],
    ...[['delhi', 'dl'], ['mumbai', 'mh'], ['pune', 'mh'], ['kolkata', 'wb'], ['ahmedabad', 'gj'], ['lucknow', 'up'], ['chandigarh'], ['bangalore', 'ka'], ['hyderabad', 'tg']].map(([p, home]) => ['The Indian Express', express('cities/' + p), null, home]),
    ['The Indian Express', express('north-east-india')], ['The Times of India', times(2647163)],
    ['The Indian Express', express('entertainment/bollywood'), 'movies'], ['The Hindu', hindu('entertainment/music'), 'music'], ['The Indian Express', express('entertainment/music'), 'music'],
    ['The Indian Express', express('sports'), 'sports'], ['The Hindu', hindu('sport'), 'sports'], ['The Indian Express', express('trending'), 'wow', null, 1],
    ['The Hindu', hindu('sci-tech/science'), 'space', null, 1], ['The Hindu', hindu('education'), 'careers'], ['The Hindu', hindu('business/Industry')],
    ['Gaadiwaadi', 'https://www.gaadiwaadi.com/feed/', 'auto'], ['Bar and Bench', 'https://www.barandbench.com/feed', 'law']
  ],
  tn: [
    ['DT Next', 'https://www.dtnext.in/stories.rss'], ['The Times of India', times(2950623)], ['The Times of India', times(7503091), null, 'coimbatore'],
    ['The Indian Express', express('entertainment/tamil'), 'movies'], ['The Hindu', hindu('entertainment/music'), 'music'], ['The Hindu', hindu('news/cities/Puducherry')]
  ],
  ta: [
    ['News18 தமிழ்', 'https://tamil.news18.com/commonfeeds/v1/tam/rss/tamil-nadu.xml'], ['ABP நாடு', 'https://tamil.abplive.com/home/feed'], ['ABP நாடு', 'https://tamil.abplive.com/news/tamil-nadu/feed'],
    ['தினத்தந்தி', 'https://www.dailythanthi.com/stories.rss'], ['தினமணி', 'https://www.dinamani.com/stories.rss'], ['மாலைமலர்', 'https://www.maalaimalar.com/stories.rss'], ['இந்து தமிழ் திசை', 'https://www.hindutamil.in/feed'], ['விகடன்', 'https://www.vikatan.com/stories.rss']
  ]
};
const WORLD = [
  ...['africa', 'asia', 'europe', 'latin_america', 'middle_east', 'us_and_canada'].map(p => ['news', 'BBC', bbc(p)]),
  ...['world/africa', 'world/americas', 'world/asia-pacific', 'world/europe-news', 'world/middleeast', 'world/south-and-central-asia', 'australia-news', 'us-news'].map(p => ['news', 'The Guardian', guardian(p)]),
  ['news', 'Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'], ['news', 'DW', 'https://rss.dw.com/rdf/rss-en-all'], ['news', 'France 24', 'https://www.france24.com/en/rss'], ['news', 'MercoPress', 'https://en.mercopress.com/rss/'], ['news', 'Global Voices', 'https://globalvoices.org/feed/'],
  ['gaming', 'The Guardian', guardian('games')], ['space', 'NASA', 'https://www.nasa.gov/feed/', 1]
];
const own = f => !f.some(x => typeof x === 'string' && x.includes('news.google.com'));
export const sources = (id, feeds) => OWN_FEEDS ? [...feeds.filter(own), ...EXTRA[id]] : feeds;
export const worldSources = feeds => OWN_FEEDS ? [...feeds.filter(own), ...WORLD] : feeds;
