await import('./multilingual-news-test.mjs');
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
globalThis.DOMParser=new JSDOM('').window.DOMParser;
const {ANDROID_NEWS_FEEDS,androidDirectNewsNames,selectAndroidNewsNames,loadAndroidNews}=await import('../src/services/android-direct-sources.ts');
const {selectSourcesUnderCap}=await import('../src/services/source-cap.ts');
const allNames=androidDirectNewsNames();
const fakeFeeds=Object.fromEntries(Object.entries(ANDROID_NEWS_FEEDS).map(([k,v])=>[k,[...v,...Array.from({length:40},(_,i)=>({name:k+'-other-'+i}))]]));
const cap=selectSourcesUnderCap(fakeFeeds,[],new Set(),80,allNames);
for(const name of [...allNames].slice(0,80))assert(cap.keep.has(name),'Priority direct publisher lost to inherited source cap: '+name);
assert.equal(cap.keep.size,Math.min(80,allNames.size));
assert(cap.keep.size<=80);
assert(!selectAndroidNewsNames('politics',new Set(['BBC World'])).has('BBC World'));
console.log('Source selection / cap regression checks passed');
let failed=0,loaded=0;
for(const [category,feeds] of Object.entries(ANDROID_NEWS_FEEDS)){
  if(!feeds.some(f=>cap.keep.has(f.name)))continue;
  const result=await loadAndroidNews(category,cap.keep);
  console.log(category+': '+(result.items.length?'PASS':'FAIL')+' articles='+result.items.length+' publishers='+result.succeeded+'/'+result.attempted);
  for(const e of result.failures)console.log('  '+e);
  if(result.items.length)loaded++;else failed++;
}
console.log('Regional/category coverage: '+loaded+'/'+(loaded+failed));
if(failed)process.exitCode=1;
