import { isAndroidIndependent, getDirectSourceJson, EONET_URL } from './android-direct-sources';
import type { NaturalEvent, NaturalEventCategory } from '@/types';
import { getRpcBaseUrl } from '@/services/rpc-client';
import { NATURAL_EVENT_CATEGORIES } from '@/types';
import type { ListNaturalEventsResponse } from '@/generated/client/worldmonitor/natural/v1/service_client';
import { createCircuitBreaker } from '@/utils/circuit-breaker';
import { getHydratedData } from '@/services/bootstrap';
import { NaturalServiceClient } from '@/services/generated-rpc-clients';

const CATEGORY_ICONS: Record<NaturalEventCategory, string> = {
  severeStorms: '🌀',
  wildfires: '🔥',
  volcanoes: '🌋',
  earthquakes: '🔴',
  floods: '🌊',
  landslides: '⛰️',
  drought: '☀️',
  dustHaze: '🌫️',
  snow: '❄️',
  tempExtremes: '🌡️',
  seaLakeIce: '🧊',
  waterColor: '🦠',
  manmade: '⚠️',
};

export function getNaturalEventIcon(category: NaturalEventCategory): string {
  return CATEGORY_ICONS[category] || '⚠️';
}

function normalizeNaturalCategory(category: string | undefined): NaturalEventCategory {
  if (!category) return 'manmade';
  return NATURAL_EVENT_CATEGORIES.has(category as NaturalEventCategory)
    ? (category as NaturalEventCategory)
    : 'manmade';
}

const client = new NaturalServiceClient(getRpcBaseUrl(), { fetch: (...args) => globalThis.fetch(...args) });
const breaker = createCircuitBreaker<ListNaturalEventsResponse>({ name: 'NaturalEvents', cacheTtlMs: 30 * 60 * 1000, persistCache: true });

const emptyFallback: ListNaturalEventsResponse = { events: [], fetchedAt: 0, dataAvailable: false };

/** Exported for the embed loader, which receives this wire shape from the
 *  composed map-frame endpoint rather than from this module's own fetch. */
type NaturalMapEvent = Pick<ListNaturalEventsResponse['events'][number], 'id' | 'title' | 'category' | 'categoryTitle' | 'lat' | 'lon' | 'date' | 'closed'>
  & Partial<ListNaturalEventsResponse['events'][number]>;

export function toNaturalEvent(e: NaturalMapEvent): NaturalEvent {
  return {
    id: e.id,
    title: e.title,
    description: e.description || undefined,
    category: normalizeNaturalCategory(e.category),
    categoryTitle: e.categoryTitle,
    lat: e.lat,
    lon: e.lon,
    date: new Date(e.date),
    magnitude: e.magnitude ?? undefined,
    magnitudeUnit: e.magnitudeUnit ?? undefined,
    sourceUrl: e.sourceUrl || undefined,
    sourceName: e.sourceName || undefined,
    closed: e.closed,
    stormId: e.stormId || undefined,
    stormName: e.stormName || undefined,
    basin: e.basin || undefined,
    stormCategory: e.stormCategory ?? undefined,
    classification: e.classification || undefined,
    windKt: e.windKt ?? undefined,
    pressureMb: e.pressureMb ?? undefined,
    movementDir: e.movementDir ?? undefined,
    movementSpeedKt: e.movementSpeedKt ?? undefined,
    forecastTrack: e.forecastTrack?.length ? e.forecastTrack : undefined,
    conePolygon: e.conePolygon?.length
      ? e.conePolygon.map(ring => ring.points.map(p => [p.lon, p.lat]))
      : undefined,
    pastTrack: e.pastTrack?.length ? e.pastTrack : undefined,
    canonicalId: e.canonicalId || undefined,
    matchingConfidence: e.matchingConfidence || undefined,
    canonicalAliases: e.canonicalAliases?.length ? e.canonicalAliases : undefined,
    windAveragingPeriodMinutes: e.windAveragingPeriodMinutes ?? undefined,
    agencyObservations: e.agencyObservations?.length ? e.agencyObservations : undefined,
  };
}

export async function fetchNaturalEvents(_days = 30): Promise<NaturalEvent[]> {
  if (isAndroidIndependent()) {
    const data=await getDirectSourceJson(EONET_URL) as {events?:Array<{
      id:string;title:string;description?:string;closed?:string|null;
      categories?:Array<{id:string;title:string}>;sources?:Array<{id:string;url:string}>;
      geometry?:Array<{date:string;type:string;coordinates:unknown;magnitudeValue?:number;magnitudeUnit?:string}>;
    }>};
    if(!Array.isArray(data.events))throw new Error('Invalid NASA EONET response');
    const events:NaturalEvent[]=[];
    for(const e of data.events){
      if(typeof e?.id!=='string'||typeof e.title!=='string')continue;
      const cat=e.categories?.[0];
      const g=e.geometry?.filter(g=>g.type==='Point'&&Array.isArray(g.coordinates)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))[0];
      if(!cat||!g||!Array.isArray(g.coordinates))continue;
      const [lon,lat]=g.coordinates;
      const date=new Date(g.date);
      if(typeof lat!=='number'||typeof lon!=='number'||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||!Number.isFinite(date.getTime()))continue;
      const url=e.sources?.find(s=>typeof s.url==='string'&&s.url.startsWith('https://'))?.url;
      events.push({id:e.id,title:e.title,description:e.description,category:normalizeNaturalCategory(cat.id),
        categoryTitle:cat.title,lat,lon,date,closed:!!e.closed,sourceName:'NASA EONET',sourceUrl:url,
        magnitude:g.magnitudeValue??undefined,magnitudeUnit:g.magnitudeUnit??undefined});
    }
    return events;
  }
  const hydrated = getHydratedData('naturalEvents') as ListNaturalEventsResponse | undefined;
  if (hydrated?.events?.length) {
    breaker.recordSuccess(hydrated);
    return hydrated.events.map(toNaturalEvent);
  }

  const response = await breaker.execute(async () => {
    return client.listNaturalEvents({ days: 30 });
  }, emptyFallback, { shouldCache: (r) => r.events.length > 0 });

  return (response.events || []).map(toNaturalEvent);
}
