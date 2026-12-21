/** Uniform storyboard cards are a visual strip, not a duration-proportional scale.
 * Map canonical frame time within its shot so ruler labels and playhead remain exact.
 */
export function storyboardStripPosition(frame:number,items:ReadonlyArray<{startFrame:number;durationFrames:number}>):number{
 if(!items.length||!Number.isFinite(frame))return 0;
 if(frame<=items[0].startFrame)return 0;
 const last=items[items.length-1];
 if(frame>=last.startFrame+last.durationFrames)return 100;
 const index=items.findIndex(item=>frame<item.startFrame+item.durationFrames);
 if(index<0)return 100;
 const item=items[index],fraction=Math.max(0,Math.min(1,(frame-item.startFrame)/Math.max(1,item.durationFrames)));
 return 100*(index+fraction)/items.length;
}

/** Inverse of the uniform-card mapping, used by explicit frame-snapped audio placement. */
export function storyboardStripFrame(position:number,items:ReadonlyArray<{startFrame:number;durationFrames:number}>):number{
 if(!items.length||!Number.isFinite(position))return 0;
 const fraction=Math.max(0,Math.min(1,position/100))*items.length;
 if(fraction>=items.length){const last=items[items.length-1];return last.startFrame+last.durationFrames;}
 const index=Math.floor(fraction),item=items[index];return Math.round(item.startFrame+(fraction-index)*item.durationFrames);
}
