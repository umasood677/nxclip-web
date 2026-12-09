export const RECENT_LAYOUT_INTERVAL_MS=8000;
export const RECENT_LAYOUT_GROUP='homepage-recent-list';
/** One visit-wide seed guarantees neighboring cards start in opposite layouts. */
export function recentStripAt(index:number,firstStrip:boolean){return index%2===0?firstStrip:!firstStrip;}
const key=(id:string)=>'nxclip.recent-story.layout-start.'+id;
export function initialRecentStrip(id:string,storage?:Pick<Storage,'getItem'>,random= Math.random){
 try{const previous=storage?.getItem(key(id));if(previous==='strip')return false;if(previous==='overview')return true;}catch{/* Storage is optional presentation state. */}
 return random()<.5;
}
export function rememberRecentStart(id:string,strip:boolean,storage?:Pick<Storage,'setItem'>){try{storage?.setItem(key(id),strip?'strip':'overview');}catch{/* No persistence is required for browsing. */}}
