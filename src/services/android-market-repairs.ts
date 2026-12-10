/** Independent observations, never substitutes for unavailable proprietary analytics. */
import { OFAC_ACTIONS_URL, WB_TRADE_URL, EIA_GASOLINE_URL, EIA_DIESEL_URL, GULF_GDP_URL, ANDROID_COMMODITY_QUOTES, getDirectSourceText, getDirectSourceJson } from './android-direct-sources';
import { parseWorldBankSample, parseAndroidQuote, fetchAndroidCot, fetchAndroidCrypto, fetchAndroidCryptoFearGreed, fetchAndroidFred } from './android-expanded-data';
import { escapeHtml, unsafeRawHtml } from '@/utils/sanitize';

export function parseEiaRetailFuel(html: string, kind: 'gasoline' | 'diesel') {
  const title = kind === 'gasoline' ? 'Regular All Formulations Retail Gasoline Prices' : 'No 2 Diesel Retail Prices';
  if (!html.includes(title) || !html.includes('Dollars per Gallon')) throw Error('Unexpected fuel series');
  const rows = [...html.matchAll(/<tr>\s*<td class='B6'>&nbsp;&nbsp;(\d{4})-[A-Za-z]+<\/td>([\s\S]*?)<\/tr>/g)].flatMap(m =>
    [...m[2]!.matchAll(/<td class='B5'>(\d{2})\/(\d{2})&nbsp;<\/td>\s*<td class='B3'>(\d+\.\d+)&nbsp;/g)].flatMap(r => {
      const date = m[1]+'-'+r[1]+'-'+r[2], usdPerGallon = Number(r[3]);
      return Number.isFinite(Date.parse(date)) && usdPerGallon > 0 ? [{date, usdPerGallon}] : [];
    }));
  const row = rows.sort((a,b)=>b.date.localeCompare(a.date))[0];
  if (!row) throw Error('No fuel observations');
  return row;
}
const money=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const pct=(n:number)=>(n>=0?'+':'')+n.toFixed(2)+'%';
const fulfilled=<T>(r:PromiseSettledResult<T>):T|undefined=>r.status==='fulfilled'?r.value:undefined;
export type IndependentReport={source:string;rows:string[];limitations:string};
export function renderIndependentReport(report:IndependentReport) {
  if(!report.rows.length) throw Error('No public observations returned');
  return unsafeRawHtml('<div class="economic-panel-content"><p>'+escapeHtml(report.source)+'</p>'+
    report.rows.map(r=>'<div class="market-item"><span class="market-name">'+escapeHtml(r)+'</span></div>').join('')+
    '<p class="market-symbol">Partial coverage: '+escapeHtml(report.limitations)+'</p></div>', 'escaped independent report');
}
export async function getFuelReport():Promise<IndependentReport>{
  const reads=await Promise.allSettled(([['gasoline',EIA_GASOLINE_URL],['diesel',EIA_DIESEL_URL]] as const).map(async ([kind,url])=>{
    const r=parseEiaRetailFuel(await getDirectSourceText(url),kind);
    return kind+': $'+r.usdPerGallon.toFixed(3)+'/US gallon · $'+(r.usdPerGallon/3.785411784).toFixed(3)+'/L · '+r.date;
  }));
  return {source:'US EIA weekly US national retail prices',rows:reads.flatMap(r=>r.status==='fulfilled'?[r.value]:[]),limitations:'US only; no global comparison or shortage assessment.'};
}
export async function getGulfReport():Promise<IndependentReport>{
  const r=parseWorldBankSample(await getDirectSourceJson(GULF_GDP_URL));
  return {source:'World Bank — Gulf annual real GDP growth',rows:r.examples,limitations:'Annual economic observations, not live Gulf equity or currency quotes.'};
}
export async function getGoldReport():Promise<IndependentReport>{
  const [q,c]=await Promise.allSettled([
    Promise.allSettled(ANDROID_COMMODITY_QUOTES.filter(x=>['GC=F','SI=F'].includes(x.symbol)).map(async ({url,...meta})=>parseAndroidQuote(await getDirectSourceJson(url),meta))),
    fetchAndroidCot()]);
  const rows=(fulfilled(q)??[]).flatMap(r=>r.status==='fulfilled'&&r.value.price!==null?[r.value.name+' futures: $'+money(r.value.price)+' · '+(r.value.change===null?'change unavailable':pct(r.value.change))+' · '+new Date(r.value.priceAt!).toISOString().slice(0,10)]:[]);
  const gold=fulfilled(c)?.find(x=>x.code==='GC');
  if(gold) rows.push('CFTC gold managed-money net / gross: '+pct(gold.netPct)+' · '+gold.reportDate);
  return {source:'Yahoo Finance daily futures observations · CFTC weekly positions',rows,limitations:'No spot fixing, ETF flows, central-bank purchases or proprietary gold score.'};
}
export async function getLiquidityReport():Promise<IndependentReport>{
  const c=await fetchAndroidCot();
  return {source:'CFTC combined futures and options positioning',rows:c.map(r=>r.name+': '+pct(r.netPct)+' net / gross · '+r.reportDate),limitations:'Weekly positioning snapshot, not measured capital flows or week-over-week shifts.'};
}
export async function getMacroSignalReport():Promise<IndependentReport>{
  const [crypto,sentiment,macro]=await Promise.allSettled([fetchAndroidCrypto(),fetchAndroidCryptoFearGreed(),fetchAndroidFred('macro')]);
  const btc=fulfilled(crypto)?.find(x=>x.symbol==='BTC'), fear=fulfilled(sentiment)?.[0], series=fulfilled(macro)?.results;
  const rows:string[]=[];
  if(btc) rows.push('Coinbase BTC/USD: $'+money(btc.price)+' · 24h change '+pct(btc.change));
  if(fear) rows.push('Alternative.me crypto sentiment: '+fear.value+'/100 · '+fear.label+' · '+fear.date);
  for(const [id,label,unit] of [['FEDFUNDS','US federal funds rate','%'],['VIXCLS','VIX close',''],['STLFSI4','St Louis financial stress index','']] as const){
    const points=series?.[id]?.observations; const r=points?.[points.length-1];if(r)rows.push(label+': '+money(r.value)+unit+' · '+r.date);
  }
  return {source:'Coinbase · Alternative.me · Federal Reserve FRED',rows,limitations:'Independent observed indicators only; no composite trading verdict, hash rate or ETF-flow signal.'};
}
export async function getPublicStressReport():Promise<IndependentReport>{
  const {results}=await fetchAndroidFred('macro');
  const rows:string[]=[];
  for(const [id,label] of [['STLFSI4','St Louis Fed financial stress index'],['VIXCLS','VIX close'],['BAMLH0A0HYM2','US high-yield spread (%)'],['ICSA','Initial jobless claims']] as const){
    const points=results[id]?.observations, r=points?.[points.length-1];if(r)rows.push(label+': '+money(r.value)+' · '+r.date);
  }
  return {source:'Federal Reserve FRED public observations',rows,limitations:'No World Monitor composite or metropolitan stress score.'};
}

export function parseOfacActions(html:string) {
  const doc=new DOMParser().parseFromString(html,'text/html');
  const items=Array.from(doc.querySelectorAll('.views-row a[href^="/recent-actions/"]')).flatMap(a=>{
    const id=/^\/recent-actions\/(\d{4})(\d{2})(\d{2})$/.exec(a.getAttribute('href')??'');
    const title=a.textContent?.trim();
    return id&&title?[{date:id[1]+'-'+id[2]+'-'+id[3],title,url: 'https://ofac.treasury.gov'+a.getAttribute('href')}]:[];
  });
  if(!items.length)throw Error('OFAC recent actions unavailable');
  return items;
}
export async function getOfacActions(){return parseOfacActions(await getDirectSourceText(OFAC_ACTIONS_URL));}
export async function getTradeReport():Promise<IndependentReport>{
  const r=parseWorldBankSample(await getDirectSourceJson(WB_TRADE_URL));
  return {source:'World Bank — goods and services trade as % of GDP',rows:r.examples,limitations:'Annual trade exposure only; no current transit, freight rates or corridor activity.'};
}
