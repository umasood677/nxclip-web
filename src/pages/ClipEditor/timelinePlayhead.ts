import {clipTransitionPlan,type ClipJoinSource} from '@/lib/storyCore/contracts/clip-transitions';
import type {ManualClip} from './manualTimeline';

/** Playback follows media time, independently of the clip selected for editing. */
export function timelinePlaybackFrame(plan:ReturnType<typeof clipTransitionPlan<ManualClip>>,sourceId:string|undefined,timeMs:number,previousFrame=0):number|null {
 if(!Number.isFinite(timeMs))return null;
 const candidates=plan.sources.flatMap((source,index)=>{
  if(source.contentId!==sourceId||timeMs<source.inMs||timeMs>=source.outMs)return [];
  return [(index?plan.joins[index-1].offsetFrame:0)+Math.round((timeMs-source.inMs)*30/1000)];
 });
 if(!candidates.length){
  const last=plan.sources.at(-1);
  return last?.contentId===sourceId&&Math.abs(timeMs-last.outMs)<1000/30?plan.durationFrames-1:null;
 }
 return Math.min(plan.durationFrames-1,Math.max(0,candidates.sort((a,b)=>Math.abs(a-previousFrame)-Math.abs(b-previousFrame))[0]));
}

/** Translate a selected source instance into the assembled render clock. */
export function timelineSourceSeekMs(plan:ReturnType<typeof clipTransitionPlan<ClipJoinSource & {instanceId?:string}>>,source:ClipJoinSource & {instanceId?:string},timeMs:number,speed=1):number {
 const index=plan.sources.findIndex(item=>source.instanceId?item.instanceId===source.instanceId:item.order===source.order);
 if(index<0||!Number.isFinite(timeMs)||!Number.isFinite(speed)||speed<=0)throw Error('Invalid timeline seek');
 const item=plan.sources[index];
 const start=index?plan.joins[index-1].offsetFrame:0;
 const frame=Math.max(0,Math.min(plan.durationFrames-1,start+Math.round((Math.max(item.inMs,Math.min(item.outMs,timeMs))-item.inMs)*plan.fps/1000)));
 return frame*1000/plan.fps/speed;
}

/** Track geometry comes from the same planned boundaries as preview and export.
 * Preserved-duration joins start at the boundary; legacy joins retain overlap. */
export function timelineSourceFrameRange(plan:ReturnType<typeof clipTransitionPlan>,index:number):{start:number;end:number;length:number} {
 if(!Number.isInteger(index)||index<0||index>=plan.sources.length)throw Error('Invalid timeline source index');
 const start=index?plan.joins[index-1].offsetFrame:0;
 const length=plan.sourceFrames[index];
 return {start,end:start+length,length};
}
