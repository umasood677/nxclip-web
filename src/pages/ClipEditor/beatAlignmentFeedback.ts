import {alignJunctionToBeat} from './transitionEvidence';
import type {ManualTimeline} from './manualTimeline';
export type BeatAlignmentAssessment={status:'ready';next:ManualTimeline;message:string}|{status:'already'|'blocked';message:string};
/** Preview eligibility before offering an action; never mutate the current timeline. */
export function assessBeatAlignment(state:ManualTimeline,index:number,timeMs:number,bounds:Record<string,number>,speed=1):BeatAlignmentAssessment{
 try{
  const next=alignJunctionToBeat(state,index,timeMs,bounds,speed);
  if(Math.abs(next.sources[index].outMs-state.sources[index].outMs)<.001)return {status:'already',message:'This junction is already on this beat.'};
  return {status:'ready',next,message:'Move this junction to the beat without changing the total clip length.'};
 }catch(error){
  const message=error instanceof Error?error.message:'This beat cannot be applied.';
  return {status:'blocked',message:message.includes('Not enough source footage')?'This beat needs more footage at the join. Choose a nearer beat, or shorten the clips around this join to leave room.':message};
 }
}
/** Music evidence stays valid when paired trims move but total timing stays fixed. */
export function musicEvidenceKey(url:string|undefined,timing:{startMs:number;endMs?:number}|undefined,speed:number,durationFrames:number){
 return JSON.stringify([url,timing,speed,durationFrames]);
}
export function measuredSourceBound(current:number|undefined,trimEnd:number,measuredDuration:number|undefined){
 return Math.max(current??0,trimEnd,typeof measuredDuration==='number'&&Number.isFinite(measuredDuration)&&measuredDuration>0?measuredDuration:0);
}
