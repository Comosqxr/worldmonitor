import { FREE_MAX_SOURCES } from '../config/panels';
import { expandedProbes } from './android-expanded-data';
import {
  ANDROID_NEWS_FEEDS, androidDirectNewsNames, EONET_URL, NWS_URL, USGS_URL, getDirectSourceJson,
  getDirectSourceText, isAndroidIndependent, parseAndroidRss,
} from './android-direct-sources';

type Sample = { count: number; examples: string[] };
type Probe = { label: string; load: () => Promise<Sample> };
function jsonRows(payload: unknown, key: string): Record<string,unknown>[] {
  if(!payload || typeof payload!=='object') throw new Error('Invalid JSON response');
  const rows=(payload as Record<string,unknown>)[key];
  if(!Array.isArray(rows)) throw new Error('Missing '+key+' array');
  return rows.filter((row):row is Record<string,unknown>=>!!row&&typeof row==='object');
}
function stringValue(value: unknown): string {
  return typeof value==='string' ? value.slice(0,300) : '';
}

function newsProbes(): Probe[] {
  const disabled = getDisabledSources?.();
  const enabled = new Set([...androidDirectNewsNames()].filter(name => !disabled?.has(name)).slice(0, FREE_MAX_SOURCES));
  const unique = new Map(Object.values(ANDROID_NEWS_FEEDS).flat().filter(f=>enabled.has(f.name)).map(f=>[f.name,f]));
  return [...unique.values()].map(feed=>({
    label:feed.name,
    async load(){
      const items=parseAndroidRss(await getDirectSourceText(feed.url),feed.name,feed.lang,feed.url);
      return {count:items.length,examples:items.slice(0,3).map(item=>item.title)};
    },
  }));
}
const probes: Probe[] = [
  ...expandedProbes,
  {label:'USGS - global earthquakes (M4.5+, seven days)',async load(){
    const rows=jsonRows(await getDirectSourceJson(USGS_URL),'features');
    return {count:rows.length,examples:rows.slice(0,3).map(row=>{
      const p=row.properties as Record<string,unknown>|undefined;
      return 'M '+String(p?.mag??'?')+' - '+stringValue(p?.place);
    })};
  }},
  {label:'NASA EONET - open natural events',async load(){
    const rows=jsonRows(await getDirectSourceJson(EONET_URL),'events');
    return {count:rows.length,examples:rows.slice(0,3).map(row=>stringValue(row.title))};
  }},
  {label:'US National Weather Service - active US alerts',async load(){
    const rows=jsonRows(await getDirectSourceJson(NWS_URL),'features');
    return {count:rows.length,examples:rows.slice(0,3).map(row=>{
      const p=row.properties as Record<string,unknown>|undefined;
      return stringValue(p?.headline)||stringValue(p?.event);
    })};
  }},
];

let getDisabledSources: (()=>ReadonlySet<string>)|null=null;
let refreshNews:(()=>Promise<void>)|null=null;
export function bindAndroidNewsRefresh(handler:()=>Promise<void>,signal:AbortSignal,disabled:()=>ReadonlySet<string>):void{
  refreshNews=handler;getDisabledSources=disabled;
  signal.addEventListener('abort',()=>{if(refreshNews===handler){refreshNews=null;getDisabledSources=null;}},{once:true});
}

