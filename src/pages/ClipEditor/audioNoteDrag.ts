/** Preserve the grab offset and treat small pointer motion as selection. */
export function audioNoteDragStart(originalStartMs:number,pointerDownX:number,pointerX:number,trackWidth:number,timelineMs:number,spanMs:number):number|null{
 if(Math.abs(pointerX-pointerDownX)<4||trackWidth<=0)return null;
 const value=originalStartMs+(pointerX-pointerDownX)/trackWidth*timelineMs;
 return Math.round(Math.max(0,Math.min(Math.max(0,timelineMs-spanMs),value)));
}
