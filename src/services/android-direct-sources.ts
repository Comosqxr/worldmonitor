/**
 * Unofficial independent Android data sources. Fixed, public HTTPS endpoints
 * only; never send credentials, spoof a website identity, or retry a denial.
 * The native bridge is used explicitly, not as a global fetch replacement.
 */
import type { NewsItem } from '@/types';
import sectorConfig from '../../shared/sectors.json';
import { nativePublicResponse } from './android-public-data';
import { ANDROID_NEWS_FEEDS, isAndroidIndependent } from '../config/android-news-feeds';
export { ANDROID_NEWS_FEEDS, androidDirectNewsNames, androidRegionalNewsNames, androidCatalogNewsNames, isAndroidIndependent } from '../config/android-news-feeds';

export const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
export const NWS_URL = 'https://api.weather.gov/alerts/active';
export const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&limit=200';

export function selectAndroidNewsNames(category:string,disabled:ReadonlySet<string>):Set<string>{
  return new Set((ANDROID_NEWS_FEEDS[category]??[]).map(f=>f.name).filter(name=>!disabled.has(name)));
}
export const ANDROID_ADVISORY_FEEDS = [
  {name:'US State Dept',country:'US',url:'https://travel.state.gov/_res/rss/TAsTWs.xml'},
  {name:'UK FCDO',country:'UK',url:'https://www.gov.uk/foreign-travel-advice.atom'},
  {name:'CDC Travel Notices',country:'US',url:'https://wwwnc.cdc.gov/travel/rss/notices.xml'},
  {name:'WHO News',country:'INT',url:'https://www.who.int/rss-feeds/news-english.xml'},
] as const;
export const WB_PUBLIC_INDICATORS = [
  {name:'GDP growth (annual %)',url:'https://api.worldbank.org/v2/country/CAN;USA;GBR;IND;CHN;JPN;DEU;FRA/indicator/NY.GDP.MKTP.KD.ZG?format=json&mrnev=1&per_page=100'},
  {name:'Consumer price inflation (annual %)',url:'https://api.worldbank.org/v2/country/CAN;USA;GBR;IND;CHN;JPN;DEU;FRA/indicator/FP.CPI.TOTL.ZG?format=json&mrnev=1&per_page=100'},
  {name:'Unemployment (% of labor force)',url:'https://api.worldbank.org/v2/country/CAN;USA;GBR;IND;CHN;JPN;DEU;FRA/indicator/SL.UEM.TOTL.ZS?format=json&mrnev=1&per_page=100'},
] as const;
const rssUrls = new Set([...Object.values(ANDROID_NEWS_FEEDS).flat().map(f=>f.url),...ANDROID_ADVISORY_FEEDS.map(f=>f.url)]);
export const COINBASE_PRODUCTS = [
  {symbol:'BTC',name:'Bitcoin',url:'https://api.exchange.coinbase.com/products/BTC-USD/stats'},
  {symbol:'ETH',name:'Ethereum',url:'https://api.exchange.coinbase.com/products/ETH-USD/stats'},
  {symbol:'SOL',name:'Solana',url:'https://api.exchange.coinbase.com/products/SOL-USD/stats'},
  {symbol:'XRP',name:'XRP',url:'https://api.exchange.coinbase.com/products/XRP-USD/stats'},
  {symbol:'ADA',name:'Cardano',url:'https://api.exchange.coinbase.com/products/ADA-USD/stats'},
  {symbol:'DOGE',name:'Dogecoin',url:'https://api.exchange.coinbase.com/products/DOGE-USD/stats'},
] as const;
export const BOC_FX_URL = 'https://www.bankofcanada.ca/valet/observations/group/FX_RATES_DAILY/json?recent=2';
export const ECB_FX_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
export const US_DEBT_URL = 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page%5Bsize%5D=1';
export const CISA_KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
// Public daily market history, limited to a fixed personal-use instrument list.
export const ANDROID_PRICE_HISTORY = [
  ...['AAPL','MSFT','NVDA','AMZN','GOOGL','SPY','QQQ','RY.TO','TD.TO','XIU.TO'].map(symbol=>({symbol,provider:'Yahoo Finance',url:'https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=6mo&interval=1d'})),
  ...COINBASE_PRODUCTS.map(p=>({symbol:p.symbol+'-USD',provider:'Coinbase',url:'https://api.exchange.coinbase.com/products/'+p.symbol+'-USD/candles?granularity=86400'})),
];
const publicQuote = (symbol:string,name:string) => ({symbol,name,display:symbol,url:'https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=5d&interval=1d'});
export const ANDROID_MARKET_QUOTES = [
  ['^GSPC','S&P 500'],['^DJI','Dow Jones'],['^IXIC','Nasdaq'],['AAPL','Apple'],['MSFT','Microsoft'],['NVDA','NVIDIA'],
  ['AMZN','Amazon'],['GOOGL','Alphabet'],['^GSPTSE','S&P/TSX'],['RY.TO','Royal Bank'],['^NSEI','Nifty 50'],['^HSI','Hang Seng'],
].map(([symbol,name])=>publicQuote(symbol!,name!));
export const ANDROID_COMMODITY_QUOTES = [
  ['GC=F','Gold'],['SI=F','Silver'],['HG=F','Copper'],['PL=F','Platinum'],['PA=F','Palladium'],
  ['URA','Uranium ETF'],['LIT','Lithium ETF'],['CL=F','WTI crude futures'],['BZ=F','Brent crude futures'],['NG=F','Natural gas futures'],
  ['ZW=F','Wheat'],['ZC=F','Corn'],['ZS=F','Soybeans'],['KC=F','Coffee'],
].map(([symbol,name])=>({...publicQuote(symbol!,name!),display:name!}));
export const ANDROID_SECTOR_QUOTES = sectorConfig.sectors.map(s => publicQuote(s.symbol, s.name));
export const PREDICTION_URL = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=50&order=volume24hr&ascending=false';
export const ECB_ESTR_URL = 'https://data-api.ecb.europa.eu/service/data/EST/B.EU000A2X2A25.WT?format=csvdata&lastNObservations=36';
export const CFTC_FINANCIAL_URL = "https://publicreporting.cftc.gov/resource/yw9f-hn96.json?$limit=200&$order=report_date_as_yyyy_mm_dd%20DESC&$where=futonly_or_combined%3D%27Combined%27";
export const CFTC_COMMODITY_URL = "https://publicreporting.cftc.gov/resource/rxbv-e226.json?$limit=30&$order=report_date_as_yyyy_mm_dd%20DESC&$where=futonly_or_combined%3D%27Combined%27%20AND%20cftc_contract_market_code%20IN%20%28%27088691%27%2C%27084691%27%2C%27067651%27%29";
export const BLS_CALENDAR_URL = 'https://www.bls.gov/schedule/news_release/bls.ics';
export const BIG_MAC_DATA_URL = 'https://raw.githubusercontent.com/TheEconomist/big-mac-data/master/output-data/big-mac-full-index.csv';
export const OFAC_ACTIONS_URL = 'https://ofac.treasury.gov/recent-actions';
export const WB_TRADE_URL = 'https://api.worldbank.org/v2/country/CHN;USA;CAN;DEU;IND;JPN/indicator/NE.TRD.GNFS.ZS?format=json&mrnev=1&per_page=100';
export const EIA_GASOLINE_URL = 'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMM_EPMR_PTE_NUS_DPG&f=W';
export const EIA_DIESEL_URL = 'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMD_EPD2D_PTE_NUS_DPG&f=W';
export const GULF_GDP_URL = 'https://api.worldbank.org/v2/country/SAU;ARE;QAT;KWT;OMN;BHR/indicator/NY.GDP.MKTP.KD.ZG?format=json&mrnev=1&per_page=100';
export const EIA_CRUDE_STOCKS_URL = 'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCESTUS1&f=W';
export const BLS_CPI_URL = 'https://api.bls.gov/publicAPI/v2/timeseries/data/CUUR0000SA0';
export const CRYPTO_FEAR_GREED_URL = 'https://api.alternative.me/fng/?limit=2';
export const STABLECOIN_URL = 'https://stablecoins.llama.fi/stablecoins?includePrices=true';
export const FRED_STRESS_URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=STLFSI4';
export const FRED_CURVE_URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS1MO,DGS3MO,DGS6MO,DGS1,DGS2,DGS5,DGS10,DGS30&cosd=2024-01-01';
export const FRED_MACRO_URLS = ['CPIAUCSL','GDP','UNRATE','FEDFUNDS','VIXCLS','BAMLH0A0HYM2','ICSA','MORTGAGE30US','T10Y2Y','M2SL','DGS10','WALCL','STLFSI4','CP0000EZ19M086NEST','ESTR','LRHUTTTTEZM156S','CLVMNACSCAB1GQEA19'].map(id => 'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+id);
export const SEC_FILERS = [
  { name: 'Apple', cik: '0000320193' },
  { name: 'Microsoft', cik: '0000789019' },
  { name: 'NVIDIA', cik: '0001045810' },
].map(filer => ({ ...filer, url: 'https://data.sec.gov/submissions/CIK' + filer.cik + '.json' }));

const directUrls = new Set([...SEC_FILERS.map(filer => filer.url),OFAC_ACTIONS_URL,WB_TRADE_URL,EIA_GASOLINE_URL,EIA_DIESEL_URL,GULF_GDP_URL,CFTC_FINANCIAL_URL,CFTC_COMMODITY_URL,BLS_CALENDAR_URL,BIG_MAC_DATA_URL,EIA_CRUDE_STOCKS_URL,BLS_CPI_URL,CRYPTO_FEAR_GREED_URL,ECB_ESTR_URL,STABLECOIN_URL,FRED_STRESS_URL,PREDICTION_URL,FRED_CURVE_URL,...FRED_MACRO_URLS,...ANDROID_SECTOR_QUOTES.map(s => s.url),USGS_URL,NWS_URL,EONET_URL,BOC_FX_URL,ECB_FX_URL,US_DEBT_URL,CISA_KEV_URL,
  ...COINBASE_PRODUCTS.map(p=>p.url),...ANDROID_PRICE_HISTORY.map(p=>p.url),...ANDROID_MARKET_QUOTES.map(p=>p.url),...ANDROID_COMMODITY_QUOTES.map(p=>p.url),...WB_PUBLIC_INDICATORS.map(p=>p.url),...rssUrls]);

export function isDirectSourceUrl(url: string): boolean {
  return directUrls.has(url);
}

type NativeResult = Parameters<typeof nativePublicResponse>[0];
type HttpOptions=Record<string,unknown>;
type NativeBridge = {
  Plugins?: {CapacitorHttp?: {get?: (options:HttpOptions)=>Promise<NativeResult>}};
  nativePromise?: (plugin: string, method: string, options: HttpOptions) => Promise<NativeResult>;
};
function errorText(e:unknown):string {
  if(e instanceof Error)return e.message;
  if(e && typeof e==='object' && 'message' in e)return String(e.message);
  return String(e);
}

type CacheEntry={expires:number; startedAt:number; fetchedAt:number; pending:boolean; failed:boolean; promise:Promise<string>};
const cache = new Map<string,CacheEntry>();
const MANUAL_MIN_AGE_MS=60_000;
class DirectHttpError extends Error {
  constructor(status:number,readonly retryAt:number){
    super('Source HTTP '+status+(status>=300&&status<400?' (redirect; not followed)':''));
  }
}
export function directSourceFetchedAt(url:string):number {
  return cache.get(url)?.fetchedAt??0;
}
const waiting: Array<() => void> = [];
let active = 0;
async function acquire(): Promise<void> {
  if (active < 4) { active++; return; }
  await new Promise<void>(resolve => waiting.push(resolve));
}
function release(): void {
  const next = waiting.shift();
  if (next) next(); else active--;
}

async function fetchText(url: string, refresh=false): Promise<string> {
  await acquire();
  try {
    const rss = rssUrls.has(url);
    const accept = rss || url===ECB_FX_URL ? 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1'
      : (url===BIG_MAC_DATA_URL || url===ECB_ESTR_URL || url.startsWith('https://fred.stlouisfed.org/graph/fredgraph.csv?')) ? 'text/csv, */*;q=0.1'
      : url===BLS_CALENDAR_URL ? 'text/calendar, */*;q=0.1' : [OFAC_ACTIONS_URL,EIA_CRUDE_STOCKS_URL,EIA_GASOLINE_URL,EIA_DIESEL_URL].includes(url) ? 'text/html' : url === NWS_URL ? 'application/geo+json' : 'application/json';
    const cap = typeof window === 'undefined' ? undefined : (window as unknown as {Capacitor?:NativeBridge}).Capacitor;
    let response: Response;
    if (isAndroidIndependent()) {
      const options={url,headers:{Accept:accept,'User-Agent':'WorldMonitor-Android-Independent/1.0 (personal-use dashboard)',...(refresh?{'Cache-Control':'no-cache'}:{})},
        responseType:'text',connectTimeout:8000,readTimeout:12000,disableRedirects:true};
      try {
        // Prefer the public Capacitor plugin interface; do not silently fall
        // back to browser fetch on Android, where RSS CORS rules can deny it.
        const get=cap?.Plugins?.CapacitorHttp?.get;
        const result=typeof get==='function'
          ? await get.call(cap!.Plugins!.CapacitorHttp,options)
          : typeof cap?.nativePromise==='function'
            ? await cap.nativePromise('CapacitorHttp','get',options)
            : (()=>{throw Error('Native HTTP bridge missing');})();
        response=nativePublicResponse(result);
      }catch(e){throw Error('Android HTTP: '+errorText(e));}
    } else {
      response = await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',...(refresh?{cache:'no-cache' as const}:{}),
        headers:{Accept:accept,...(typeof window==='undefined'?{'User-Agent':'WorldMonitor-Android-Independent/1.0 (personal-use dashboard)'}:{})},signal:AbortSignal.timeout(15000)});
    }
    if(!response.ok){
      const header=response.headers.get('retry-after');
      const retryAt=header?( /^\d+$/.test(header)?Date.now()+Number(header)*1000:Date.parse(header)):0;
      throw new DirectHttpError(response.status,Number.isFinite(retryAt)?retryAt:0);
    }
    const text = await response.text();
    if (text.length > 12_000_000) throw new Error('Source response too large');
    if (!text.trim()) throw new Error('Source returned no body');
    return text;
  } finally { release(); }
}

