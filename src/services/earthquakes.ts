import { getRpcBaseUrl } from '@/services/rpc-client';
import type { Earthquake as ProtoEarthquake, ListEarthquakesResponse } from '@/generated/client/worldmonitor/seismology/v1/service_client';
import { createCircuitBreaker } from '@/utils/circuit-breaker';
import { getHydratedData } from '@/services/bootstrap';
import { SeismologyServiceClient } from '@/services/generated-rpc-clients';

// Proto Earthquake.source / .category (fields 12 / 13) carry USGS vs NRCan
// attribution. Keep the union so dashboard/MCP can narrow 'usgs' | 'nrcan'.
export type Earthquake = ProtoEarthquake & {
  source?: 'usgs' | 'nrcan' | string;
  category?: string;
};

const client = new SeismologyServiceClient(getRpcBaseUrl(), { fetch: (...args) => globalThis.fetch(...args) });
// Shorter than the 10-minute natural poll, so every poll asks the server. A
// longer TTL answered polls from the client cache and, once stale, showed the
// old list while refreshing in the background: a new quake appeared one poll
// late, up to two hours after USGS published it.
const breaker = createCircuitBreaker<ListEarthquakesResponse>({ name: 'Seismology', cacheTtlMs: 5 * 60 * 1000, persistCache: true });

const emptyFallback: ListEarthquakesResponse = { earthquakes: [] };
// The poll waits for a stale refresh, so a stalled request would hold back
// the whole natural-events load. At the deadline the saved list is returned.
const EARTHQUAKE_REQUEST_TIMEOUT_MS = 10_000;

// Android independent mode uses the same public USGS feed as the upstream
// seismology seeder, but requests it directly on the user's device. It does
// not recreate the server's NRCan merge or concern-scoring enrichment.
const USGS_PUBLIC_FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';

type UsgsFeature = {
  id?: unknown;
  properties?: { place?: unknown; mag?: unknown; time?: unknown; url?: unknown };
  geometry?: { coordinates?: unknown[] };
};

async function fetchDirectUsgsEarthquakes(): Promise<ListEarthquakesResponse> {
  const response = await fetch(USGS_PUBLIC_FEED, {
    credentials: 'omit',
    signal: AbortSignal.timeout(EARTHQUAKE_REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('USGS earthquake feed HTTP ' + response.status);
  const payload = await response.json() as { features?: UsgsFeature[] };
  if (!Array.isArray(payload.features)) throw new Error('Invalid USGS earthquake feed');
  const earthquakes: Earthquake[] = [];
  for (const feature of payload.features) {
    const p = feature?.properties;
    const coordinates = feature?.geometry?.coordinates;
    if (!p || !coordinates || coordinates.length < 3 || typeof feature.id !== 'string') continue;
    const [longitude, latitude, depthKm] = coordinates;
    if (typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        typeof depthKm !== 'number' || !Number.isFinite(depthKm) ||
        typeof p.mag !== 'number' || !Number.isFinite(p.mag) ||
        typeof p.time !== 'number' || !Number.isFinite(p.time) || p.time <= 0) continue;
    const sourceUrl = typeof p.url === 'string' && p.url.startsWith('https://earthquake.usgs.gov/') ? p.url : USGS_PUBLIC_FEED;
    earthquakes.push({
      id: feature.id, place: typeof p.place === 'string' ? p.place : 'USGS earthquake',
      magnitude: p.mag, depthKm, occurredAt: p.time,
      location: {latitude, longitude}, sourceUrl, source: 'usgs', category: 'earthquake',
    });
  }
  return { earthquakes: earthquakes.sort((a, b) => b.occurredAt - a.occurredAt).slice(0, 500) };
}

export async function fetchEarthquakes(): Promise<Earthquake[]> {
  if (typeof location !== 'undefined' && location.hostname === 'wm-local.invalid') {
    const result = await breaker.execute(fetchDirectUsgsEarthquakes, emptyFallback, {
      shouldCache: r => r.earthquakes.length > 0, staleRefreshMode: 'await',
    });
    return result.earthquakes as Earthquake[];
  }
  const hydrated = getHydratedData('earthquakes') as ListEarthquakesResponse | undefined;
  if (hydrated?.earthquakes?.length) {
    breaker.recordSuccess(hydrated);
    return hydrated.earthquakes as Earthquake[];
  }

  const response = await breaker.execute(async () => {
    return client.listEarthquakes(
      { minMagnitude: 0, start: 0, end: 0, pageSize: 0, cursor: '' },
      { signal: AbortSignal.timeout(EARTHQUAKE_REQUEST_TIMEOUT_MS) },
    );
  }, emptyFallback, { shouldCache: (r) => r.earthquakes.length > 0, staleRefreshMode: 'await' });
  return response.earthquakes as Earthquake[];
}
