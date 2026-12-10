/** Independent Android market and public-record adapters. Public reads only. */
import type { CryptoData, MarketData } from '@/types';
import type { FxEurSpotRow } from './economic/fx-rates';
import type { SecurityAdvisory } from './security-advisories';
import { CFTC_FINANCIAL_URL, CFTC_COMMODITY_URL, BLS_CALENDAR_URL, BIG_MAC_DATA_URL, EIA_CRUDE_STOCKS_URL, BLS_CPI_URL, CRYPTO_FEAR_GREED_URL, ECB_ESTR_URL, STABLECOIN_URL, FRED_CURVE_URL, FRED_MACRO_URLS, ANDROID_SECTOR_QUOTES, ANDROID_MARKET_QUOTES, ANDROID_COMMODITY_QUOTES, COINBASE_PRODUCTS, BOC_FX_URL, ECB_FX_URL, US_DEBT_URL, CISA_KEV_URL,
  WB_PUBLIC_INDICATORS, ANDROID_ADVISORY_FEEDS, getDirectSourceJson,
  getDirectSourceText, parseAndroidRss } from './android-direct-sources';

type Rec=Record<string,unknown>;
export type PublicSample={count:number;examples:string[]};
const obj=(v:unknown):Rec=>v&&typeof v==='object'&&!Array.isArray(v)?v as Rec:{};
const num=(v:unknown):number|null=>{
  if(typeof v!=='number'&&typeof v!=='string')return null;
  if(typeof v==='string'&&!v.trim())return null;
  const n=Number(v);return Number.isFinite(n)?n:null;
};
const str=(v:unknown):string=>typeof v==='string'?v:'';
const date=(v:unknown):string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))?v:'';
const price=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:6});
export function parseCoinbaseStats(value:unknown, symbol:string, name:string):CryptoData {
  const r=obj(value),last=num(r.last),open=num(r.open);
  if(last===null||last<=0||open===null||open<=0)throw Error('Invalid exchange quote');
  return {name,symbol,price:last,change:100*(last/open-1)};
}
export async function fetchAndroidCrypto():Promise<CryptoData[]> {
  const rows=await Promise.allSettled(COINBASE_PRODUCTS.map(async p=>parseCoinbaseStats(await getDirectSourceJson(p.url),p.symbol,p.name)));
  return rows.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
}
export function parseAndroidQuote(payload:unknown, meta:{symbol:string;name:string;display:string}):MarketData {
  const chart=obj(obj(payload).chart);
  const result=Array.isArray(chart.result)?obj(chart.result[0]):{};
  const ts=result.timestamp;
  const quotes=obj(result.indicators).quote;
  const close=Array.isArray(quotes)?obj(quotes[0]).close:undefined;
  if(!Array.isArray(ts)||!Array.isArray(close))throw Error('Missing public daily quotes');
  const points=ts.flatMap((t,i)=>typeof t==='number'&&Number.isFinite(t)&&typeof close[i]==='number'&&Number.isFinite(close[i])&&close[i]>0&&t*1000<=Date.now()+3600000?[{t:t*1000,p:close[i] as number}]:[]).sort((a,b)=>a.t-b.t);
  const last=points[points.length-1],prev=points[points.length-2];
  if(!last)throw Error('No valid daily price');
  return {...meta,price:last.p,change:prev?100*(last.p/prev.p-1):null,sparkline:points.map(p=>p.p),priceAt:last.t,
    priceSource:'Yahoo Finance public chart',priceBasis:'Daily observation',sparklineIntervalSeconds:86400,sparklineStartAt:points[0]?.t};
}
export async function fetchAndroidQuotes(kind:'stocks'|'commodities'|'sectors'):Promise<MarketData[]> {
  const feeds=kind==='sectors'?ANDROID_SECTOR_QUOTES:kind==='stocks'?ANDROID_MARKET_QUOTES:ANDROID_COMMODITY_QUOTES;
  const rows=await Promise.allSettled(feeds.map(async ({url,...meta})=>parseAndroidQuote(await getDirectSourceJson(url),meta)));
  return rows.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
}
export function parseEcbReferenceRates(xml:string):{asOf:string;rows:FxEurSpotRow[]} {
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  if(doc.querySelector('parsererror'))throw Error('Invalid ECB XML');
  const groups=Array.from(doc.getElementsByTagNameNS('*','Cube')).filter(x=>date(x.getAttribute('time')));
  const sorted=groups.sort((a,b)=>String(b.getAttribute('time')).localeCompare(String(a.getAttribute('time'))));
  const day=sorted[0];
  const previous=new Map(Array.from(sorted[1]?.children??[]).map(el=>[el.getAttribute('currency'),num(el.getAttribute('rate'))]));
  if(!day)throw Error('ECB date missing');
  const rows=Array.from(day.children).flatMap(el=>{
    const currency=el.getAttribute('currency')??'',rate=num(el.getAttribute('rate'));
    return /^[A-Z]{3}$/.test(currency)&&rate!==null&&rate>0?[{currency,rate,change1d:previous.get(currency)!=null?+(rate-previous.get(currency)!).toFixed(6):null}]:[];
  });
  if(!rows.length)throw Error('ECB reference rates missing');
  return {asOf:date(day.getAttribute('time')),rows};
}
export async function fetchAndroidEcbRates(){return parseEcbReferenceRates(await getDirectSourceText(ECB_FX_URL));}
export async function getAndroidAdvisories():Promise<{ok:boolean;advisories:SecurityAdvisory[]}> {
  const r=await Promise.allSettled(ANDROID_ADVISORY_FEEDS.map(async f=>
    parseAndroidRss(await getDirectSourceText(f.url),f.name)
      .filter(i=>!i.pubDateMissing).map(i=>({
        title:i.title,link:i.link,pubDate:i.pubDate,source:f.name,sourceCountry:f.country,level:'info' as const,
      }))));
  const advisories=r.flatMap(x=>x.status==='fulfilled'?x.value:[]).sort((a,b)=>b.pubDate.getTime()-a.pubDate.getTime());
  return {ok:r.some(x=>x.status==='fulfilled'&&x.value.length>0),advisories};
}
export function parseBocRates(payload:unknown):PublicSample {
  const observations=obj(payload).observations;
  if(!Array.isArray(observations)||!observations.length)throw Error('No Bank of Canada observations');
  const latest=obj(observations[observations.length-1]),asOf=date(latest.d);
  if(!asOf)throw Error('Bank of Canada observation date missing');
  const rates=Object.entries(latest).flatMap(([code,v])=>{
    const n=num(obj(v).v);
    return /^FX[A-Z]{3}CAD$/.test(code)&&n!==null&&n>0?[{currency:code.slice(2,5),n}]:[];
  });
  if(!rates.length)throw Error('No Bank of Canada rates');
  return {count:rates.length,examples:[...rates.slice(0,8).map(r=>'1 '+r.currency+' = '+price(r.n)+' CAD'),'Reference date: '+asOf]};
}
export function parseTreasuryDebt(payload:unknown):PublicSample {
  const data=obj(payload).data;
  if(!Array.isArray(data)||!data.length)throw Error('No US Treasury data');
  const r=obj(data[0]),debt=num(r.tot_pub_debt_out_amt),asOf=date(r.record_date);
  if(debt===null||debt<=0||!asOf)throw Error('Invalid US Treasury debt observation');
  return {count:1,examples:['US total public debt: USD '+debt.toLocaleString('en-US',{maximumFractionDigits:2}),'Reported date: '+asOf,'US only; not a global total or projected clock']};
}
export function parseCisaKev(payload:unknown):PublicSample {
  const data=obj(payload).vulnerabilities;
  if(!Array.isArray(data))throw Error('Invalid CISA catalog');
  const rows=data.map(obj).filter(r=>/^CVE-\d{4}-\d+$/.test(str(r.cveID))&&date(r.dateAdded))
    .sort((a,b)=>str(b.dateAdded).localeCompare(str(a.dateAdded)));
  return {count:rows.length,examples:rows.slice(0,6).map(r=>[str(r.cveID),str(r.vendorProject),str(r.product),str(r.dateAdded)].join(' - '))};
}
export function parseWorldBankSample(payload:unknown):PublicSample {
  if(!Array.isArray(payload)||!Array.isArray(payload[1]))throw Error('Invalid World Bank response');
  const rows=payload[1].map(obj).filter(r=>num(r.value)!==null&&/^\d{4}$/.test(str(r.date))&&str(obj(r.country).value));
  if(!rows.length)throw Error('No World Bank observations');
  return {count:rows.length,examples:rows.slice(0,8).map(r=>str(obj(r.country).value)+': '+price(num(r.value)!)+'% ('+str(r.date)+')')};
}
export type ExpandedProbe={label:string;load:()=>Promise<PublicSample>};
export const expandedProbes:ExpandedProbe[]=[
  ...COINBASE_PRODUCTS.map(p=>({label:'Coinbase '+p.symbol+'/USD (24h)',async load(){
    const r=parseCoinbaseStats(await getDirectSourceJson(p.url),p.symbol,p.name);
    return {count:1,examples:[r.name+': USD '+price(r.price),'24h change: '+r.change.toFixed(2)+'%']};
  }})),
  {label:'ECB euro reference rates',async load(){const r=await fetchAndroidEcbRates();return {count:r.rows.length,examples:[...r.rows.slice(0,8).map(x=>'1 EUR = '+price(x.rate)+' '+x.currency),'Reference date: '+r.asOf]};}},
  {label:'Bank of Canada daily FX',load:async()=>parseBocRates(await getDirectSourceJson(BOC_FX_URL))},
  {label:'US Treasury public debt',load:async()=>parseTreasuryDebt(await getDirectSourceJson(US_DEBT_URL))},
  {label:'CISA known exploited vulnerabilities (defensive catalog)',load:async()=>parseCisaKev(await getDirectSourceJson(CISA_KEV_URL))},
  ...WB_PUBLIC_INDICATORS.map(p=>({label:'World Bank - '+p.name,load:async()=>parseWorldBankSample(await getDirectSourceJson(p.url))})),
  ...ANDROID_ADVISORY_FEEDS.map(p=>({label:p.name,async load(){const r=parseAndroidRss(await getDirectSourceText(p.url),p.name);return {count:r.length,examples:r.slice(0,5).map(x=>x.title)};}})),
];

