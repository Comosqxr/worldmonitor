import { BROWSER_NEWS_CATALOG } from './news-catalog.browser.generated';

/** Regional publisher feeds verified to return RSS/Atom without redirects.
 * Existing catalog sources plus verified BBC language editions for Android;
 * no proxy credentials or new server endpoints.
 * Language tags are inherited from the catalog (not language detection).
 */
const ANDROID_REGIONAL_NEWS_FEEDS = [
  {"category": "us", "name": "Le Devoir", "url": "https://www.ledevoir.com/rss/manchettes.xml", "lang": "fr"},
  {"category": "asia", "name": "BBC Punjabi", "url": "https://feeds.bbci.co.uk/punjabi/rss.xml", "lang": "pa"},
  {"category": "africa", "name": "BBC Swahili", "url": "https://feeds.bbci.co.uk/swahili/rss.xml", "lang": "sw"},
  {"category": "asia", "name": "BBC Urdu", "url": "https://feeds.bbci.co.uk/urdu/rss.xml", "lang": "ur"},
  {"category": "africa", "name": "BBC Hausa", "url": "https://feeds.bbci.co.uk/hausa/rss.xml", "lang": "ha"},
  {"category": "asia", "name": "BBC Tamil", "url": "https://feeds.bbci.co.uk/tamil/rss.xml", "lang": "ta"},
  {"category": "africa", "name": "BBC Amharic", "url": "https://feeds.bbci.co.uk/amharic/rss.xml", "lang": "am"},
  {"category": "asia", "name": "BBC Telugu", "url": "https://feeds.bbci.co.uk/telugu/rss.xml", "lang": "te"},
  {"category": "asia", "name": "BBC Gujarati", "url": "https://feeds.bbci.co.uk/gujarati/rss.xml", "lang": "gu"},
  {"category": "asia", "name": "BBC Marathi", "url": "https://feeds.bbci.co.uk/marathi/rss.xml", "lang": "mr"},
  {"category": "asia", "name": "BBC Pashto", "url": "https://feeds.bbci.co.uk/pashto/rss.xml", "lang": "ps"},
  {"category": "europe", "name": "Welt", "url": "https://www.welt.de/feeds/latest.rss", "lang": "de"},
  {"category": "middleeast", "name": "BBC Persian", "url": "https://feeds.bbci.co.uk/persian/rss.xml", "lang": "fa"},
  {"category": "africa", "name": "Jeune Afrique", "url": "https://www.jeuneafrique.com/feed/", "lang": "fr"},
  {"category": "latam", "name": "Infobae Americas", "url": "https://www.infobae.com/arc/outboundfeeds/rss/", "lang": "es"},
  {"category": "asia", "name": "Asahi Shimbun", "url": "https://www.asahi.com/rss/asahi/newsheadlines.rdf", "lang": "ja"},
  {"category": "europe", "name": "NewsMaker", "url": "https://newsmaker.md/feed", "lang": "ru"},
  {"category": "middleeast", "name": "Asharq News", "url": "https://asharq.com/snapchat/rss.xml", "lang": "ar"},
  {"category": "africa", "name": "A Nação", "url": "https://www.anacao.cv/feed/", "lang": "pt"},
  {"category": "latam", "name": "O Globo", "url": "https://oglobo.globo.com/rss/oglobo", "lang": "pt"},
  {"category": "asia", "name": "Thanh Niên", "url": "https://thanhnien.vn/rss/home.rss", "lang": "vi"},
  {"category": "europe", "name": "ANSA", "url": "https://www.ansa.it/sito/ansait_rss.xml", "lang": "it"},
  {"category": "middleeast", "name": "Cumhuriyet", "url": "https://www.cumhuriyet.com.tr/rss", "lang": "tr"},
  {"category": "africa", "name": "AHORAEG Guinea Ecuatorial", "url": "https://ahoraeg.com/feed/", "lang": "es"},
  {"category": "latam", "name": "De Ware Tijd", "url": "https://dwtonline.com/feed/", "lang": "nl"},
  {"category": "asia", "name": "Chosun Ilbo", "url": "https://www.chosun.com/arc/outboundfeeds/rss/?outputType=xml", "lang": "ko"},
  {"category": "europe", "name": "NOS Nieuws", "url": "https://feeds.nos.nl/nosnieuwsalgemeen", "lang": "nl"},
  {"category": "middleeast", "name": "Inkyfada", "url": "https://inkyfada.com/fr/feed/", "lang": "fr"},
  {"category": "africa", "name": "Alakhbar", "url": "https://www.alakhbar.info/latest/rss/", "lang": "ar"},
  {"category": "asia", "name": "BBC Hindi", "url": "https://feeds.bbci.co.uk/hindi/rss.xml", "lang": "hi"},
  {"category": "europe", "name": "Dagens Nyheter", "url": "https://www.dn.se/rss/", "lang": "sv"},
  {"category": "africa", "name": "Radio Ergo", "url": "https://radioergo.org/feed/", "lang": "so"},
  {"category": "asia", "name": "ANTARA News", "url": "https://www.antaranews.com/rss/terkini", "lang": "id"},
  {"category": "europe", "name": "Telex", "url": "https://telex.hu/rss", "lang": "hu"},
  {"category": "africa", "name": "Seychelles Broadcasting Corporation", "url": "https://www.sbc.sc/feed/", "lang": "crs"},
  {"category": "asia", "name": "Dhauru", "url": "https://dhauru.com/feed", "lang": "dv"},
  {"category": "europe", "name": "Seznam Zprávy", "url": "https://www.seznamzpravy.cz/rss", "lang": "cs"},
  {"category": "asia", "name": "Etilaat Roz", "url": "https://www.etilaatroz.com/feed/", "lang": "fa"},
  {"category": "europe", "name": "N1 Croatia", "url": "https://n1info.hr/feed/", "lang": "hr"},
  {"category": "asia", "name": "Online Khabar", "url": "https://www.onlinekhabar.com/feed", "lang": "ne"},
  {"category": "europe", "name": "Digi24", "url": "https://www.digi24.ro/rss", "lang": "ro"},
  {"category": "asia", "name": "Prachatai", "url": "https://feeds.feedburner.com/prachatai", "lang": "th"},
  {"category": "europe", "name": "Dnevnik", "url": "https://www.dnevnik.bg/rss/", "lang": "bg"},
  {"category": "asia", "name": "Prothom Alo", "url": "https://www.prothomalo.com/stories.rss", "lang": "bn"},
  {"category": "europe", "name": "Ukrainska Pravda", "url": "https://www.pravda.com.ua/rss", "lang": "uk"},
  {"category": "asia", "name": "Tatoli", "url": "https://tatoli.tl/feed/", "lang": "tet"},
  {"category": "europe", "name": "Hurriyet", "url": "https://www.hurriyet.com.tr/rss/anasayfa", "lang": "tr"},
  {"category": "asia", "name": "The Cambodia Daily", "url": "https://www.cambodiadaily.com/feed/", "lang": "km"},
  {"category": "europe", "name": "Polsat News", "url": "https://www.polsatnews.pl/rss/wszystkie.xml", "lang": "pl"},
  {"category": "asia", "name": "The Reporter", "url": "https://public.twreporter.org/rss/twreporter-rss.xml", "lang": "zh"},
  {"category": "europe", "name": "Naftemporiki", "url": "https://www.naftemporiki.gr/feed/", "lang": "el"},
  {"category": "europe", "name": "El País", "url": "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada", "lang": "es"},
  {"category": "europe", "name": "24ur.com", "url": "https://www.24ur.com/rss", "lang": "sl"},
  {"category": "europe", "name": "ABC News Albania", "url": "https://abcnews.al/feed/", "lang": "sq"},
  {"category": "europe", "name": "Aktuality.sk", "url": "https://www.aktuality.sk/rss/", "lang": "sk"},
  {"category": "europe", "name": "Azadliq Radiosu (RFE/RL - Azerbaijan)", "url": "https://www.azadliq.org/api/", "lang": "az"},
  {"category": "europe", "name": "Belsat TV", "url": "https://belsat.eu/rss", "lang": "be"},
  {"category": "europe", "name": "Bondia", "url": "https://www.bondia.ad/rss.xml", "lang": "ca"},
  {"category": "europe", "name": "Dagsavisen", "url": "https://www.dagsavisen.no/?lab_viewport=rss", "lang": "no"},
  {"category": "europe", "name": "Danas", "url": "https://www.danas.rs/feed/", "lang": "sr"},
  {"category": "europe", "name": "Ir", "url": "https://ir.lv/rss", "lang": "lv"},
  {"category": "europe", "name": "Expresso", "url": "https://rss.impresa.pt/feed/latest/expresso.rss?type=ARTICLE,VIDEO,GALLERY,STREAM,PLAYLIST,EVENT,NEWSLETTER&amp;limit=20&amp;pubsubhub=true", "lang": "pt"},
  {"category": "europe", "name": "Franceinfo", "url": "https://www.franceinfo.fr/titres.rss", "lang": "fr"},
  {"category": "europe", "name": "Gazeta.uz", "url": "https://www.gazeta.uz/oz/rss/", "lang": "uz"},
  {"category": "europe", "name": "Helsingin Sanomat", "url": "https://www.hs.fi/rss/tuoreimmat.xml", "lang": "fi"},
  {"category": "europe", "name": "Hetq", "url": "https://hetq.am/hy/rss", "lang": "hy"},
  {"category": "europe", "name": "Klix.ba", "url": "https://www.klix.ba/rss", "lang": "bs"},
  {"category": "europe", "name": "Makfax", "url": "https://makfax.com.mk/feed/", "lang": "mk"},
  {"category": "europe", "name": "Netgazeti", "url": "https://netgazeti.ge/feed/", "lang": "ka"},
  {"category": "europe", "name": "Postimees", "url": "https://www.postimees.ee/rss", "lang": "et"},
  {"category": "europe", "name": "Radio Azattyk", "url": "https://www.azattyk.org/api/", "lang": "ky"},
  {"category": "europe", "name": "RÚV (Ríkisútvarpið)", "url": "https://www.ruv.is/rss/frettir", "lang": "is"},
  {"category": "europe", "name": "Verslo žinios", "url": "https://www.vz.lt/rss", "lang": "lt"},
  {"category": "europe", "name": "Vijesti", "url": "https://www.vijesti.me/rss", "lang": "cnr"},
] as const;

