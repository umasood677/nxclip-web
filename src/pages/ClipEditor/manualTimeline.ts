import {transitionOptions,type ClipTransitionType,type TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import { clipTransitionPlan } from '@/lib/storyCore/contracts/clip-transitions';
import {validateTimelineIR} from '@/lib/storyCore/contracts/validation';
import {frameToMilliseconds} from '@/lib/storyCore/contracts/timing';
export interface ManualClip {instanceId:string;contentId:string;label?:string;order:number;inMs:number;outMs:number}
export interface ManualJoin extends TransitionOptions {afterIndex:number;type:ClipTransitionType;durationMs?:number;preserveDuration?:boolean}
export interface ManualTimeline {sources:ManualClip[];transitions:ManualJoin[]}
/** Read the server's validated sequence contract; legacy projects keep their
 * existing Compose adapter until they have explicit immutable source bindings. */
export function manualTimelineFromIR(input:unknown):ManualTimeline{
  const ir=validateTimelineIR(input),tracks=ir.tracks.filter(track=>track.kind==='video');
  if(ir.tracks.some(track=>track.kind!=='video'&&track.items.length>0))throw new Error('This sequence has additional tracks and requires its original editor adapter.');
  if(tracks.length!==1||ir.output.frameRate.numerator!==30||ir.output.frameRate.denominator!==1)throw new Error('Unsupported Clip Studio sequence contract.');
  const items=[...tracks[0].items].sort((a,b)=>a.startFrame-b.startFrame);
  const sources=items.map((item,order)=>{
    const asset=ir.assets.find(candidate=>candidate.id===item.assetId);
    if(!asset||asset.mediaType!=='video'||asset.source.policy!=='pinned'||!asset.frameRate||item.transform||item.keyframes.length||item.sourceInFrame===undefined||item.sourceDurationFrames===undefined)throw new Error('This sequence requires its original editor adapter.');
    const inMs=frameToMilliseconds(item.sourceInFrame,asset.frameRate);
    return {instanceId:item.id,contentId:asset.source.id,order,inMs,outMs:inMs+frameToMilliseconds(item.sourceDurationFrames,asset.frameRate)};
  });
  const transitions=ir.transitions.map(join=>({...transitionOptions(join),afterIndex:items.findIndex(item=>item.id===join.fromItemId),type:join.type,durationMs:frameToMilliseconds(join.durationFrames,ir.output.frameRate),...(join.preserveDuration?{preserveDuration:true}:{})}));
  const plan=clipTransitionPlan(sources,transitions);
  if(plan.durationFrames!==ir.output.durationFrames)throw new Error('Sequence duration differs from its saved contract.');
  return {sources,transitions};
}
export type TimelineCommand = {type:'split';id:string;atMs:number;newId:string}|{type:'duplicate';id:string;newId:string}|{type:'delete';id:string}|{type:'move';id:string;delta:-1|1}|{type:'trim';id:string;inMs:number;outMs:number};
export function editManualTimeline(state:ManualTimeline,command:TimelineCommand):ManualTimeline {
  const sources=structuredClone(state.sources),index=sources.findIndex(s=>s.instanceId===command.id),source=sources[index];
  if(!source)throw new Error('Choose a source clip');
  if(command.type==='split') {
    const atMs=Math.round(command.atMs*30/1000)*1000/30;
    if(atMs-source.inMs<1000/30||source.outMs-atMs<1000/30)throw new Error('Place the split inside the source range');
    sources.splice(index,1,{...source,outMs:atMs},{...source,instanceId:command.newId,inMs:atMs});
  } else if(command.type==='duplicate')sources.splice(index+1,0,{...source,instanceId:command.newId});
  else if(command.type==='delete'){if(sources.length===1)throw new Error('Keep at least one source');sources.splice(index,1);}
  else if(command.type==='move') {const target=index+command.delta;if(target<0||target>=sources.length)return state;[sources[index],sources[target]]=[sources[target]!,source];}
  else {if(!Number.isFinite(command.inMs)||!Number.isFinite(command.outMs)||command.inMs<0||command.outMs-command.inMs<1000/30)throw new Error('Choose a valid source range');sources[index]={...source,inMs:command.inMs,outMs:command.outMs};}
  const oldJoins=new Map(state.transitions.map(join=>[`${state.sources[join.afterIndex]?.instanceId}:${state.sources[join.afterIndex+1]?.instanceId}`,join]));
  // The second half inherits the original clip's outgoing junction. The new
  // internal junction is a cut; incoming and unrelated junctions keep their IDs.
  if(command.type==='split') {
    const successor=state.sources[index+1];
    const outgoing=successor&&oldJoins.get(`${source.instanceId}:${successor.instanceId}`);
    if(outgoing)oldJoins.set(`${command.newId}:${successor.instanceId}`,outgoing);
  }
  const next={sources:sources.map((s,order)=>({...s,order})),transitions:sources.slice(1).map((source,i)=>({...oldJoins.get(`${sources[i]!.instanceId}:${source.instanceId}`),afterIndex:i,type:oldJoins.get(`${sources[i]!.instanceId}:${source.instanceId}`)?.type??'cut' as const}))};
  const nextPlan=clipTransitionPlan(next.sources,next.transitions);
  if(command.type==='split') {
    const previousPlan=clipTransitionPlan(state.sources,state.transitions);
    if(previousPlan.joins.some((join,i)=>nextPlan.joins[i>=index?i+1:i]?.durationFrames!==join.durationFrames))
      throw new Error('Place the cut farther from the existing transition to keep its duration.');
  }
  return next;
}
