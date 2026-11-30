import { useEffect, useRef, useState } from 'react';
import type { PlanningTimeline } from '@/lib/storyCore/contracts/planning';
/** Playback is a view of canonical IR frames; it never creates or edits a second timeline. */
export function usePlanningAnimatic(timeline:PlanningTimeline,external=false){
  const [frame,setFrame]=useState(0),[playing,setPlaying]=useState(false);
  const current=useRef(frame);current.current=frame;
  const end=timeline.output.durationFrames,fps=timeline.output.frameRate.numerator/timeline.output.frameRate.denominator;
  useEffect(()=>{if(!playing||external)return;let handle=0;const from=current.current>=end?0:current.current,start=performance.now();
    const tick=(now:number)=>{const next=Math.min(end,from+Math.floor((now-start)*fps/1000));setFrame(next);if(next>=end){setPlaying(false);return;}handle=requestAnimationFrame(tick);};handle=requestAnimationFrame(tick);return()=>cancelAnimationFrame(handle);
  },[playing,end,fps,external]);
  useEffect(()=>{setFrame(value=>Math.min(value,end));},[end]);
  const seek=(value:number)=>{setPlaying(false);setFrame(Math.max(0,Math.min(end,Math.round(value))));};
  const active=timeline.tracks[0].items.find(item=>frame>=item.startFrame&&frame<item.startFrame+item.durationFrames)??timeline.tracks[0].items.at(-1)!;
  const adjacent=(delta:-1|1)=>{const items=timeline.tracks[0].items,index=items.findIndex(i=>i.id===active.id);seek(items[Math.max(0,Math.min(items.length-1,index+delta))].startFrame);};
  return {frame,playing,active,seek,adjacent,reportFrame:(value:number)=>setFrame(Math.max(0,Math.min(end,Math.round(value)))),reportPlaying:setPlaying,toggle:()=>setPlaying(p=>!p)};
}