export function parseFredCsv(csv:string,limit:number) {
  const lines=csv.trim().split(/\r?\n/);
  const [field,...ids]=(lines.shift()??'').split(',');
  if(field!=='observation_date' && field!=='DATE') throw Error('Unexpected FRED file');
  const results:Record<string,{observations:{date:string;value:number}[]}>={};
  for(const id of ids) if(/^[A-Z0-9]+$/.test(id)) results[id]={observations:[]};
  for(const line of lines.reverse()){
    const [day,...values]=line.split(',');
    if(!date(day)) continue;
    ids.forEach((id,i)=>{
      const obs=results[id]?.observations, value=num(values[i]);
      if(obs && obs.length<limit && value!==null)obs.push({date:day!,value});
    });
    if(Object.values(results).every(r=>r.observations.length>=limit))break;
  }
  for(const r of Object.values(results))r.observations.reverse();
  return results;
}
export async function fetchAndroidFred(which:'curve'|'macro'){
  const urls=which==='curve'?[FRED_CURVE_URL]:FRED_MACRO_URLS;
  const reads=await Promise.allSettled(urls.map(async url=>parseFredCsv(await getDirectSourceText(url),36)));
  const results:ReturnType<typeof parseFredCsv>={};
  for(const r of reads)if(r.status==='fulfilled')Object.assign(results,r.value);
  return {results};
}

