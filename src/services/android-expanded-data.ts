/** Independent Android market and public-record adapters. Public reads only. */
import type { CryptoData } from '@/types';
import type { FxEurSpotRow } from './economic/fx-rates';
import type { SecurityAdvisory } from './security-advisories';
import { COINBASE_PRODUCTS, BOC_FX_URL, ECB_FX_URL, US_DEBT_URL, CISA_KEV_URL,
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
export function parseEcbReferenceRates(xml:string):{asOf:string;rows:FxEurSpotRow[]} {
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  if(doc.querySelector('parsererror'))throw Error('Invalid ECB XML');
  const groups=Array.from(doc.getElementsByTagNameNS('*','Cube')).filter(x=>date(x.getAttribute('time')));
  const day=groups.sort((a,b)=>String(b.getAttribute('time')).localeCompare(String(a.getAttribute('time'))))[0];
  if(!day)throw Error('ECB date missing');
  const rows=Array.from(day.children).flatMap(el=>{
    const currency=el.getAttribute('currency')??'',rate=num(el.getAttribute('rate'));
    return /^[A-Z]{3}$/.test(currency)&&rate!==null&&rate>0?[{currency,rate,change1d:null}]:[];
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
