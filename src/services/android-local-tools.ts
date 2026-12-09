/** Device-local alternatives to hosted premium tools. No paid API or account identity. */
import { openMcpTools } from './android-mcp-tools';
import { ANDROID_PRICE_HISTORY, USGS_URL, EONET_URL, NWS_URL, CISA_KEV_URL, getDirectSourceJson } from './android-direct-sources';
import { getAndroidAdvisories, parseCisaKev } from './android-expanded-data';
import { localKeywords, saveLocalKeywords, readLocalAlerts, readLocalHistory } from './android-local-history';
import { backtestMovingAverage, localTrend, matchLocalHeadlines, parseYahooPrices, parseCoinbasePrices, parsePriceCsv, type LocalHeadline, type PricePoint } from './android-local-analysis';

const element = <K extends keyof HTMLElementTagNameMap>(tag:K,text?:string):HTMLElementTagNameMap[K]=>{
  const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;
};
function button(text:string, action:()=>void):HTMLButtonElement{
  const el=element('button',text);el.type='button';el.addEventListener('click',action);return el;
}
function select(values:readonly {value:string;label:string}[]):HTMLSelectElement{
  const el=element('select');for(const v of values){const o=element('option',v.label);o.value=v.value;el.append(o);}return el;
}
function date(value:number):string{return value ? new Date(value).toLocaleString():'Publication date unavailable';}
const pct=(n:number)=>n.toFixed(2)+'%';
function rowsList(rows:readonly LocalHeadline[],limit=35):HTMLElement{
  const list=element('ol');
  for(const row of rows.slice(0,limit)){
    const li=element('li');const a=element('a',row.title);
    try{const url=new URL(row.link);if(url.protocol==='https:'&&!url.username&&!url.password){a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';}}catch{/* unlinked */}
    li.append(a,element('small',row.source+' · '+row.category+' · '+row.lang+' · '+date(row.publishedAt)));list.append(li);
  }
  return list;
}

let dialog: HTMLDialogElement | null=null;
export function openAndroidLocalTools():void{
  if(dialog?.isConnected){if(!dialog.open)dialog.showModal();return;}
  const style=element('style');
  style.textContent=`
    #wm-local-tools{box-sizing:border-box;width:min(96vw,700px);max-height:88vh;overflow:auto;background:#102329;color:#eaf5f3;border:1px solid #47776f;border-radius:12px;padding:16px;font:14px/1.5 system-ui;z-index:2147483001}
    #wm-local-tools::backdrop{background:#000b}#wm-local-tools h2{font-size:20px}#wm-local-tools h3{font-size:16px;margin:12px 0}
    #wm-local-tools button,#wm-local-tools input,#wm-local-tools select,#wm-local-tools textarea{box-sizing:border-box;background:#1b4044;color:white;border:1px solid #47776f;border-radius:6px;padding:8px;margin:3px 4px 3px 0;max-width:100%;font:inherit}
    #wm-local-tools button[aria-pressed=true]{background:#356c68}#wm-local-tools button:disabled{opacity:.6}#wm-local-tools input,#wm-local-tools textarea{width:100%}
    #wm-local-tools a{color:#a5e9dd;overflow-wrap:anywhere}#wm-local-tools small{display:block;color:#b4c9c7}#wm-local-tools li{margin:6px 0}#wm-local-tools ol{padding-left:20px}
  `;document.head.append(style);
  dialog=element('dialog');dialog.id='wm-local-tools';dialog.setAttribute('aria-label','Independent analysis tools');
  const d=dialog;
  const explanation=element('p','No subscription or API key. Historical news accumulates on this device (up to 90 days and 800 headlines per category). Hosted Pro databases are not connected by default; optional MCP has separate account limits.');
  const nav=element('div'), body=element('section'), status=element('p');status.setAttribute('role','status');
  const close=button('Close',()=>d.close());
  d.append(element('h2','Independent analysis tools'),explanation,nav,status,body,close);document.body.append(d);
  let generation=0;
  const panels=['News analyst','Regional trends','Public intelligence','Markets & backtest','Keyword alerts','Local data export','Optional World Monitor MCP'] as const;
  let history:LocalHeadline[]=[];
  function error(e:unknown){return e instanceof Error?e.message:String(e);}
  function show(text:string){status.textContent=text;}
  function run(action:()=>Promise<void>,control:HTMLButtonElement){
    const version=generation;control.disabled=true;
    void action().catch(e=>{if(version===generation)show(error(e));}).finally(()=>{control.disabled=false;});
  }
  async function refreshHistory(){history=await readLocalHistory();}
  function switchPanel(which:typeof panels[number]){
    generation++;const version=generation;body.replaceChildren();show('');
    for(const child of nav.querySelectorAll('button'))child.setAttribute('aria-pressed',String(child.textContent===which));
    if(which==='News analyst'){
      const query=element('input');query.placeholder='Search a topic, country or publisher';query.setAttribute('aria-label','Headline search');
      const days=select([{value:'1',label:'Last day'},{value:'7',label:'Last 7 days'},{value:'30',label:'Last 30 days'},{value:'90',label:'Last 90 days'}]);days.value='90';days.setAttribute('aria-label','Archive collection window');
      const result=element('div');let matches:LocalHeadline[]=[];
      const search=button('Search / build brief',()=>run(async()=>{
        show('Reading local archive...');await refreshHistory();if(version!==generation)return;
        matches=matchLocalHeadlines(history,query.value,'',Number(days.value));result.replaceChildren(element('p',matches.length+' matching headlines; '+new Set(matches.map(r=>r.source)).size+' named publishers.'),rowsList(matches));show(matches.length?'Extractive brief from source headlines; no generated claims.':'No matching stored headlines. Refresh news to collect data.');
      },search));
      const ai=button('Optional on-device AI summary',()=>run(async()=>{
        await refreshHistory();if(version!==generation)return;
        matches=matchLocalHeadlines(history,query.value,'',Number(days.value));
        const english=matches.filter(r=>r.lang==='en').slice(0,12);
        if(!english.length){show('No English headlines available for this small English model; use the original-language brief.');return;}
        show('Starting local Flan-T5-small. First use downloads model and runtime files (potentially hundreds of MB); inference may take minutes.');
        try {
          const {mlWorker}=await import('./ml-worker');
          const ready=await mlWorker.init();
          const input=english.map(r=>r.title).join('\n').slice(0,2200);
          if(!ready)throw Error('Local model unavailable on this device');
          const summary=await mlWorker.summarize([input],'summarization-beta');if(version!==generation)return;
          if(!summary[0]?.trim())throw Error('Model returned no usable text');
          result.replaceChildren(element('h3','Experimental local AI summary'),element('p',summary[0]),element('small','Model output may be incorrect. Verify against these headlines; not a full article analysis.'),rowsList(english));show('Generated on device; no paid AI service used.');
        } catch(e) {
          if(version!==generation)return;
          result.replaceChildren(element('h3','Source-linked brief (AI unavailable)'),rowsList(matches));
          show('Local AI failed: '+error(e)+'. Original headlines remain available.');
        }
      },ai));
      body.append(query,days,search,ai,result);search.click();
    }else if(which==='Regional trends'){
      const result=element('div');const refresh=button('Calculate from stored headlines',()=>run(async()=>{
        await refreshHistory();if(version!==generation)return;
        const trend=localTrend(history);
        result.replaceChildren(element('p','Reported headline counts by publication timestamp, not event counts or forecasts. Coverage varies with enabled sources.'));
        for(const row of trend)result.append(element('p',row.category+': '+row.recent+' last 24h · '+row.previous+' preceding 24h'));
        show(trend.length?'Counts from collected headlines; insufficient coverage can distort comparisons.':'No dated headlines collected yet.');
      },refresh));body.append(refresh,result);refresh.click();
    }else if(which==='Public intelligence'){
      const result=element('div');
      const refresh=button('Check public intelligence sources',()=>run(async()=>{
        result.replaceChildren();show('Checking public sources...');
        const sources=[
          {name:'USGS · global earthquakes M4.5+ (7 days)',url:USGS_URL,key:'features',get:(r:Record<string,unknown>)=>String((r.properties as Record<string,unknown>|undefined)?.place??'Unknown place')},
          {name:'NASA EONET · open natural events',url:EONET_URL,key:'events',get:(r:Record<string,unknown>)=>String(r.title??'Unnamed event')},
          {name:'US National Weather Service · active US alerts',url:NWS_URL,key:'features',get:(r:Record<string,unknown>)=>String((r.properties as Record<string,unknown>|undefined)?.headline??'Weather alert')},
        ];
        const checks=sources.map(async source=>{
          const response=await getDirectSourceJson(source.url) as Record<string,unknown>;
          const rows=response[source.key];if(!Array.isArray(rows))throw Error('Invalid response');
          return {count:rows.length,examples:rows.filter(r=>r&&typeof r==='object').slice(0,8).map(source.get)};
        });
        const settled=await Promise.allSettled([...checks,
          getDirectSourceJson(CISA_KEV_URL).then(parseCisaKev),
          getAndroidAdvisories().then(r=>{if(!r.ok)throw Error('No usable advisory feed');return {count:r.advisories.length,examples:r.advisories.slice(0,8).map(a=>a.source+': '+a.title)};})]);
        if(version!==generation)return;
        const names=[...sources.map(s=>s.name),'CISA · known exploited vulnerabilities','Public travel and health advisories'];
        settled.forEach((r,i)=>{result.append(element('h3',names[i]));if(r.status==='fulfilled'){result.append(element('p',r.value.count+' records'));const list=element('ul');for(const title of r.value.examples)list.append(element('li',title));result.append(list);}else result.append(element('p','Unavailable: '+error(r.reason)));});
        show('Public-source check complete. This does not reproduce classified, licensed, or predictive intelligence.');
      },refresh));body.append(element('p','Independent open-data intelligence with source-specific coverage. Counts and examples are from live public providers, not a hosted Pro database.'),refresh,result);
    }else if(which==='Markets & backtest'){
      const instrument=select(ANDROID_PRICE_HISTORY.map(p=>({value:p.symbol,label:p.symbol+' · '+p.provider})));instrument.setAttribute('aria-label','Instrument');
      const result=element('div');let prices:PricePoint[]=[];let provenance='';
      function render(){
        if(prices.length<21)throw new Error('At least 21 valid daily prices required.');
        const test=backtestMovingAverage(prices);
        result.replaceChildren(element('h3',provenance),element('p','Latest available daily value: '+prices[prices.length-1]!.close.toFixed(2)+' · '+date(prices[prices.length-1]!.time)),
          element('p','Latest available close vs 20-session mean: '+pct((prices[prices.length-1]!.close/(prices.slice(-20).reduce((sum,p)=>sum+p.close,0)/20)-1)*100)),
          element('p','20-session moving-average strategy: '+pct(test.strategyReturn)+' | Buy and hold: '+pct(test.buyHoldReturn)),
          element('p','Maximum simulated drawdown: '+pct(test.maxDrawdown)+' · '+test.trades+' position changes'),
          element('small','Period: '+date(test.start)+' to '+date(test.end)+'. Prior-close signal and next-close return; 0.10% assumed fee per position change, no taxes or slippage. Equity adjusted closes used where supplied. No actual trades; not a forecast or investment recommendation.'));
        show(prices.length+' historical observations. Public market data may be delayed or include an unfinished session.');
      }
      const load=button('Load public price history',()=>run(async()=>{
        result.replaceChildren();show('Requesting historical prices...');const feed=ANDROID_PRICE_HISTORY.find(p=>p.symbol===instrument.value);if(!feed)throw Error('Unknown instrument');
        const data=await getDirectSourceJson(feed.url);if(version!==generation)return;
        prices=feed.provider==='Coinbase'?parseCoinbasePrices(data):parseYahooPrices(data);provenance=feed.symbol+' — '+feed.provider;render();
      },load));
      const file=element('input');file.type='file';file.accept='.csv,text/csv';file.setAttribute('aria-label','Import your own price CSV');
      const importCsv=button('Analyze imported CSV',()=>run(async()=>{
        const f=file.files?.[0];if(!f)throw Error('Choose a CSV with Date and Close columns');if(f.size>1_000_000)throw Error('CSV exceeds 1 MB');
        prices=parsePriceCsv(await f.text());if(version!==generation)return;provenance='User-imported prices — '+f.name;render();
      },importCsv));
      body.append(element('p','Public historical equities and crypto, or your own daily-price CSV if a provider is unavailable.'),instrument,load,element('small','CSV alternative: Date,Close'),file,importCsv,result);
    }else if(which==='Keyword alerts'){
      const keywords=element('textarea');keywords.rows=3;keywords.placeholder='Example: Toronto, earthquake, elections';keywords.value=localKeywords().join(', ');keywords.setAttribute('aria-label','Keyword alerts');
      const result=element('div');const view=button('View matching alerts',()=>run(async()=>{
        const matches=await readLocalAlerts();if(version!==generation)return;result.replaceChildren(rowsList(matches,100));show(matches.length+' captured matching headlines. Alerts run while the dashboard refreshes, not when the app is closed.');
      },view));
      body.append(element('p','Up to 20 comma-separated keywords. New matches after each category baseline are logged on-device. No push service, email or external webhook.'),keywords,button('Save watchlist',()=>{try{const terms=saveLocalKeywords(keywords.value);show('Saved '+terms.length+' keywords.');}catch(e){show(error(e));}}),view,result);view.click();
    }else if(which==='Optional World Monitor MCP'){
      openMcpTools(body,show);
    }else{
      const out=element('textarea');out.readOnly=true;out.rows=10;out.setAttribute('aria-label','Exported local JSON');
      const download=button('Download JSON',()=>{if(!out.value){show('Generate JSON first.');return;}const url=URL.createObjectURL(new Blob([out.value],{type:'application/json'}));const a=element('a');a.href=url;a.download='worldmonitor-local-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);show('Download requested; if Android does not save it, select and copy the JSON.');});
      const format=button('Generate JSON snapshot',()=>run(async()=>{await refreshHistory();const alerts=await readLocalAlerts();if(version!==generation)return;out.value=JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),headlines:history,alerts},null,2);show('Structured local snapshot; no remote API key or webhook. Respect publisher terms when sharing.');},format));
      body.append(element('p','Export your locally captured headline metadata and alerts as JSON for personal use. A remote API or always-on webhook server is not included.'),format,download,out);
    }
  }
  for(const label of panels)nav.append(button(label,()=>switchPanel(label)));
  d.showModal();switchPanel('News analyst');
}
