/**
 * Unofficial independent Android data sources. Fixed, public HTTPS endpoints
 * only; never send credentials, spoof a website identity, or retry a denial.
 * The native bridge is used explicitly, not as a global fetch replacement.
 */
import type { NewsItem } from '@/types';
import { nativePublicResponse } from './android-public-data';

export const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
export const NWS_URL = 'https://api.weather.gov/alerts/active';
export const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&limit=200';

export const ANDROID_NEWS_FEEDS: Record<string, readonly {name: string; url: string}[]> = {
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
export function androidDirectNewsNames(): Set<string> {
  return new Set(Object.values(ANDROID_NEWS_FEEDS).flat().map(f=>f.name));
}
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
export const ECB_FX_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
export const US_DEBT_URL = 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page%5Bsize%5D=1';
export const CISA_KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const directUrls = new Set([USGS_URL,NWS_URL,EONET_URL,BOC_FX_URL,ECB_FX_URL,US_DEBT_URL,CISA_KEV_URL,
  ...COINBASE_PRODUCTS.map(p=>p.url),...WB_PUBLIC_INDICATORS.map(p=>p.url),...rssUrls]);

export function isAndroidIndependent(): boolean {
  return typeof location !== 'undefined' && location.origin === 'https://wm-local.invalid';
}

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
      : url === NWS_URL ? 'application/geo+json' : 'application/json';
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
  const ttl=([BOC_FX_URL,ECB_FX_URL,US_DEBT_URL,CISA_KEV_URL,...WB_PUBLIC_INDICATORS.map(p=>p.url)].includes(url)?60:5)*60_000;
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

export function parseAndroidRss(text: string, source: string): NewsItem[] {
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
    if(!title||safeLink.protocol!=='https:'||safeLink.username||safeLink.password)continue;
    const rawDate=row.querySelector('pubDate, published, updated')?.textContent ??
      row.getElementsByTagName('dc:date')[0]?.textContent ?? '';
    const timestamp=Date.parse(rawDate);
    const valid=Number.isFinite(timestamp)&&timestamp>0&&timestamp<=Date.now()+3600_000;
    result.push({source,title,link:safeLink.href,pubDate:new Date(valid?timestamp:0),
      pubDateMissing:!valid,isAlert:false,credibilityUnassessed:true});
  }
  return result;
}
export async function loadAndroidNews(category:string,enabled:ReadonlySet<string>,refresh=false):Promise<{
  items:NewsItem[]; attempted:number; succeeded:number; failures:string[]; fetchedAt:number;
}>{
  const feeds=(ANDROID_NEWS_FEEDS[category]??[]).filter(f=>enabled.has(f.name));
  const results=await Promise.allSettled(feeds.map(async f=>parseAndroidRss(await getDirectSourceText(f.url,{refresh}),f.name)));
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
  return {items:[...items.values()].sort((a,b)=>b.pubDate.getTime()-a.pubDate.getTime()).slice(0,40),
    attempted:feeds.length,succeeded,failures,fetchedAt:fetchedTimes.length?Math.min(...fetchedTimes):0};
}
