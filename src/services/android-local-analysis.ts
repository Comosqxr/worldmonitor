/** Independent, deterministic analysis. No paid-server requests or entitlement changes. */
import type { NewsItem } from '@/types';

export type LocalHeadline = { category: string; title: string; source: string; lang: string; link: string; publishedAt: number; seenAt: number };
export const LOCAL_HISTORY_DAYS = 90;
export const MAX_CATEGORY_HISTORY = 800;
const DAY = 86400000;
export function headlineRecord(category: string, item: NewsItem, now: number): LocalHeadline | null {
  try {
    const url = new URL(item.link);
    if (url.protocol !== 'https:' || url.username || url.password || !item.title.trim()) return null;
    return {category, title:item.title.slice(0,500),source:(item.publisher || item.source).slice(0,150),
      lang:item.lang ?? 'en',link:url.href.slice(0,2000),publishedAt:Number.isFinite(item.pubDate.getTime()) ? item.pubDate.getTime():0,seenAt:now};
  } catch { return null; }
}
export function mergeLocalHistory(old: readonly LocalHeadline[], incoming: readonly LocalHeadline[], now: number): LocalHeadline[] {
  const map = new Map<string, LocalHeadline>();
  for (const row of [...old, ...incoming]) {
    if (row.seenAt < now - LOCAL_HISTORY_DAYS * DAY) continue;
    const previous = map.get(row.link);
    if (!previous || row.seenAt < previous.seenAt) map.set(row.link,row);
  }
  return [...map.values()].sort((a,b)=>b.seenAt-a.seenAt).slice(0,MAX_CATEGORY_HISTORY);
}
export function matchLocalHeadlines(rows: readonly LocalHeadline[], query: string, category = '', days = 90, now = Date.now()): LocalHeadline[] {
  const terms = query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean).slice(0,20);
  const seen = new Set<string>();
  return rows.filter(row=>{
    const text = (row.title+' '+row.source).normalize('NFKC').toLocaleLowerCase();
    if (seen.has(row.link) || (category && row.category !== category) || row.seenAt < now-days*DAY || !terms.every(term=>text.includes(term))) return false;
    seen.add(row.link);return true;
  }).sort((a,b)=>(b.publishedAt||b.seenAt)-(a.publishedAt||a.seenAt));
}
export function localTrend(rows: readonly LocalHeadline[], now = Date.now()) {
  const counts = new Map<string,{category:string;recent:number;previous:number}>();
  for (const row of rows) {
    if (!row.publishedAt || row.publishedAt > now || row.publishedAt < now-2*DAY) continue;
    const item = counts.get(row.category) ?? {category:row.category,recent:0,previous:0};
    if (row.publishedAt >= now-DAY) item.recent++; else item.previous++;
    counts.set(row.category,item);
  }
  return [...counts.values()].sort((a,b)=>b.recent-a.recent);
}
export function keywordMatches(row: LocalHeadline, keyword: string): boolean {
  const term=keyword.trim().normalize('NFKC').toLocaleLowerCase();
  return !!term && row.title.normalize('NFKC').toLocaleLowerCase().includes(term);
}

export type PricePoint = { time:number; close:number };
export function normalizePrices(rows: readonly PricePoint[], now = Date.now()): PricePoint[] {
  const map = new Map<number, PricePoint>();
  for (const row of rows) {
    if (!Number.isFinite(row.time) || row.time <= 0 || row.time > now || !Number.isFinite(row.close) || row.close <= 0) continue;
    map.set(row.time,row);
  }
  return [...map.values()].sort((a,b)=>a.time-b.time).slice(-366);
}
export function parseYahooPrices(payload: unknown, now = Date.now()): PricePoint[] {
  const data = payload as { chart?: { result?: Array<{ timestamp?: unknown[]; indicators?: { quote?: Array<{ close?: unknown[] }>; adjclose?: Array<{ adjclose?: unknown[] }> } }> } };
  const result = data?.chart?.result?.[0];
  const adjusted = result?.indicators?.adjclose?.[0]?.adjclose;
  const closes = adjusted?.some(c=>typeof c==='number') ? adjusted : result?.indicators?.quote?.[0]?.close;
  if (!result?.timestamp || !closes) throw new Error('No price history returned');
  return normalizePrices(result.timestamp.flatMap((t,i)=>typeof t==='number'&&typeof closes[i]==='number'?[{time:t*1000,close:closes[i] as number}]:[]),now);
}
export function parseCoinbasePrices(payload: unknown, now = Date.now()): PricePoint[] {
  if (!Array.isArray(payload)) throw new Error('No candle history returned');
  return normalizePrices(payload.flatMap(row=>Array.isArray(row)&&typeof row[0]==='number'&&typeof row[4]==='number' ? [{time:row[0]*1000,close:row[4]}] : []),now);
}
/** Simple CSV import for independently obtained daily closes; never executes content. */
export function parsePriceCsv(text: string, now = Date.now()): PricePoint[] {
  if (text.length > 1_000_000) throw new Error('CSV exceeds 1 MB');
  const lines = text.trim().split(/\r?\n/);
  const header = lines.shift()?.toLowerCase().split(',').map(s=>s.trim());
  const date = header?.indexOf('date') ?? -1, close = header?.indexOf('close') ?? -1;
  if (date < 0 || close < 0) throw new Error('Use CSV with Date and Close columns');
  return normalizePrices(lines.flatMap(line=>{
    const cells=line.split(',');const t=Date.parse(cells[date]??'');const c=Number(cells[close]);
    return [{time:t,close:c}];
  }),now);
}
/** Signal at prior close; return on the subsequent close. No future-data lookahead. */
export function backtestMovingAverage(input: readonly PricePoint[], window = 20, feeBps = 10) {
  const rows = normalizePrices(input);
  if (!Number.isInteger(window) || window<2 || rows.length<=window || !Number.isFinite(feeBps) || feeBps<0 || feeBps>100) throw new Error('Insufficient history or invalid strategy settings');
  let value=1, peak=1, maxDrawdown=0, position=false, trades=0;
  const baselineStart=rows[window-1]!.close;
  for (let i=window;i<rows.length;i++) {
    const prev=rows[i-1]!.close;
    const avg=rows.slice(i-window,i).reduce((sum,p)=>sum+p.close,0)/window;
    const nextPosition=prev>avg;
    if(nextPosition!==position){value*=1-feeBps/10000;trades++;}
    if(nextPosition)value*=rows[i]!.close/prev;
    position=nextPosition;peak=Math.max(peak,value);maxDrawdown=Math.max(maxDrawdown,1-value/peak);
  }
  if(position){value*=1-feeBps/10000;trades++;maxDrawdown=Math.max(maxDrawdown,1-value/peak);}
  return {strategyReturn:(value-1)*100, buyHoldReturn:(rows[rows.length-1]!.close/baselineStart-1)*100,
    maxDrawdown:maxDrawdown*100,trades,observations:rows.length-window+1,start:rows[window-1]!.time,end:rows[rows.length-1]!.time};
}