// DeFiLlama supplies circulating token counts and USD prices, not exchange volume.
export function parseAndroidStablecoins(payload: unknown) {
  const assets = obj(payload).peggedAssets;
  if (!Array.isArray(assets)) throw Error('Invalid stablecoin response');
  const rows = assets.map(obj).flatMap(a => {
    const supply = num(obj(a.circulating).peggedUSD);
    const previous = num(obj(a.circulatingPrevDay).peggedUSD);
    const price = num(a.price);
    const symbol = str(a.symbol), name = str(a.name);
    if (a.pegType !== 'peggedUSD' || supply === null || supply <= 0 ||
        price === null || price <= 0 || !name || !symbol) return [];
    return [{ symbol, name, supply, price, deviation: (price - 1) * 100,
      supplyChange: previous !== null && previous > 0 ? (supply / previous - 1) * 100 : null }];
  }).sort((a,b) => b.supply - a.supply).slice(0, 20);
  if (!rows.length) throw Error('No priced USD stablecoins');
  return rows;
}
export async function fetchAndroidStablecoins() {
  return parseAndroidStablecoins(await getDirectSourceJson(STABLECOIN_URL));
}

// ECB EST series: TIME_PERIOD and OBS_VALUE precede free-text metadata.
export function parseAndroidEstr(csv: string) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (!header?.startsWith('KEY,FREQ,BENCHMARK_ITEM,DATA_TYPE_EST,TIME_PERIOD,OBS_VALUE,')) throw Error('Unexpected ECB rate response');
  const observations = lines.flatMap(line => {
    const [key,,,, day, value] = line.split(',');
    const rate = num(value);
    return key === 'EST.B.EU000A2X2A25.WT' && date(day) && rate !== null ? [{ date: day!, value: rate }] : [];
  }).sort((a,b) => a.date.localeCompare(b.date));
  if (!observations.length) throw Error('No ECB rate observations');
  return { observations };
}
export async function fetchAndroidEstr() {
  return parseAndroidEstr(await getDirectSourceText(ECB_ESTR_URL));
}

