// Inspect the installed Android WebView via its debug-only DevTools endpoint.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const pkg='org.wmcommunity.android.independent';
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:15000}).trim();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try{
  adb('shell','am','start','-W','-n',pkg+'/.MainActivity');
  let target;
  for(let i=0;i<45&&!target;i++){
    try{
      const pid=adb('shell','pidof',pkg).split(/\s+/)[0];
      if(pid){
        adb('forward','tcp:9222','localabstract:webview_devtools_remote_'+pid);
        const pages=await (await fetch('http://127.0.0.1:9222/json',{signal:AbortSignal.timeout(2000)})).json();
        target=pages.find(p=>p.type==='page'&&p.url.startsWith('https://wm-local.invalid'));
      }
    }catch{}
    if(!target)await delay(2000);
  }
  assert(target,'Android WebView debug target never became available');
  ws=new WebSocket(target.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/,'ws://127.0.0.1:9222'));
  await Promise.race([new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});}),delay(15000).then(()=>{throw Error('DevTools socket timeout');})]);
  let id=0;
  const pending=new Map();
  ws.addEventListener('message',event=>{
    const msg=JSON.parse(event.data);
    if(msg.id&&pending.has(msg.id)){
      const resolve=pending.get(msg.id);pending.delete(msg.id);resolve(msg);
    }
  });
  async function evaluate(expression){
    for(let attempt=0;attempt<2;attempt++){
      const n=++id;
      let timer;
      try{
        if(ws.readyState!==WebSocket.OPEN)throw Error('WebView DevTools disconnected');
        const reply=await Promise.race([
          new Promise(resolve=>{pending.set(n,resolve);ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));}),
          new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('WebView evaluation timeout')),30000);})
        ]);
        if(reply.error||reply.result?.exceptionDetails)throw Error(JSON.stringify(reply.error??reply.result.exceptionDetails));
        return reply.result.result.value;
      }catch(e){
        if(e.message!=='WebView evaluation timeout'||attempt!==0)throw e;
        let connected=false;
        try{connected=adb('get-state')==='device';}catch{}
        if(!connected||ws.readyState!==WebSocket.OPEN)throw Error('Emulator or WebView disconnected during evaluation',{cause:e});
        console.warn('WebView busy; retrying one evaluation on connected device');
      }finally{clearTimeout(timer);pending.delete(n);}
    }
  }
  // Wait for the actual bridge before reading panels or scrolling.
  let ready=false;
  for(let i=0;i<30;i++){
    ready=await evaluate("document.readyState!=='loading' && typeof window.Capacitor?.nativePromise==='function'");
    if(ready)break;
    await delay(2000);
  }
  assert(ready,'Android WebView never initialized its native HTTP bridge');
  const expected=['politics','us','europe','middleeast','africa','latam','asia','tech','finance','science'];
  let state;
  for(let i=0;i<120;i++){
    state=await evaluate(`JSON.stringify({
      origin:location.origin,
      bridge:typeof window.Capacitor?.nativePromise,
      livePanel:!!document.querySelector('[data-panel="live-news"]:not([data-deferred-panel])'),
      news:${JSON.stringify(expected)}.map(category=>{
        const p=document.querySelector('[data-android-news-category="'+category+'"]')||document.querySelector('[data-panel="'+category+'"]');
        return {category,present:!!p,deferred:!!p?.hasAttribute('data-deferred-panel'),
          count:Number(p?.dataset.androidNewsCount||0),status:p?.dataset.androidNewsStatus||'not-loaded',
          error:p?.dataset.androidNewsError||'',
          rendered:p?.querySelectorAll('.item[data-news-id]:not(.item-render-error)').length||0,
          text:p?.innerText.slice(0,200)||''};
      })
    })`).then(JSON.parse);
    console.log(JSON.stringify(state));
    const missing=expected.filter(category=>!state.news.some(p=>p.category===category&&p.status==='loaded'&&p.count>0&&p.rendered>0));
    if(!missing.length&&state.livePanel)break;
    if(i%3===0){
      const next=missing.length?missing[Math.floor(i/3)%missing.length]:'live-news';
      await evaluate(`(()=>{const p=document.querySelector('[data-panel="'+${JSON.stringify(next)}+'"]');if(p)p.scrollIntoView({block:'center',behavior:'auto'});return !!p;})()`);
    }
    await delay(2000);
  }
  for(const category of expected)assert(state.news.some(p=>p.category===category&&p.status==='loaded'&&p.rendered>0),'No rendered Android headlines for '+category);
  assert(state.livePanel,'Live News panel is missing from Android layout');
  console.log('Android installed-app smoke: all ten configured news panels rendered articles; Live News panel present. Stream playback not verified.');
}finally{
  ws?.close();
  try{adb('forward','--remove','tcp:9222');}catch{}
}