export function installAndroidSourceDiagnostics():void {
  if(!isAndroidIndependent()||typeof document==='undefined')return;
  const mount=()=>{
    if(document.getElementById('android-direct-feed-button'))return;
    const style=document.createElement('style');
    style.textContent=`
      #android-direct-feed-button{position:fixed;right:12px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483000;border:1px solid #61c6ad;background:#122b31;color:#e2fff7;border-radius:10px;padding:10px 14px;font:600 13px system-ui;box-shadow:0 3px 16px #0007}
      #android-direct-feed-dialog{box-sizing:border-box;width:min(94vw,520px);max-height:85vh;overflow:auto;border:1px solid #47776f;border-radius:14px;background:#102329;color:#eaf5f3;padding:16px;font:14px/1.45 system-ui;z-index:2147483001}
      #android-direct-feed-dialog::backdrop{background:#000b}
      #android-direct-feed-dialog h2{margin:0;font-size:19px}
      #android-direct-feed-header{position:sticky;top:-16px;z-index:2;background:#102329;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 0;margin:-12px 0 8px}
      #android-direct-feed-header button{flex-shrink:0;margin:0;min-height:44px}
      #android-direct-feed-dialog p{margin:6px 0 12px;color:#b4c9c7}
      #android-direct-feed-dialog button{border:1px solid #47776f;border-radius:7px;background:#1b4044;color:#fff;padding:8px 12px;margin:0 8px 6px 0;font:600 13px system-ui}
      #android-direct-feed-dialog section{border-top:1px solid #365451;padding:11px 0;overflow-wrap:anywhere}
      #android-direct-feed-dialog ul{margin:6px 0;padding-left:20px;color:#d0e0de}
      #android-direct-feed-dialog small{display:block;margin-top:4px;color:#b4c9c7}
    `;
    document.head.append(style);
    const launcher=document.createElement('button');
    launcher.id='android-direct-feed-button';launcher.type='button';launcher.textContent='Direct feeds';
    launcher.setAttribute('aria-haspopup','dialog');
    const dialog=document.createElement('dialog');
    dialog.id='android-direct-feed-dialog';
    dialog.setAttribute('aria-labelledby','android-direct-feed-heading');
    const heading=document.createElement('h2');
    heading.id='android-direct-feed-heading';heading.textContent='Independent live feeds';
    const build=document.createElement('p');
    build.textContent='Installed source: '+(document.querySelector<HTMLMetaElement>('meta[name="wm-android-build"]')?.content??'not embedded (older build)')+' · '+location.hostname;
    const note=document.createElement('p');
    note.textContent='Diagnostics checks a sample of up to 80 enabled public news sources (not the dashboard source limit) and other public data using your device. Prices and observations carry provider-specific delays; responses may be cached for up to an hour. US weather only. Adding a panel from More does not install its data provider. Other original panels may still require a separate licensed feed or backend.';
    const check=document.createElement('button');
    check.type='button';check.textContent='Check feeds';
    const refresh=document.createElement('button');
    refresh.id='android-refresh-news';refresh.type='button';refresh.textContent='Refresh dashboard news';
    const refreshStatus=document.createElement('p');
    refreshStatus.id='android-refresh-news-status';refreshStatus.setAttribute('role','status');
    refreshStatus.textContent='News refreshes every five minutes while open. Manual refresh respects a one-minute cooldown and provider rate limits. A new check may return the same headlines.';
    refresh.addEventListener('click',async()=>{
      if(!refreshNews){refreshStatus.textContent='Dashboard is still starting. Try again shortly.';return;}
      refresh.disabled=true;refreshStatus.dataset.state='running';
      refreshStatus.textContent='Checking publishers and updating news panels...';
      try{
        await refreshNews();
        const panels=Array.from(document.querySelectorAll<HTMLElement>('[data-android-news-category]'));
        const loaded=panels.filter(p=>p.dataset.androidNewsStatus==='loaded').length;
        const stale=panels.filter(p=>p.dataset.androidNewsStatus==='stale').length;
        const fetched=panels.map(p=>Number(p.dataset.androidNewsFetchedAt||0)).filter(n=>n>0);
        const oldest=fetched.length?new Date(Math.min(...fetched)).toLocaleTimeString():'not available';
        refreshStatus.textContent='Check finished: '+loaded+' mounted news panels returned articles; '+stale+' stale. Oldest successful response: '+oldest+'. Scroll to other enabled panels to view them. Publishers may not have posted new articles.';
        refreshStatus.dataset.state='complete';
      }catch(e){refreshStatus.textContent='News refresh failed: '+(e instanceof Error?e.message:String(e));refreshStatus.dataset.state='failed';}
      finally{refresh.disabled=false;}
    });
    const close=document.createElement('button');
    close.type='button';close.textContent='Close';close.id='android-direct-feed-close';close.setAttribute('aria-label','Close direct feeds');
    const header=document.createElement('div');header.id='android-direct-feed-header';header.append(heading,close);
    const results=document.createElement('div');
    results.setAttribute('aria-live','polite');
    const localTools=document.createElement('button');
    localTools.type='button';localTools.textContent='Independent analysis tools';
    localTools.addEventListener('click',()=>{void import('./android-local-tools').then(m=>{dialog.close();m.openAndroidLocalTools();}).catch(e=>{refreshStatus.textContent='Tools unavailable: '+String(e);});});
    window.addEventListener('wm-android-local-alert',()=>{
      launcher.textContent='Direct feeds • new alert';
      localTools.textContent='Independent analysis tools • new alert';
    });
    dialog.append(header,build,localTools,refresh,refreshStatus,note,check,results);
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    document.body.append(launcher,dialog);
    let running=false;
    const run=async()=>{
      if(running)return;
      running=true;check.disabled=true;results.replaceChildren();
      try{
        await Promise.all([...newsProbes(),...probes].map(async probe=>{
          const card=document.createElement('section');
          const name=document.createElement('strong');name.textContent=probe.label;
          const status=document.createElement('small');status.textContent='Checking...';
          card.append(name,status);results.append(card);
          try{
            const sample=await probe.load();
            status.textContent=sample.count?'Responded successfully - '+sample.count+' records':'Responded - no usable records';
            status.style.color='#7edbb9';
            if(sample.examples.length){
              const list=document.createElement('ul');
              for(const example of sample.examples){if(!example)continue;const li=document.createElement('li');li.textContent=example;list.append(li);}
              card.append(list);
            }
          }catch(error){
            status.textContent='Unavailable - '+(error instanceof Error?error.message:error&&typeof error==='object'&&'message' in error?String(error.message):String(error));
            status.style.color='#ffb4a0';
          }
        }));
      }finally{running=false;check.disabled=false;}
    };
    launcher.addEventListener('click',()=>{
      if(!dialog.open)dialog.showModal();
      if(!results.childElementCount)void run();
    });
    check.addEventListener('click',()=>void run());
    close.addEventListener('click',()=>dialog.close());
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
}
