import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { initTestI18n } from './helpers/i18n.mts';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/config/android-news-feeds', async importOriginal => ({
  ...await importOriginal<typeof import('@/config/android-news-feeds')>(),
  isAndroidIndependent: () => true,
}));
vi.mock('@/services/android-direct-sources', () => ({
  STABLECOIN_URL: 'https://stablecoins.llama.fi/stablecoins?includePrices=true',
  getDirectSourceJson: mocks.get,
  COINBASE_PRODUCTS: [], WB_PUBLIC_INDICATORS: [], ANDROID_ADVISORY_FEEDS: [],
}));
import { StablecoinPanel } from '@/components/StablecoinPanel';
import { parseAndroidEstr, parseAndroidStablecoins } from '@/services/android-expanded-data';

const asset = { name: 'Test Dollar', symbol: 'TUSD', pegType: 'peggedUSD', price: 0.995,
  circulating: { peggedUSD: 1100 }, circulatingPrevDay: { peggedUSD: 1000 } };
let panel: StablecoinPanel | undefined;
beforeAll(initTestI18n);
afterEach(() => { panel?.destroy(); document.body.innerHTML = ''; vi.useRealTimers(); });
it('rejects missing prices, non-USD and empty responses; leaves unknown change null', () => {
  expect(parseAndroidStablecoins({ peggedAssets: [asset, {...asset, price: null}, {...asset, pegType:'peggedEUR'}] })).toHaveLength(1);
  expect(parseAndroidStablecoins({ peggedAssets: [{...asset, circulatingPrevDay: {}}] })[0]?.supplyChange).toBeNull();
  expect(() => parseAndroidStablecoins({ peggedAssets: [] })).toThrow();
});
it('renders priced tokens and distinguishes supply from volume in independent Android', async () => {
  vi.useFakeTimers();
  mocks.get.mockResolvedValue({ peggedAssets: [asset] });
  panel = new StablecoinPanel();
  document.body.append(panel.getElement());
  await panel.fetchData();
  await vi.advanceTimersByTimeAsync(200);
  const text = panel.getElement().textContent;
  expect(text).toContain('DeFiLlama');
  expect(text).toContain('$0.9950');
  expect(text).toContain('1,100 tokens');
  expect(text).toContain('10.00%');
  expect(text).toContain('Exchange volume and source observation timestamps are not provided');
});

it('parses dated ECB rates without converting percent units, ignoring unrelated and missing rows', () => {
  const csv = 'KEY,FREQ,BENCHMARK_ITEM,DATA_TYPE_EST,TIME_PERIOD,OBS_VALUE,OBS_STATUS\r\n'
    + 'EST.B.EU000A2X2A25.WT,B,EU000A2X2A25,WT,2026-12-08,2.446,A\r\n'
    + 'EST.B.EU000A2X2A25.WT,B,EU000A2X2A25,WT,2026-12-07,2.44,A\r\n'
    + 'EST.B.EU000A2X2A25.WT,B,EU000A2X2A25,WT,2026-12-09,,A';
  expect(parseAndroidEstr(csv).observations).toEqual([{date:'2026-12-07',value:2.44},{date:'2026-12-08',value:2.446}]);
  expect(() => parseAndroidEstr('<html>error</html>')).toThrow();
});
