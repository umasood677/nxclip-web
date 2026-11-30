interface ClipListingItem {contentType?:string;aspectRatio?:string;clipEditSpec?:{aspect?:string;compose?:{enabled?:boolean;aspect?:string}}}
function numericAspect(value?:string):number|null {
  if(!value)return null;
  const parts=value.trim().split(/[:/]/).map(Number);
  return parts.length===2&&parts.every(n=>Number.isFinite(n)&&n>0)?parts[0]/parts[1]:null;
}
/** Saved output geometry wins over the first source, even before a render exists. */
export function clipProjectAspect(item:ClipListingItem):string|undefined {
  if(item.contentType&&item.contentType!=='clip')return undefined;
  const compose=item.clipEditSpec?.compose;
  if(compose?.enabled&&numericAspect(compose.aspect))return compose.aspect;
  return numericAspect(item.clipEditSpec?.aspect)?item.clipEditSpec?.aspect:undefined;
}
export function clipListingAspect(item:ClipListingItem,measured?:number):number|null {
  const output=clipProjectAspect(item);
  if(output)return numericAspect(output);
  if(measured&&Number.isFinite(measured)&&measured>0)return measured;
  return numericAspect(item.aspectRatio);
}
export function clipListingSpan(ratio:number):1|2 {return ratio>1.2?2:1;}
