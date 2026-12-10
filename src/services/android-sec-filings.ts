import { getDirectSourceJson, SEC_FILERS } from './android-direct-sources';

export function parseSecFilings(payload: unknown, cik: string) {
  const data = payload as { cik?: unknown; name?: unknown; filings?: { recent?: Record<string, unknown> } } | null;
  const recent = data?.filings?.recent;
  if (String(data?.cik).padStart(10, '0') !== cik || typeof data?.name !== 'string' || !data.name.trim() || !Array.isArray(recent?.form)) {
    throw Error('Unexpected SEC submissions response');
  }
  const company = data.name;
  const cell = (key: string, index: number): string => {
    const column = recent[key];
    return Array.isArray(column) && typeof column[index] === 'string' ? column[index] : '';
  };
  return recent.form.flatMap((form, i) => {
    if (form !== '8-K' && form !== '8-K/A') return [];
    const accession = cell('accessionNumber', i);
    const filingDate = cell('filingDate', i);
    if (!/^\d{10}-\d{2}-\d{6}$/.test(accession) || !/^\d{4}-\d{2}-\d{2}$/.test(filingDate)) return [];
    const items = cell('items', i).split(',').map(code => code.trim()).filter(code => /^\d\.\d{2}$/.test(code));
    const url = 'https://www.sec.gov/Archives/edgar/data/' + Number(cik) + '/' + accession.replace(/-/g, '') + '/' + accession + '-index.htm';
    return [{ company, form, filingDate, items, url }];
  });
}

export async function fetchSecWatchlist() {
  const results = await Promise.allSettled(SEC_FILERS.map(async filer =>
    parseSecFilings(await getDirectSourceJson(filer.url), filer.cik)));
  const missing = SEC_FILERS.filter((_, i) => results[i]?.status === 'rejected').map(filer => filer.name);
  if (missing.length === SEC_FILERS.length) throw Error('SEC submissions unavailable for all three companies');
  const rows = results.flatMap(result => result.status === 'fulfilled' ? result.value : [])
    .sort((a, b) => b.filingDate.localeCompare(a.filingDate));
  return { rows, missing };
}
