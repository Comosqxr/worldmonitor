import assert from 'node:assert/strict';
const {getDirectSourceText,directSourceFetchedAt,ANDROID_NEWS_FEEDS}=await import('../src/services/android-direct-sources.ts');
const url=ANDROID_NEWS_FEEDS.politics[0].url;
const denied=ANDROID_NEWS_FEEDS.politics[1].url;
const originalFetch=globalThis.fetch,originalNow=Date.now;
let now=1_800_000_000_000,calls=0;
Date.now=()=>now;
globalThis.fetch=async input=>{
  calls++;
  return String(input)===denied?new Response('Denied',{status:429,headers:{'Retry-After':'600'}}):new Response('body '+calls,{status:200});
};
try{
  const first=await getDirectSourceText(url);
  assert.equal(await getDirectSourceText(url,{refresh:true}),first);
  assert.equal(calls,1);
  now+=61_000;
  const [a,b]=await Promise.all([getDirectSourceText(url,{refresh:true}),getDirectSourceText(url,{refresh:true})]);
  assert.equal(a,b);assert.notEqual(a,first);assert.equal(calls,2);
  assert.equal(directSourceFetchedAt(url),now);
  await assert.rejects(getDirectSourceText(denied),/429/);
  now+=301_000;
  await assert.rejects(getDirectSourceText(denied,{refresh:true}),/429/);
  assert.equal(calls,3,'Retry-After must not be bypassed');
  console.log('Direct refresh cache, cooldown, deduplication and Retry-After checks passed');
}finally{globalThis.fetch=originalFetch;Date.now=originalNow;}