// Dedupe concurrent requests and avoid polling publishers on every panel mount.
// Failed requests expire quickly, but are never labelled fresh or successful.
export async function getDirectSourceText(url: string, options:{refresh?:boolean}={}): Promise<string> {
  if (!directUrls.has(url)) throw new Error('Unregistered independent source');
  const now=Date.now();
  const cached=cache.get(url);
  // Never duplicate an active request, hammer a failed source, or repeatedly
  // refresh a successful feed inside the one-minute publisher cooldown.
  if(cached?.pending)return cached.promise;
  if(cached&&cached.expires>now&&(!options.refresh||cached.failed||now-cached.fetchedAt<MANUAL_MIN_AGE_MS))return cached.promise;
  const ttl=([...SEC_FILERS.map(filer => filer.url),BOC_FX_URL,ECB_FX_URL,US_DEBT_URL,CISA_KEV_URL,...WB_PUBLIC_INDICATORS.map(p=>p.url),...ANDROID_PRICE_HISTORY.map(p=>p.url)].includes(url)?60:5)*60_000;
  const entry:CacheEntry={expires:now+ttl,startedAt:now,fetchedAt:0,pending:true,failed:false,promise:fetchText(url,!!options.refresh)};
  cache.set(url,entry);
  void entry.promise.then(()=>{
    entry.pending=false;entry.fetchedAt=Date.now();entry.expires=entry.fetchedAt+ttl;
  },error=>{
    entry.pending=false;entry.failed=true;
    entry.expires=Math.max(Date.now()+5*60_000,error instanceof DirectHttpError?error.retryAt:0);
  });
  return entry.promise;
}
export async function getDirectSourceJson(url: string): Promise<unknown> {
  return JSON.parse(await getDirectSourceText(url));
}

