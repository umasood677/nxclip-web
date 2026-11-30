import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import {assessBeatAlignment} from './beatAlignmentFeedback';
import type {ManualTimeline} from './manualTimeline';
import {matchFrameScore,motionMatchScore,type BeatCandidate,type FrameEvidence} from './transitionEvidence';

export interface AssistanceChange {index:number;beforeMs:number;afterMs:number;status:'changed'|'unchanged'|'skipped';reason:string}
export interface AssistanceResult {state:ManualTimeline;changes:AssistanceChange[]}
export interface JoinMatch {index:number;score:number;position:number;composition:number;colour:number;motion:number}
export interface AutomaticOptions {prepareFootage?:boolean;minimumDurationMs?:number}
const boundaryMs=(state:ManualTimeline,index:number,speed:number)=>junctionReviewFrame(state,index)*1000/30/speed;
export const sequenceDurationMs=(state:ManualTimeline,speed=1)=>clipTransitionPlan(state.sources,state.transitions).durationFrames*1000/30/speed;

/** Automatic preparation removes a small edge, never invents source frames or shortens an effect. */
function prepareEdge(state:ManualTimeline,index:number,amountMs:number,edge:'out'|'in',speed:number,minimumDurationMs:number):ManualTimeline|null {
 const amount=Math.round(amountMs*speed*30/1000)*1000/30;
 if(amount<1000/30-.001||amount>750*speed)return null;
 const next=structuredClone(state),source=next.sources[index+(edge==='in'?1:0)];
 if(edge==='out')source.outMs-=amount;else source.inMs+=amount;
 if(source.outMs-source.inMs<1000)return null;
 try{
  const before=clipTransitionPlan(state.sources,state.transitions),after=clipTransitionPlan(next.sources,next.transitions);
  if(after.joins.some((join,i)=>join.durationFrames!==before.joins[i].durationFrames)||sequenceDurationMs(next,speed)+.001<minimumDurationMs)return null;
  return next;
 }catch{return null;}
}

export function protectedAudioEndMs(items:unknown,durationMs:number):number {
 if(!Array.isArray(items))return 0;
 return items.reduce((end:number,item:unknown)=>{
  if(!item||typeof item!=='object')return end;
  const row=item as {type?:string;enabled?:boolean;endMs?:number};
  return ['voice','foley'].includes(row.type??'')&&row.enabled!==false?Math.max(end,typeof row.endMs==='number'&&Number.isFinite(row.endMs)?row.endMs:durationMs):end;
 },0);
}

/** All decisions are local, deterministic and draft-only. No source reordering. */
export function automaticallyAlignBeats(state:ManualTimeline,beats:BeatCandidate[],bounds:Record<string,number>,speed=1,options:AutomaticOptions={}):AssistanceResult {
 let next=state;
 const minimumDuration=Math.max(options.minimumDurationMs??0,sequenceDurationMs(state,speed)*.9);
 const changes:AssistanceChange[]=[];
 for(let index=0;index<state.sources.length-1;index++){
  const beforeMs=boundaryMs(next,index,speed);
  const nearby=beats.filter(beat=>Math.abs(beat.timeMs-beforeMs)<1500).sort((a,b)=>Math.abs(a.timeMs-beforeMs)-Math.abs(b.timeMs-beforeMs)||b.strength-a.strength||a.timeMs-b.timeMs);
  let outcome:AssistanceChange|undefined;
  for(const beat of nearby){
   if(Math.abs(beat.timeMs-beforeMs)<1000/30/speed/2){outcome={index,beforeMs,afterMs:beforeMs,status:'unchanged',reason:'Already on a music beat.'};break;}
   const assessment=assessBeatAlignment(next,index,beat.timeMs,bounds,speed);
   if(assessment.status==='blocked')continue;
   if(assessment.status==='ready')next=assessment.next;
   outcome={index,beforeMs,afterMs:boundaryMs(next,index,speed),status:assessment.status==='ready'?'changed':'unchanged',reason:assessment.status==='ready'?'Aligned to the nearest available music beat.':'Already on a music beat.'};break;
  }
  if(!outcome&&options.prepareFootage){
   for(const beat of nearby.filter(beat=>beat.timeMs<beforeMs)){
    const prepared=prepareEdge(next,index,beforeMs-beat.timeMs,'out',speed,minimumDuration);
    if(!prepared)continue;
    const afterMs=boundaryMs(prepared,index,speed),trim=(sequenceDurationMs(next,speed)-sequenceDurationMs(prepared,speed))/1000;
    next=prepared;outcome={index,beforeMs,afterMs,status:'changed',reason:`Automatically trimmed ${trim.toFixed(2)} s from clip ${index+1} to align this join. Effect preserved.`};break;
   }
  }
  changes.push(outcome??{index,beforeMs,afterMs:beforeMs,status:'skipped',reason:nearby.length?(options.prepareFootage?'Kept to protect existing speech, sound effects, clip length or transition duration.':'Not enough spare footage for a nearby beat, or the effect cannot keep its duration.'):'No music beat near this join.'});
 }
 return {state:next,changes};
}