type AndroidFeed = {name: string; url: string; lang?: string};
const BASE_ANDROID_NEWS_FEEDS: Record<string, readonly AndroidFeed[]> = {
  politics: [
    {name:'BBC World',url:'https://feeds.bbci.co.uk/news/world/rss.xml'},
    {name:'Guardian World',url:'https://www.theguardian.com/world/rss'},
    {name:'NPR World',url:'https://feeds.npr.org/1004/rss.xml'},
  ],
  us: [
    {name:'NPR News',url:'https://feeds.npr.org/1001/rss.xml'},
    {name:'PBS NewsHour',url:'https://www.pbs.org/newshour/feeds/rss/headlines'},
    {name:'CBC News',url:'https://www.cbc.ca/webfeed/rss/rss-world'},
  ],
  europe: [
    {name:'DW News',url:'https://rss.dw.com/xml/rss-en-all'},
    {name:'BBC UK',url:'https://feeds.bbci.co.uk/news/uk/rss.xml'},
    {name:'Guardian UK',url:'https://www.theguardian.com/uk-news/rss'},
  ],
  middleeast: [
    {name:'BBC Middle East',url:'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml'},
    {name:'Al Jazeera',url:'https://www.aljazeera.com/xml/rss/all.xml'},
    {name:'Guardian ME',url:'https://www.theguardian.com/world/middleeast/rss'},
  ],
  africa: [
    {name:'Guardian Africa',url:'https://www.theguardian.com/world/africa/rss'},
    {name:'BBC Africa',url:'https://feeds.bbci.co.uk/news/world/africa/rss.xml'},
  ],
  latam: [
    {name:'BBC Latin America',url:'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml'},
    {name:'Guardian Americas',url:'https://www.theguardian.com/world/americas/rss'},
  ],
  asia: [
    {name:'BBC Asia',url:'https://feeds.bbci.co.uk/news/world/asia/rss.xml'},
    {name:'Guardian Australia',url:'https://www.theguardian.com/australia-news/rss'},
  ],
  tech: [
    {name:'Hacker News',url:'https://hnrss.org/frontpage'},
    {name:'Ars Technica',url:'https://feeds.arstechnica.com/arstechnica/technology-lab'},
  ],
  finance: [
    {name:'CNBC',url:'https://www.cnbc.com/id/100003114/device/rss/rss.html'},
    {name:'Financial Times',url:'https://www.ft.com/rss/home'},
  ],
  science: [
    {name:'BBC Science',url:'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'},
    {name:'Guardian Science',url:'https://www.theguardian.com/science/rss'},
  ],
};
// Use the website's own public endpoints, including public Google News RSS.
// Keep known working Android overrides; exclude relative/backend URLs and credentials.
const CATALOG_ANDROID_NEWS_FEEDS: Record<string, AndroidFeed[]> = {};
for (const [category, feeds] of Object.entries(BROWSER_NEWS_CATALOG.editions.full!)) {
  const existing = new Set([
    ...(BASE_ANDROID_NEWS_FEEDS[category] ?? []).map(f => f.name),
    ...ANDROID_REGIONAL_NEWS_FEEDS.filter(f => f.category === category).map(f => f.name as string),
  ]);
  CATALOG_ANDROID_NEWS_FEEDS[category] = feeds.flatMap(feed => {
    if (existing.has(feed.name)) return [];
    const edition = typeof feed.url === 'string' ? undefined :
      (feed.lang && feed.url[feed.lang] ? feed.lang : feed.url.en ? 'en' : Object.keys(feed.url)[0]);
    const url = typeof feed.url === 'string' ? feed.url : edition ? feed.url[edition] : undefined;
    if (!url) return [];
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) return [];
    } catch { return []; }
    existing.add(feed.name);
    return [{ name: feed.name, url, lang: feed.lang || edition }];
  });
}

