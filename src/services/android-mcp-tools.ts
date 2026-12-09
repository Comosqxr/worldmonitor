/** Optional official MCP data connection. Only explicit user actions make requests. */
type Tool = { name:string; description:string; inputSchema?:unknown; access:string };
type Reply = { connected?:boolean; revoked?:boolean; tools?:Tool[]; result?:unknown };
type Bridge = { nativePromise?: (plugin:string, method:string, options:Record<string,unknown>)=>Promise<Reply> };
function native(method:string, options:Record<string,unknown>={}):Promise<Reply> {
  const cap=(window as unknown as {Capacitor?:Bridge}).Capacitor;
  if (!cap?.nativePromise) return Promise.reject(new Error('MCP requires the independent Android APK.'));
  return cap.nativePromise('WorldMonitorMcp',method,options);
}
export function parseMcpArguments(raw:string):Record<string,unknown>{
  if(raw.length>16000)throw Error('Arguments exceed size limit.');
  const value:unknown=JSON.parse(raw);
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Arguments must be a JSON object.');
  return value as Record<string,unknown>;
}
export function openMcpTools(body:HTMLElement, show:(s:string)=>void):void {
  const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{
    const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;
  };
  const controls=el('div'), info=el('p'), description=el('p'), schema=el('pre'), result=el('pre');
  const menu=el('select'), args=el('textarea'), consent=el('input');
  consent.type='checkbox';consent.style.width='auto';
  const consentLabel=el('label');consentLabel.append(consent,document.createTextNode(' Send this query to World Monitor; it may use one daily cached-data call.'));
  menu.setAttribute('aria-label','Official MCP read-only tool');
  args.setAttribute('aria-label','Tool arguments JSON');args.value='{}';args.rows=5;
  for(const p of [schema,result]){p.style.whiteSpace='pre-wrap';p.style.overflowWrap='anywhere';}
  let catalog:Tool[]=[], connected=false, busy=false;
  const buttons:HTMLButtonElement[]=[];
  const update=()=>{for(const b of buttons)b.disabled=busy; menu.disabled=busy;args.disabled=busy;consent.disabled=busy;};
  const say=(s:string)=>{if(body.contains(controls))show(s);};
  const make=(label:string,action:()=>Promise<void>)=>{
    const b=el('button',label);b.type='button';buttons.push(b);
    b.onclick=()=>{if(busy)return;busy=true;update();void action().catch(e=>say(e instanceof Error?e.message:String(e))).finally(()=>{busy=false;update();});};
    return b;
  };
  const selected=()=>catalog.find(t=>t.name===menu.value);
  const renderSelection=()=>{const t=selected();description.textContent=t?.description??'Load the official tool catalog first.';schema.textContent=t?.inputSchema?JSON.stringify(t.inputSchema,null,2):'';args.value='{}';consent.checked=false;result.textContent='';};
  menu.onchange=renderSelection;
  const state=()=>{info.textContent=connected?'Connected to World Monitor for this app session.':'Not signed in. The public source roster can still be queried.';};
  const syncStatus=async()=>{connected=Boolean((await native('status')).connected);state();};
  controls.append(
    make('Sign in with free account',async()=>{say('Opening official World Monitor sign-in in your browser. Return to the app when finished.');connected=Boolean((await native('signIn')).connected);state();say(connected?'Connected. Load the read-only catalog.':'Not connected.');}),
    make('Disconnect',async()=>{const reply=await native('disconnect');connected=false;state();result.textContent='';say(reply.revoked?'Disconnected and grant revoked.':'Disconnected locally. Remote revocation failed; revoke in your World Monitor account.');}),
    make('Load available tools',async()=>{say('Loading official read-only tool catalog; no data quota spent.');const reply=await native('catalog');connected=Boolean(reply.connected);state();catalog=reply.tools??[];menu.replaceChildren(...catalog.map(t=>{const o=el('option',t.name+' · '+t.access);o.value=t.name;return o;}));if(catalog[0])menu.value=catalog[0].name;renderSelection();say(catalog.length+' eligible read-only tools.');}),
    make('Check allowance',async()=>{if(!connected)throw Error('Sign in first.');if(!catalog.some(t=>t.name==='get_mcp_allowance'))throw Error('Load the tool catalog first.');const reply=await native('query',{name:'get_mcp_allowance',args:'{}'});result.textContent=JSON.stringify(reply.result,null,2);say('Official allowance response; no data quota spent.');})
  );
  const query=make('Run selected read-only query',async()=>{
    const t=selected();if(!t)throw Error('Load and choose a tool first.');
    if(t.name!=='get_sources'&&!connected)throw Error('Sign in first.');
    const parsed=parseMcpArguments(args.value);
    if(t.name!=='get_sources'&&t.name!=='get_mcp_allowance'&&!consent.checked)throw Error('Confirm the possible quota use before querying.');
    consent.checked=false;
    result.textContent='';say('Requesting official MCP data. No automatic retry.');
    const reply=await native('query',{name:t.name,args:JSON.stringify(parsed)});
    result.textContent=JSON.stringify(reply.result,null,2);
    say('Response received. Check result dates, warning flags and allowance; data may be cached or unavailable.');
  });
  body.append(el('h3','Official World Monitor MCP (optional)'),el('p','Free account: up to five cached-data calls per UTC day, in up to three request windows. No payment or API key is requested. Sign-in uses the official browser page; queries are sent only when you explicitly run them. This is not an AI model or a live panel refresh service.'),info,controls,menu,description,el('small','Input schema from the server:'),schema,args,consentLabel,query,el('small','Official response (text and JSON only):'),result);
  state();void syncStatus().catch(()=>{});
}