export function junctionReviewFrame(state:ManualTimeline,index:number):number {
 const plan=clipTransitionPlan(state.sources,state.transitions),join=plan.joins[index];
 if(!join)throw Error('Choose a clip junction.');
 return join.preserveDuration?join.offsetFrame:join.transitionStartFrame+Math.floor(join.durationFrames/2);
}

export type FrameSampler=(contentId:string,timesMs:number[],signal:AbortSignal)=>Promise<FrameEvidence[]>;
async function measureJoins(states:ManualTimeline[],index:number,sample:FrameSampler,signal:AbortSignal):Promise<JoinMatch[]>{
 const left=states[0].sources[index],right=states[0].sources[index+1];
 const [a,b]=await Promise.all([
  sample(left.contentId,states.flatMap(state=>{const clip=state.sources[index];return [Math.max(clip.inMs,clip.outMs-200),Math.max(clip.inMs,clip.outMs-40)];}),signal),
  sample(right.contentId,states.flatMap(state=>{const clip=state.sources[index+1];return [Math.min(clip.outMs-40,clip.inMs+30),Math.min(clip.outMs-40,clip.inMs+190)];}),signal),
 ]);
 signal.throwIfAborted();
 return states.map((_,i)=>{const offset=i*2,visual=matchFrameScore(a[offset+1],b[offset]),motion=motionMatchScore(a[offset],a[offset+1],b[offset],b[offset+1]);return {index,...visual,motion,score:Math.round(visual.score*.8+motion*20)};});
}

/** Search nearby paired trims, requiring measured improvement over the existing join. */
export async function automaticallyMatchJoins(state:ManualTimeline,bounds:Record<string,number>,speed:number,sample:FrameSampler,signal:AbortSignal,onProgress?:(completed:number,total:number)=>void,lockedJoins:ReadonlySet<number>=new Set(),options:AutomaticOptions={}):Promise<AssistanceResult>{
 let next=state;
 const minimumDuration=Math.max(options.minimumDurationMs??0,sequenceDurationMs(state,speed)*.9);
 const changes:AssistanceChange[]=[];
 for(let index=0;index<state.sources.length-1;index++){
  signal.throwIfAborted();
  const beforeMs=boundaryMs(next,index,speed);
  if(lockedJoins.has(index)){changes.push({index,beforeMs,afterMs:beforeMs,status:'unchanged',reason:'Music beat alignment kept.'});onProgress?.(index+1,state.sources.length-1);continue;}
  const candidates=[-250,250,-500,500].map(delta=>assessBeatAlignment(next,index,beforeMs+delta,bounds,speed)).filter(candidate=>candidate.status==='ready');
  if(options.prepareFootage&&!lockedJoins.has(index))for(const amount of [250,500])for(const edge of ['out','in'] as const){
   const prepared=prepareEdge(next,index,amount,edge,speed,minimumDuration);
   if(prepared)candidates.push({status:'ready',next:prepared,message:`Automatically trimmed ${amount/1000} s from ${edge==='out'?'the outgoing clip':'the incoming clip'}.`});
  }
  if(!candidates.length){changes.push({index,beforeMs,afterMs:beforeMs,status:'skipped',reason:'No spare footage for a matching adjustment. Existing join kept.'});onProgress?.(index+1,state.sources.length-1);continue;}
  const measured=await measureJoins([next,...candidates.map(candidate=>candidate.next)],index,sample,signal),baseline=measured[0];
  let best=baseline.score,bestState:ManualTimeline|undefined;
  for(const [i,candidate] of candidates.entries()){
   if(candidate.status!=='ready')continue;
   const score=measured[i+1].score;
   if(score>=65&&score>=baseline.score+3&&score>best){best=score;bestState=candidate.next;}
  }
  const trimmed=bestState?sequenceDurationMs(next,speed)-sequenceDurationMs(bestState,speed):0;
  if(bestState)next=bestState;
  changes.push({index,beforeMs,afterMs:boundaryMs(next,index,speed),status:bestState?'changed':'unchanged',reason:bestState?`Visual match improved from ${baseline.score}% to ${best}%.${trimmed>.001?` Automatically trimmed ${(trimmed/1000).toFixed(2)} s.`:''}`:'No stronger nearby match. Existing join kept.'});
  onProgress?.(index+1,state.sources.length-1);
 }
 return {state:next,changes};
}

/** Combined mode prioritizes music timing; visual matching cannot undo an aligned beat. */
export function combineAssistanceResults(beats:AssistanceResult,matches:AssistanceResult):AssistanceResult {
 return {state:matches.state,changes:matches.changes.map(change=>{
  const beat=beats.changes.find(item=>item.index===change.index);
  return beat&&beat.status!=='skipped'?beat:change;
 })};
}
