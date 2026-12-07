// Inspect the installed Android WebView via its debug-only DevTools endpoint.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const pkg='org.wmcommunity.android.independent';
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:15000}).trim();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try{
  adb('shell','am','start','-n',pkg+'/.MainActivity');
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
    const n=++id;
    const reply=await Promise.race([
      new Promise(resolve=>{pending.set(n,resolve);ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));}),
      delay(15000).then(()=>{throw Error('WebView evaluation timeout');})
    ]);
    if(reply.error||reply.result?.exceptionDetails)throw Error(JSON.stringify(reply.error??reply.result.exceptionDetails));
    return reply.result.result.value;
  }
  const expected=['politics','us','europe','middleeast','africa','latam','asia'];
  let state;
  for(let i=0;i<75;i++){
    state=await evaluate(`JSON.stringify({
      origin:location.origin,
      bridge:typeof window.Capacitor?.nativePromise,
      livePanel:!!document.querySelector('[data-panel="live-news"]'),
      news:Array.from(document.querySelectorAll('[data-android-news-category]')).map(p=>({
        category:p.dataset.androidNewsCategory,count:Number(p.dataset.androidNewsCount),status:p.dataset.androidNewsStatus,
        rendered:p.querySelectorAll('.item[data-news-id]:not(.item-render-error)').length,
        text:p.innerText.slice(0,150)
      }))
    })`).then(JSON.parse);
    console.log(JSON.stringify(state));
    if(expected.every(category=>state.news.some(p=>p.category===category&&p.status==='loaded'&&p.count>0&&p.rendered>0))&&state.livePanel)break;
    if(i%5===0)await evaluate(`(()=>{const panels=Array.from(document.querySelectorAll('[data-panel]'));if(panels.length)panels[(Math.floor(${i}/5)*4)%panels.length].scrollIntoView();return true;})()`);
    await delay(2000);
  }
  for(const category of expected)assert(state.news.some(p=>p.category===category&&p.status==='loaded'&&p.rendered>0),'No rendered Android headlines for '+category);
  assert(state.livePanel,'Live News panel is missing from Android layout');
  console.log('Android installed-app smoke: all seven regional panels rendered articles; Live News panel present. Stream playback not verified.');
}finally{
  ws?.close();
  try{adb('forward','--remove','tcp:9222');}catch{}
}
