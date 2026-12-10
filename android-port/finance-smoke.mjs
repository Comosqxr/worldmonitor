import { selectFinanceTab, readFinanceTab } from './finance-smoke-tabs.mjs';
// Inspect the installed Android WebView via its debug-only DevTools endpoint.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import { classifyFinancePanel } from './finance-smoke-status.mjs';
const pkg='org.wmcommunity.android.independent';
const adb=(...args)=>execFileSync('adb',[...(process.env.ANDROID_SERIAL?['-s',process.env.ANDROID_SERIAL]:[]),...args],{encoding:'utf8',timeout:15000}).trim();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try{
  adb('shell','am','start','-W','-n',pkg+'/.MainActivity');
  let target;
  for(let i=0;i<45&&!target;i++){
    try{
      const pid=adb('shell','pidof',pkg).split(/\s+/)[0];
      if(pid){
        adb('forward','tcp:9223','localabstract:webview_devtools_remote_'+pid);
        const pages=await (await fetch('http://127.0.0.1:9223/json',{signal:AbortSignal.timeout(2000)})).json();
        target=pages.find(p=>p.type==='page'&&p.url.startsWith('https://wm-local.invalid'));
      }
    }catch{}
    if(!target)await delay(2000);
  }
  assert(target,'Android WebView debug target never became available');
  ws=new WebSocket(target.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/,'ws://127.0.0.1:9223'));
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
  const ids=['markets','crypto','fx','heatmap','macro-signals','fear-greed','aaii-sentiment','market-breadth','news-market-correlation','yield-curve','earnings-calendar','material-events','economic-calendar','cot-positioning','liquidity-shifts','positioning-247','gold-intelligence','etf-flows','stablecoins','polymarket','hormuz-tracker','oil-inventories','fuel-prices','storage-facility-map','energy-disruptions','energy-risk-overview','pipeline-status','energy-crisis','fuel-shortages','macro-tiles','supply-chain','bigmac','gulf-economies','economic','china-corridors','national-debt','sanctions-pressure','china-activity-nowcast','fsi','energy-complex'];
  console.log('Open Markets & Finance on the connected device or emulator before continuing. Waiting 15 seconds.');
  await delay(15000);
  const requestedTabs = { 'yield-curve': 'rates', 'macro-tiles': 'eu', economic: 'stress', 'supply-chain': 'indicators' };
  const panels = process.argv.includes('--targeted') ? ['material-events', ...Object.keys(requestedTabs)] : ids;
  const runTabAction = (action, panel, tab) => evaluate(
    '(' + action.toString() + ')(' + JSON.stringify(panel) + ',' + JSON.stringify(tab) + ')');
  for(const panel of panels){
    try{
      const selector=JSON.stringify('[data-panel="'+panel+'"]');
      const found=await evaluate('(()=>{const p=document.querySelector('+selector+');if(p)p.scrollIntoView({block:"center",behavior:"auto"});return !!p})()');
      if(!found){console.log(JSON.stringify({panel,status:'NOT_MOUNTED'}));continue;}
      let result;
      for(let i=0;i<6;i++){
        await delay(2000);
        result=await evaluate('(()=>{const p=document.querySelector('+selector+');return {deferred:!!p?.hasAttribute("data-deferred-panel"),text:p?.querySelector(".panel-content")?.innerText?.slice(0,3000)||"",error:!!p?.querySelector(".panel-error"),rows:p?.querySelectorAll("tr").length||0,charts:p?.querySelectorAll("svg,canvas").length||0}})()');
        if(result&&!result.deferred&&result.text&&!/loading/i.test(result.text))break;
      }
      const status=classifyFinancePanel(result);
      console.log(JSON.stringify({panel,status,...result}));
      const tab = requestedTabs[panel];
      if (!tab) continue;
      const selection = await runTabAction(selectFinanceTab, panel, tab);
      try {
        if (!selection?.found) {
          console.log(JSON.stringify({ panel, tab, status: 'TAB_MISSING' }));
          continue;
        }
        let reading;
        for (let attempt = 0; attempt < 6; attempt++) {
          await delay(2000);
          reading = await runTabAction(readFinanceTab, panel, tab);
          if (reading?.text && !/loading|computing/i.test(reading.text)) break;
        }
        console.log(JSON.stringify({ panel, tab, status: classifyFinancePanel(reading), ...reading }));
      } finally {
        if (selection?.original && selection.original !== tab) {
          await runTabAction(selectFinanceTab, panel, selection.original);
        }
      }
    }catch(e){console.log(JSON.stringify({panel,status:'TEST_ERROR',error:String(e)}));}
  }
  console.log('Panel inventory: REVIEW and PARTIAL_REVIEW require human evidence review; neither means verified data. Missing panels may be disabled or on another tab.');
}finally{
  ws?.close();
  try{adb('forward','--remove','tcp:9223');}catch{}
}
