/** A compact, deterministic preview of generated shots in canonical timeline order. */
export function lookbookStoryIndexes(count:number):number[]{
 if(!Number.isSafeInteger(count)||count<1)return [];
 if(count<=4)return Array.from({length:count},(_,index)=>index);
 return [0,Math.floor((count-1)/3),Math.floor((count-1)*2/3),count-1];
}
export const lookbookArtworkKey=(reference:{kind:string;id:string;version?:string|number;contentHash:string}|undefined)=>reference?JSON.stringify([reference.kind,reference.id,reference.version,reference.contentHash]):'';