// BLS CPI-U all items, US city average, not seasonally adjusted.
export function parseAndroidBlsCpi(payload: unknown) {
  const result = obj(payload);
  const series = obj(result.Results).series;
  if (result.status !== 'REQUEST_SUCCEEDED' || !Array.isArray(series)) throw Error('BLS CPI unavailable');
  const data = obj(series.find(s => obj(s).seriesID === 'CUUR0000SA0')).data;
  if (!Array.isArray(data)) throw Error('BLS CPI series missing');
  const observations = data.map(obj).flatMap(r => {
    const year = str(r.year), period = str(r.period), value = num(r.value);
    if (!/^\d{4}$/.test(year) || !/^M(0[1-9]|1[0-2])$/.test(period) || value === null || value <= 0) return [];
    return [{ date: year + '-' + period.slice(1) + '-01', value }];
  }).sort((a,b) => a.date.localeCompare(b.date));
  if (!observations.length) throw Error('BLS CPI observations missing');
  return { observations };
}
export async function fetchAndroidBlsCpi() {
  return parseAndroidBlsCpi(await getDirectSourceJson(BLS_CPI_URL));
}
export function parseAndroidCryptoFearGreed(payload: unknown) {
  const data = obj(payload).data;
  if (!Array.isArray(data)) throw Error('Crypto sentiment unavailable');
  const rows = data.map(obj).flatMap(r => {
    const value = num(r.value), timestamp = num(r.timestamp), label = str(r.value_classification);
    if (value === null || value < 0 || value > 100 || timestamp === null || timestamp <= 0 || timestamp * 1000 > Date.now() || !label) return [];
    return [{ value, label, date: new Date(timestamp * 1000).toISOString().slice(0,10), timestamp }];
  }).sort((a,b) => b.timestamp-a.timestamp);
  if (!rows.length) throw Error('No valid crypto sentiment observation');
  return rows;
}
export async function fetchAndroidCryptoFearGreed() {
  return parseAndroidCryptoFearGreed(await getDirectSourceJson(CRYPTO_FEAR_GREED_URL));
}

export function parseAndroidBlsCalendar(ics: string, from: string, to: string) {
  if (!ics.includes('BEGIN:VCALENDAR')) throw Error('Invalid BLS calendar');
  const events = ics.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1).flatMap(block => {
    const start = /^DTSTART(?:;[^:\r\n]+)?:([0-9]{8})/m.exec(block)?.[1];
    const summary = /^SUMMARY:([^\r\n]+)/m.exec(block)?.[1];
    if (!start || !summary || /^STATUS:CANCELLED/m.test(block)) return [];
    const day = start.slice(0,4)+'-'+start.slice(4,6)+'-'+start.slice(6,8);
    if (!date(day) || day<from || day>to) return [];
    return [{ date:day, event:summary.replace(/\\([,;\\])/g,'$1').replace(/\\n/gi,' '),
      country:'US', impact:'', actual:'', estimate:'', previous:'', unit:'' }];
  });
  return events.sort((a,b)=>a.date.localeCompare(b.date));
}
export async function fetchAndroidBlsCalendar(from:string,to:string) {
  return parseAndroidBlsCalendar(await getDirectSourceText(BLS_CALENDAR_URL),from,to);
}
export function parseAndroidBigMac(csv: string) {
  if (!csv.startsWith('date,iso_a3,currency_code,name,local_price,dollar_ex,dollar_price,')) throw Error('Invalid Big Mac dataset');
  const rows = csv.split(/\r?\n/).slice(1).flatMap(line => {
    const m = /^(\d{4}-\d{2}-\d{2}),([A-Z]{3}),[A-Z]{3},(?:"((?:[^"]|"")*)"|([^,]*)),[^,]*,[^,]*,([^,]*),/.exec(line);
    if(!m) return [];
    const usdPrice=num(m[5]);
    return date(m[1]) && usdPrice!==null && usdPrice>0 ? [{date:m[1]!,code:m[2]!,name:(m[3]??m[4]??'').replace(/""/g,'"'),usdPrice}] : [];
  });
  const asOf=rows.reduce((a,r)=>r.date>a?r.date:a,'');
  if(!asOf) throw Error('No Big Mac price data');
  return {asOf,rows:rows.filter(r=>r.date===asOf).sort((a,b)=>b.usdPrice-a.usdPrice)};
}
export async function fetchAndroidBigMac() {
  return parseAndroidBigMac(await getDirectSourceText(BIG_MAC_DATA_URL));
}
export function parseAndroidCrudeStocks(html:string) {
  // EIA historical page: stocks excluding SPR, in thousands of barrels.
  if(!html.includes('Ending Stocks excluding SPR of Crude Oil') || !html.includes('Thousand Barrels')) throw Error('Unexpected EIA stock series');
  const rows = [...html.matchAll(/<tr>\s*<td class='B6'>&nbsp;&nbsp;(\d{4})-[A-Za-z]+<\/td>([\s\S]*?)<\/tr>/g)].flatMap(m=>
    [...m[2]!.matchAll(/<td class='B5'>(\d{2})\/(\d{2})&nbsp;<\/td>\s*<td class='B3'>([\d,]+)&nbsp;/g)].flatMap(r=>{
      const period=m[1]+'-'+r[1]+'-'+r[2], value=num(r[3]!.replace(/,/g,''));
      return date(period) && value!==null && value>=0 ? [{period,stocksMb:value/1000}]:[];
    }));
  if(!rows.length) throw Error('No EIA crude inventory observations');
  return rows.sort((a,b)=>b.period.localeCompare(a.period)).slice(0,26);
}
export async function fetchAndroidCrudeStocks() {
  return parseAndroidCrudeStocks(await getDirectSourceText(EIA_CRUDE_STOCKS_URL));
}

