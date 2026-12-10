import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { initTestI18n } from './helpers/i18n.mts';
import type { NewsItem } from '@/types';

vi.mock('@/config/android-news-feeds', async importOriginal => ({
  ...await importOriginal<typeof import('@/config/android-news-feeds')>(),
  isAndroidIndependent: () => true,
}));
import { NewsPanel } from '@/components/NewsPanel';
import { clusterNews } from '@/services/clustering';
import { parseAndroidBlsCpi, parseAndroidCryptoFearGreed, parseAndroidBlsCalendar, parseAndroidBigMac, parseAndroidCrudeStocks } from '@/services/android-expanded-data';

let panel: NewsPanel | undefined;
beforeAll(initTestI18n);
afterEach(() => { panel?.destroy(); panel=undefined; document.body.innerHTML=''; vi.useRealTimers(); });
const item=(i:number):NewsItem=>({source:'Reuters',title:'Article '+i,link:'https://example.com/'+i,pubDate:new Date(),isAlert:false} as NewsItem);
it('keeps refreshed visible rows when asynchronous clustering produces no clusters', async () => {
  vi.useFakeTimers();
  panel=new NewsPanel('tech','Tech',undefined,{clusterNews:async()=>[]});
  document.body.append(panel.getElement());
  panel.renderNews([item(1),item(2)]);
  await vi.advanceTimersByTimeAsync(300);
  expect(panel.getElement().querySelectorAll('.item[data-news-id]')).toHaveLength(2);
  panel.renderNews([item(3),item(4)]);
  await vi.advanceTimersByTimeAsync(300);
  expect(panel.getElement().querySelectorAll('.item[data-news-id]')).toHaveLength(2);
  expect(panel.getElement().textContent).toContain('Article 3');
});
it('renders all bounded Android clusters without a virtual list viewport', async () => {
  vi.useFakeTimers();
  panel=new NewsPanel('finance','Finance');
  document.body.append(panel.getElement());
  const rows=Array.from({length:25},(_,i)=>({...clusterNews([item(i)])[0]!,id:'cluster-'+i}));
  (panel as unknown as {renderClusters(c:typeof rows):void}).renderClusters(rows);
  await vi.advanceTimersByTimeAsync(300);
  expect(panel.getElement().querySelectorAll('.item[data-news-id]')).toHaveLength(25);
});
it('parses BLS monthly levels, filters annual averages and dates',()=>{
  const data=[{year:'2026',period:'M10',value:'337.511'},{year:'2025',period:'M10',value:'325.0'},{year:'2025',period:'M13',value:'321'}];
  expect(parseAndroidBlsCpi({status:'REQUEST_SUCCEEDED',Results:{series:[{seriesID:'CUUR0000SA0',data}]}}).observations)
    .toEqual([{date:'2025-10-01',value:325},{date:'2026-10-01',value:337.511}]);
});
it('accepts real zero sentiment and rejects future/out-of-range readings',()=>{
  const now=Math.floor(Date.now()/1000);
  expect(parseAndroidCryptoFearGreed({data:[{value:'0',timestamp:String(now-86400),value_classification:'Extreme Fear'},{value:'101',timestamp:String(now-1),value_classification:'Invalid'},{value:'50',timestamp:String(now+100),value_classification:'Future'}]}).map(x=>x.value)).toEqual([0]);
});

it('uses only dated BLS events in the requested calendar window',()=>{
  const calendar='BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20261210T083000\nSUMMARY:Consumer Price Index\nEND:VEVENT\nBEGIN:VEVENT\nDTSTART:20270120T083000\nSUMMARY:Outside range\nEND:VEVENT\nEND:VCALENDAR';
  expect(parseAndroidBlsCalendar(calendar,'2026-12-09','2027-01-08')).toMatchObject([{date:'2026-12-10',event:'Consumer Price Index',country:'US',actual:''}]);
});
it('preserves Big Mac survey vintage and USD prices, including quoted country names',()=>{
  const csv='date,iso_a3,currency_code,name,local_price,dollar_ex,dollar_price,USD_raw\n2025-01-01,USA,USD,United States,5,1,5,0\n2026-07-01,CHE,CHF,"Switzerland",8,0.9,8.88,0';
  expect(parseAndroidBigMac(csv)).toMatchObject({asOf:'2026-07-01',rows:[{code:'CHE',usdPrice:8.88}]});
});
it('converts EIA thousand barrels to million barrels and preserves the date',()=>{
  const html="Ending Stocks excluding SPR of Crude Oil (Thousand Barrels)<tr><td class='B6'>&nbsp;&nbsp;2026-Dec</td><td class='B5'>12/04&nbsp;</td><td class='B3'>424,555&nbsp;&nbsp;&nbsp;</td></tr>";
  expect(parseAndroidCrudeStocks(html)).toEqual([{period:'2026-12-04',stocksMb:424.555}]);
});

it('validates weekly CFTC positioning without inventing missing categories', async () => {
  const {parseAndroidCot}=await import('@/services/android-expanded-data');
  const base={cftc_contract_market_code:'13874A',futonly_or_combined:'Combined',report_date_as_yyyy_mm_dd:'2026-12-01T00:00:00.000',asset_mgr_positions_long:'300',asset_mgr_positions_short:'100'};
  const rows=parseAndroidCot([base,{...base,futonly_or_combined:'FutOnly',asset_mgr_positions_long:'999'}],null);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({code:'ES',reportDate:'2026-12-01',netPct:50,leveragedFundsAvailable:false,smallTraderAvailable:false});
  expect(()=>parseAndroidCot([{...base,asset_mgr_positions_long:''}],null)).toThrow();
});

it('parses dated weekly retail fuel prices and excludes mismatched series', async () => {
  const {parseEiaRetailFuel,renderIndependentReport}=await import('@/services/android-market-repairs');
  const html="Regular All Formulations Retail Gasoline Prices (Dollars per Gallon)<tr><td class='B6'>&nbsp;&nbsp;2026-Dec</td><td class='B5'>12/07&nbsp;</td><td class='B3'>3.464&nbsp;</td></tr>";
  expect(parseEiaRetailFuel(html,'gasoline')).toEqual({date:'2026-12-07',usdPerGallon:3.464});
  expect(()=>parseEiaRetailFuel(html,'diesel')).toThrow();
  expect(()=>renderIndependentReport({source:'x',rows:[],limitations:'none'})).toThrow();
});

it('extracts only dated official OFAC action links', async ()=>{
  const {parseOfacActions}=await import('@/services/android-market-repairs');
  expect(parseOfacActions('<div class="views-row"><a href="/recent-actions/20261209">New designations</a><a href="/recent-actions/sanctions-list-updates">Other</a></div>')).toEqual([{date:'2026-12-09',title:'New designations',url:'https://ofac.treasury.gov/recent-actions/20261209'}]);
  expect(()=>parseOfacActions('<html>error</html>')).toThrow();
});
