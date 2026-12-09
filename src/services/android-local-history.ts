import type { NewsItem } from '@/types';
import { ANDROID_NEWS_FEEDS, isAndroidIndependent } from '@/config/android-news-feeds';
import { getPersistentCache, setPersistentCache } from './persistent-cache';
import { headlineRecord, mergeLocalHistory, keywordMatches, type LocalHeadline } from './android-local-analysis';

const PREFIX='android-local-news-v1:';
const KEYWORDS='wm-android-local-keywords-v1';
const ALERTS='android-local-alerts-v1';
const categories=Object.keys(ANDROID_NEWS_FEEDS);
const queues=new Map<string,Promise<void>>();
let alertsQueue=Promise.resolve();

export function localKeywords(): string[] {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(KEYWORDS)??'[]');
    return Array.isArray(value)?value.filter((v):v is string=>typeof v==='string').slice(0,20):[];
  }catch{return [];}
}
export function saveLocalKeywords(value:string): string[] {
  const words=[...new Set(value.split(/[,\n]/).map(v=>v.trim().slice(0,100)).filter(Boolean))].slice(0,20);
  localStorage.setItem(KEYWORDS,JSON.stringify(words));return words;
}
export async function readLocalAlerts(): Promise<LocalHeadline[]> {
  return (await getPersistentCache<LocalHeadline[]>(ALERTS))?.data??[];
}
export function archiveAndroidHeadlines(category:string, items:readonly NewsItem[]): void {
  if(!isAndroidIndependent()||!categories.includes(category)||!items.length)return;
  const now=Date.now();
  const incoming=items.flatMap(item=>{const row=headlineRecord(category,item,now);return row?[row]:[];});
  const task=(queues.get(category)??Promise.resolve()).catch(()=>{}).then(async()=>{
    const cache=await getPersistentCache<LocalHeadline[]>(PREFIX+category);
    const earlier=cache?.data??[];
    const known=new Set(earlier.map(row=>row.link));
    const merged=mergeLocalHistory(earlier,incoming,now);
    await setPersistentCache(PREFIX+category,merged,now);
    const terms=localKeywords();
    // The first successful capture in each category is a baseline, not a mass alert.
    const matches=cache?incoming.filter(row=>!known.has(row.link)&&terms.some(term=>keywordMatches(row,term))):[];
    if(!matches.length)return;
    alertsQueue=alertsQueue.catch(()=>{}).then(async()=>{
      const previous=await readLocalAlerts();
      const dedup=new Map(previous.map(row=>[row.link,row]));
      const fresh=matches.filter(row=>!dedup.has(row.link));
      for(const row of fresh)dedup.set(row.link,row);
      await setPersistentCache(ALERTS,[...dedup.values()].sort((a,b)=>b.seenAt-a.seenAt).slice(0,200));
      if(fresh.length)window.dispatchEvent(new CustomEvent('wm-android-local-alert',{detail:fresh.length}));
    });
    await alertsQueue;
  }).catch(error=>console.warn('[local history] Unable to archive headlines',error));
  queues.set(category,task);
  void task.finally(()=>{if(queues.get(category)===task)queues.delete(category);});
}
export async function readLocalHistory():Promise<LocalHeadline[]> {
  await Promise.all([...queues.values()]);
  const now=Date.now();
  const results=await Promise.all(categories.map(async category=>mergeLocalHistory(
    (await getPersistentCache<LocalHeadline[]>(PREFIX+category))?.data??[],[],now)));
  return results.flat().sort((a,b)=>b.seenAt-a.seenAt);
}
