import { afterEach, describe, expect, it, vi } from 'vitest';
import { openMcpTools, parseMcpArguments } from '@/services/android-mcp-tools';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();document.body.replaceChildren();});

describe('Optional Android MCP controls',()=>{
  it('rejects invalid and oversized arguments',()=>{
    expect(parseMcpArguments('{"country":"CA"}')).toEqual({country:'CA'});
    for(const text of ['null','[]','1','{',' '.repeat(16001)])expect(()=>parseMcpArguments(text)).toThrow();
  });
  it('does not sign in, load catalog or spend quota until clicked',async()=>{
    const bridge=vi.fn(async(_plugin:string,method:string)=>{
      if(method==='status')return {connected:true};
      if(method==='catalog')return {connected:true,tools:[{name:'get_country_risk',description:'Cached report',access:'free-account',inputSchema:{type:'object'}}]};
      if(method==='query')return {result:{text:'<script>do not execute</script>'}};
      return {};
    });
    vi.stubGlobal('Capacitor',{nativePromise:bridge});
    const body=document.createElement('section');document.body.append(body);
    const show=vi.fn();openMcpTools(body,show);
    await vi.waitFor(()=>expect(body.textContent).toContain('Connected to World Monitor'));
    expect(bridge.mock.calls.map(c=>c[1])).toEqual(['status']);
    const button=(name:string)=>Array.from(body.querySelectorAll('button')).find(b=>b.textContent===name)!;
    button('Load available tools').click();
    await vi.waitFor(()=>expect(body.querySelector('select')?.value).toBe('get_country_risk'));
    button('Run selected read-only query').click();
    await vi.waitFor(()=>expect(button('Run selected read-only query').disabled).toBe(false));
    expect(bridge.mock.calls.map(c=>c[1])).toEqual(['status','catalog']);
    body.querySelector('input')!.checked=true;button('Run selected read-only query').click();
    await vi.waitFor(()=>expect(body.textContent).toContain('<script>do not execute</script>'));
    expect(body.querySelector('script')).toBeNull();
    expect(bridge.mock.calls.map(c=>c[1])).toEqual(['status','catalog','query']);
  });
});