export const ANDROID_NEWS_FEEDS: Record<string, readonly AndroidFeed[]> = Object.fromEntries(
  Object.keys(CATALOG_ANDROID_NEWS_FEEDS).map(category => [
    category, [...(BASE_ANDROID_NEWS_FEEDS[category] ?? []),
      ...ANDROID_REGIONAL_NEWS_FEEDS.filter(f => f.category === category),
      ...CATALOG_ANDROID_NEWS_FEEDS[category]!],
  ]),
);

// Retain the existing cross-region baseline, prioritize requested major outlets,
// and protect the native-language sources confirmed working on the device.
const PRIORITY_PUBLIC_NEWS = [
  'Reuters World', 'Reuters US', 'AP News', 'CTV News', 'Toronto Star',
  'Global News', 'CP24', 'CNN World', 'CBS News', 'NBC News',
  'Reuters Asia', 'South China Morning Post', 'The Hindu', 'Japan Times',
  'Reuters LatAm', 'France 24', 'EuroNews', 'Al Arabiya', 'Reuters Business',
  'The Verge', 'Reuters Science', 'Nature News',
  'Chosun Ilbo', 'ANTARA News',
];
export function androidRegionalNewsNames(): Set<string> {
  return new Set(ANDROID_REGIONAL_NEWS_FEEDS.map(f => f.name));
}
export function androidCatalogNewsNames(): Set<string> {
  const previous = new Set([...Object.values(BASE_ANDROID_NEWS_FEEDS).flat().map(f => f.name),
    ...androidRegionalNewsNames()]);
  return new Set(Object.values(CATALOG_ANDROID_NEWS_FEEDS).flat().map(f => f.name).filter(name => !previous.has(name)));
}
export function androidDirectNewsNames(): Set<string> {
  return new Set([
    ...Object.values(BASE_ANDROID_NEWS_FEEDS).flat().map(f => f.name),
    ...PRIORITY_PUBLIC_NEWS,
    ...androidRegionalNewsNames(),
    ...androidCatalogNewsNames(),
  ]);
}

export function isAndroidIndependent(): boolean {
  return typeof location !== 'undefined' && location.origin === 'https://wm-local.invalid';
}
