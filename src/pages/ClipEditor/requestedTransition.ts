import {CLIP_TRANSITION_TYPES} from '@/lib/storyCore/contracts/transition-catalog';
import {clipTransitionPlan,clipSourcesAtFrame} from '@/lib/storyCore/contracts/clip-transitions';
import {editManualTimeline,type ManualTimeline,type ManualJoin} from './manualTimeline';
export interface RequestedTransition {id:string;timeMs:number;type:ManualJoin['type'];durationMs:number}
export function addRequestedTransition(state:ManualTimeline,request:RequestedTransition,speed=1):{state:ManualTimeline;afterIndex:number}{
 if(!Number.isFinite(request.timeMs)||!Number.isFinite(request.durationMs)||request.durationMs<100||request.durationMs>1200||!Number.isFinite(speed)||speed<=0)throw Error('Choose a valid transition time and duration.');
 const sourceDurationMs=request.durationMs*speed;
 if(sourceDurationMs>1200)throw Error(`At this playback speed, choose a duration no longer than ${(1.2/speed).toFixed(2)} seconds.`);
 const supported:readonly string[]=CLIP_TRANSITION_TYPES;if(!supported.includes(request.type))throw Error('Choose a supported timeline transition.');
 const plan=clipTransitionPlan(state.sources,state.transitions),frame=Math.round(request.timeMs*speed*30/1000);
 if(frame<1||frame>=plan.durationFrames-1)throw Error('Place the transition inside the clip.');
 let index=plan.joins.findIndex(join=>Math.abs(join.offsetFrame-frame)<=1),next=state;
 if(index<0){const active=clipSourcesAtFrame(plan,frame).at(-1);if(!active)throw Error('No source at this time.');index=active.index;next=editManualTimeline(state,{type:'split',id:state.sources[index].instanceId,atMs:active.sourceTimeMs,newId:request.id});}
 const transitions=next.sources.slice(1).map((_,afterIndex)=>afterIndex===index?{afterIndex,type:request.type,durationMs:sourceDurationMs,preserveDuration:true}:next.transitions.find(join=>join.afterIndex===afterIndex)??{afterIndex,type:'cut' as const});
 const result={...next,transitions};const checked=clipTransitionPlan(result.sources,result.transitions);if(checked.joins[index].durationFrames<Math.round(sourceDurationMs*30/1000))throw Error('Choose a shorter transition or move it farther from the clip edge.');return {state:result,afterIndex:index};
}

/** Resize a junction effect without rolling, trimming or reordering its sources. */
export function resizeJunctionTransition(state:ManualTimeline,afterIndex:number,outputDurationMs:number,speed=1):ManualTimeline {
 if(!Number.isFinite(speed)||speed<=0||!Number.isFinite(outputDurationMs))throw Error('Choose a valid transition duration.');
 const plan=clipTransitionPlan(state.sources,state.transitions),join=plan.joins[afterIndex];
 if(!join?.durationFrames)throw Error('Select an existing transition.');
 const durationFrames=Math.round(outputDurationMs*speed*30/1000);
 if(durationFrames<3||durationFrames>36)throw Error('Keep the transition between 0.1 and 1.2 source seconds.');
 const next={...state,transitions:state.transitions.map(item=>item.afterIndex===afterIndex?{...item,durationMs:durationFrames*1000/30}:item)};
 const checked=clipTransitionPlan(next.sources,next.transitions);
 if(checked.joins[afterIndex].durationFrames!==durationFrames)throw Error('Choose a shorter transition for these clips.');
 return next;
}
