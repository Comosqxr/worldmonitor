import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
globalThis.DOMParser = new JSDOM('').window.DOMParser;
const { ANDROID_NEWS_FEEDS, androidDirectNewsNames, androidRegionalNewsNames, isDirectSourceUrl,
  parseAndroidRss, selectMultilingualHeadlines, selectAndroidNewsNames } = await import('../src/services/android-direct-sources.ts');
const { selectSourcesUnderCap } = await import('../src/services/source-cap.ts');
const catalog = JSON.parse(readFileSync(new URL('../scripts/shared/news-catalog.json', import.meta.url)));
const regions = ['us','europe','middleeast','africa','latam','asia'];
for (const category of regions) {
  const feeds = ANDROID_NEWS_FEEDS[category].filter(f=>f.lang);
  assert(feeds.length > 0, category+' has no multilingual feeds');
  for (const feed of feeds) {
    assert(isDirectSourceUrl(feed.url));
    const bbcOnly = /^BBC (Punjabi|Urdu|Tamil|Telugu|Gujarati|Marathi|Swahili|Hausa|Amharic|Pashto)$/.test(feed.name)
      && feed.url === 'https://feeds.bbci.co.uk/'+feed.name.slice(4).toLowerCase()+'/rss.xml';
    assert(bbcOnly || catalog.feeds.some(f=>f.name===feed.name && f.url===feed.url && f.lang===feed.lang &&
      f.placements.some(p=>p.edition==='full' && p.category===category)), feed.name+' catalog drift');
  }
}
const names = androidDirectNewsNames();
assert(androidRegionalNewsNames().size >= 50);
const cap = selectSourcesUnderCap(ANDROID_NEWS_FEEDS, [], new Set(), 80, names);
assert.equal(cap.keep.size,80);
for (const category of regions) assert(ANDROID_NEWS_FEEDS[category].some(f=>f.lang && cap.keep.has(f.name)));
assert(cap.keep.has('BBC Punjabi'));
assert(cap.keep.has('BBC Swahili'));
assert(!selectAndroidNewsNames('asia',new Set(['BBC Hindi'])).has('BBC Hindi'));
const rss = '<rss><channel><item><title>ਪੰਜਾਬੀ ਖ਼ਬਰਾਂ</title><link>https://example.org/punjabi</link><pubDate>Mon, 01 Jan 2024 12:00:00 GMT</pubDate></item></channel></rss>';
const [item] = parseAndroidRss(rss,'Test','pa');
assert.equal(item.lang,'pa');
assert.equal(item.title,'ਪੰਜਾਬੀ ਖ਼ਬਰਾਂ');
const english = Array.from({length:50},(_,i)=>({...item,lang:'en',link:'https://example.org/en/'+i,pubDate:new Date(item.pubDate.getTime()+i+1)}));
const selected=selectMultilingualHeadlines([...english,item]);
assert.equal(selected.length,40);
assert(selected.includes(item),'High-volume English sources crowded out Punjabi');
assert(selected.every((row,i)=>i===0||row.pubDate<=selected[i-1].pubDate));
console.log('Multilingual catalog, HTTPS registry, cap, original script, and headline diversity checks passed.');