const COT_TARGETS = [
  ['13874A','ES','S&P 500 E-Mini'], ['209742','NQ','Nasdaq 100 E-Mini'],
  ['043602','ZN','10-Year T-Note'], ['042601','ZT','2-Year T-Note'],
  ['099741','EC','Euro FX'], ['097741','JY','Japanese Yen'],
  ['088691','GC','Gold'], ['084691','SI','Silver'], ['067651','CL','WTI crude'],
] as const;

export function parseAndroidCot(financial: unknown, commodities: unknown) {
  const result = COT_TARGETS.flatMap(([contract,code,name],i) => {
    const financialReport=i<6;
    const source=financialReport?financial:commodities;
    if(!Array.isArray(source)) return [];
    for(const row of source.map(obj).filter(r=>r.cftc_contract_market_code===contract && r.futonly_or_combined==='Combined')
      .sort((a,b)=>str(b.report_date_as_yyyy_mm_dd).localeCompare(str(a.report_date_as_yyyy_mm_dd)))) {
      const reportDate=date(str(row.report_date_as_yyyy_mm_dd).slice(0,10));
      const position=(key:string)=>{const v=num(row[key]);return v!==null&&v>=0&&Number.isInteger(v)?v:null;};
      const long=position(financialReport?'asset_mgr_positions_long':'m_money_positions_long_all');
      const short=position(financialReport?'asset_mgr_positions_short':'m_money_positions_short_all');
      if(!reportDate||long===null||short===null||long+short===0) continue;
      const ll=financialReport?position('lev_money_positions_long'):null, ls=financialReport?position('lev_money_positions_short'):null;
      const sl=position('nonrept_positions_long_all'), ss=position('nonrept_positions_short_all');
      return [{name,code,reportDate,assetManagerLong:String(long),assetManagerShort:String(short),
        leveragedFundsLong:String(ll??0),leveragedFundsShort:String(ls??0),leveragedFundsAvailable:ll!==null&&ls!==null&&ll+ls>0,
        reportType:financialReport?'financial':'disaggregated',smallTraderLong:String(sl??0),smallTraderShort:String(ss??0),
        smallTraderAvailable:sl!==null&&ss!==null&&sl+ss>0,dealerLong:'',dealerShort:'',netPct:100*(long-short)/(long+short)}];
    }
    return [];
  });
  if(!result.length) throw Error('No valid CFTC positioning reports');
  return result;
}
export async function fetchAndroidCot(){
  const [f,c]=await Promise.allSettled([getDirectSourceJson(CFTC_FINANCIAL_URL),getDirectSourceJson(CFTC_COMMODITY_URL)]);
  return parseAndroidCot(f.status==='fulfilled'?f.value:null,c.status==='fulfilled'?c.value:null);
}
