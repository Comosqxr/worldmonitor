import { expandedProbes } from './android-expanded-data';
import {
  ANDROID_NEWS_FEEDS, EONET_URL, NWS_URL, USGS_URL, getDirectSourceJson,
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

export const probes: Probe[] = [
  ...Object.values(ANDROID_NEWS_FEEDS).flat().map(feed=>({
    label:feed.name,
    async load(){
      const items=parseAndroidRss(await getDirectSourceText(feed.url),feed.name);
      return {count:items.length,examples:items.slice(0,3).map(item=>item.title)};
    },
  })),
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

export function installAndroidSourceDiagnostics():void {
  if(!isAndroidIndependent()||typeof document==='undefined')return;
  const mount=()=>{
    if(document.getElementById('android-direct-feed-button'))return;
    const style=document.createElement('style');
    style.textContent=`
      #android-direct-feed-button{position:fixed;right:12px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483000;border:1px solid #61c6ad;background:#122b31;color:#e2fff7;border-radius:10px;padding:10px 14px;font:600 13px system-ui;box-shadow:0 3px 16px #0007}
      #android-direct-feed-dialog{box-sizing:border-box;width:min(94vw,520px);max-height:85vh;overflow:auto;border:1px solid #47776f;border-radius:14px;background:#102329;color:#eaf5f3;padding:16px;font:14px/1.45 system-ui;z-index:2147483001}
      #android-direct-feed-dialog::backdrop{background:#000b}
      #android-direct-feed-dialog h2{margin:0 0 8px;font-size:19px}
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
    const note=document.createElement('p');
    note.textContent='Checks real public sources using your device. Prices and observations carry provider-specific delays; responses may be cached for up to an hour. US weather only. Sources not listed here may require a separate licensed feed or backend.';
    const check=document.createElement('button');
    check.type='button';check.textContent='Check feeds';
    const close=document.createElement('button');
    close.type='button';close.textContent='Close';
    const results=document.createElement('div');
    results.setAttribute('aria-live','polite');
    dialog.append(heading,note,check,close,results);
    document.body.append(launcher,dialog);
    let running=false;
    const run=async()=>{
      if(running)return;
      running=true;check.disabled=true;results.replaceChildren();
      try{
        await Promise.all(probes.map(async probe=>{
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
