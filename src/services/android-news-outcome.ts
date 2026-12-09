/**
 * Persist the actual direct-loader verdict until a deferred news panel mounts.
 * The dashboard's newsByCategory object owns its own outcomes, so a destroyed
 * dashboard cannot leak statuses into another instance. These markers record
 * loader state only; device CI must separately verify real rendered DOM rows.
 */
export interface AndroidNewsOutcome {
  count:number;
  status:'loaded'|'stale'|'unavailable';
  error:string;
  fetchedAt?:number;
}
const outcomes = new WeakMap<object,Map<string,AndroidNewsOutcome>>();
export function recordAndroidNewsOutcome(owner:object,category:string,outcome:AndroidNewsOutcome):void{
  let map=outcomes.get(owner);
  if(!map){map=new Map();outcomes.set(owner,map);}
  map.set(category,outcome);
}
export function readAndroidNewsOutcome(owner:object,category:string):AndroidNewsOutcome|undefined{
  return outcomes.get(owner)?.get(category);
}
export function applyAndroidNewsOutcome(element:HTMLElement,category:string,outcome:AndroidNewsOutcome):void{
  element.dataset.androidNewsCategory=category;
  element.dataset.androidNewsCount=String(outcome.count);
  element.dataset.androidNewsStatus=outcome.status;
  element.dataset.androidNewsFetchedAt=String(outcome.fetchedAt??0);
  if(outcome.error)element.dataset.androidNewsError=outcome.error;
  else delete element.dataset.androidNewsError;
}