export function parseAndroidRss(text: string, source: string, lang = "en", feedUrl?: string): NewsItem[] {
  const doc=new DOMParser().parseFromString(text,'text/xml');
  if(doc.querySelector('parsererror') || !['rss','feed','RDF'].includes(doc.documentElement.localName))
    throw new Error('Invalid RSS/Atom response');
  const rows=Array.from(doc.querySelectorAll('item, entry')).slice(0,25);
  const result:NewsItem[]=[];
  for(const row of rows){
    const title=(row.querySelector('title')?.textContent??'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,500);
    const link=(row.querySelector('link[rel="alternate"]')?.getAttribute('href') ??
      row.querySelector('link[href]')?.getAttribute('href') ?? row.querySelector('link')?.textContent ?? '').trim();
    let safeLink:URL;
    try {safeLink=new URL(link);}catch{continue;}
    if(source === 'Asahi Shimbun' && safeLink.protocol === 'http:' && safeLink.hostname === 'www.asahi.com' && !safeLink.port)
      safeLink.protocol = 'https:';
    if(!title||safeLink.protocol!=='https:'||safeLink.username||safeLink.password)continue;
    const rawDate=row.querySelector('pubDate, published, updated')?.textContent ??
      row.getElementsByTagName('dc:date')[0]?.textContent ?? row.getElementsByTagNameNS('http://purl.org/dc/elements/1.1/', 'date')[0]?.textContent ?? '';
    const timestamp=Date.parse(rawDate);
    const valid=Number.isFinite(timestamp)&&timestamp>0&&timestamp<=Date.now()+3600_000;
    // Google News RSS identifies the actual publisher in its item source element.
    const publisher = feedUrl && new URL(feedUrl).hostname === 'news.google.com'
      ? (row.querySelector('source')?.textContent ?? '').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,150)
      : '';
    result.push({source,title,lang,...(publisher ? {publisher} : {}),link:safeLink.href,pubDate:new Date(valid?timestamp:0),
      pubDateMissing:!valid,isAlert:false,credibilityUnassessed:true});
  }
  return result;
}
export async function loadAndroidNews(category:string,enabled:ReadonlySet<string>,refresh=false):Promise<{
  items:NewsItem[]; attempted:number; succeeded:number; failures:string[]; fetchedAt:number;
}>{
  const feeds=(ANDROID_NEWS_FEEDS[category]??[]).filter(f=>enabled.has(f.name));
  // Submit at most two requests per category at a time, so a large regional
  // catalog cannot put later geographic and topic panels behind its entire queue.
  const results: PromiseSettledResult<NewsItem[]>[] = [];
  for (let i = 0; i < feeds.length; i += 2) {
    results.push(...await Promise.allSettled(feeds.slice(i,i+2).map(async f =>
      parseAndroidRss(await getDirectSourceText(f.url,{refresh}),f.name,f.lang,f.url))));
  }
  const items=new Map<string,NewsItem>();
  const failures:string[]=[];
  let succeeded=0;
  const fetchedTimes:number[]=[];
  for(const [i,r] of results.entries()){
    if(r.status==='rejected'){failures.push(feeds[i]!.name+': '+errorText(r.reason));continue;}
    if(!r.value.length){failures.push(feeds[i]!.name+': no usable headlines');continue;}
    succeeded++;
    fetchedTimes.push(directSourceFetchedAt(feeds[i]!.url));
    for(const item of r.value)if(!items.has(item.link))items.set(item.link,item);
  }
  return {items:selectMultilingualHeadlines([...items.values()]),
    attempted:feeds.length,succeeded,failures,fetchedAt:fetchedTimes.length?Math.min(...fetchedTimes):0};
}

// Keep the most recent available story per configured language before filling
// the remaining slots by recency. The final list is always newest-first.
export function selectMultilingualHeadlines(items: readonly NewsItem[]): NewsItem[] {
  const sorted = [...items].sort((a,b)=>b.pubDate.getTime()-a.pubDate.getTime());
  const languages = new Set<string>();
  const selected = new Set<NewsItem>();
  for (const item of sorted) {
    const lang = item.lang ?? 'en';
    if (languages.has(lang)) continue;
    languages.add(lang);
    selected.add(item);
  }
  for (const item of sorted) {
    if (selected.size >= Math.max(40, languages.size)) break;
    selected.add(item);
  }
  return sorted.filter(item => selected.has(item));
}
