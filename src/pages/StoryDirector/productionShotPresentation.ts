import type {PlanningShot} from '@/lib/storyCore/contracts/planning';
import type {StoryProducedShot} from '@/lib/storyCore/contracts/production';
import type {AnimationProgressDisplay} from './AnimationBakingProgress';
import type {AnimationMethod} from './AnimationMethodReview';

/** Presentation only. An unresolved durable request always blocks a new paid attempt. */
export function productionShotPresentation(row:StoryProducedShot|undefined,progress?:AnimationProgressDisplay){
 const unresolved=!!row?.animationRequest&&row.animationRequest.status!=='completed'&&!row.animationRequest.notSubmitted;
 if(unresolved)return {state:progress?.phase==='failed'?'failed':row?.animationRequest?.status==='review-required'||progress?.connectionInterrupted?'reconcile':'generating',label:progress?.phase==='failed'?'Generation interrupted':row?.animationRequest?.status==='review-required'||progress?.connectionInterrupted?'Check saved request':'Generating',canGenerate:false,canApprove:false} as const;
 if(row?.animationApproval&&row.animation)return {state:'approved',label:'Approved',canGenerate:!!row.visualApproval,canApprove:false} as const;
 if(row?.animation)return {state:'review',label:'Ready to review',canGenerate:!!row.visualApproval,canApprove:true} as const;
 return {state:'waiting',label:row?.visualApproval?'Ready to animate':'Visual approval needed',canGenerate:!!row?.visualApproval,canApprove:false} as const;
}

/** A deterministic suggestion from the approved motion brief, never an execution decision. */
export function recommendedAnimationMethod(shot:PlanningShot):{method:AnimationMethod;reason:string}{
 const motion=[shot.cinematography.action,shot.cinematography.environmentAction,shot.cinematography.motion].filter(Boolean).join(' ');
 if(/static (title|graphic)|title card|hold (the )?still/i.test(motion))return {method:'composition',reason:'The brief calls for a held graphic or still.'};
 if(shot.characters.length||/waves|rain|wind|walk|turn|gesture|breath|movement|puls/i.test(motion))return {method:'i2v',reason:'The brief includes character or environmental movement.'};
 return {method:'camera',reason:'Camera movement can present the approved still.'};
}

export const productionMethodLabel=(method:StoryProducedShot['method']|AnimationMethod)=>method==='footage'?'Existing Footage':method==='i2v'?'AI Image-to-Video':method==='composition'?'Static Composition':'Camera Motion';

export function productionTimelineGeometry(items:ReadonlyArray<{durationFrames:number}>,zoom:number){
 const total=items.reduce((sum,item)=>sum+item.durationFrames,0);
 // Timeline cards use a uniform visual rhythm; their printed timecodes preserve exact timing.
 return {minimumWidth:items.length*160*zoom,weights:items.map(()=>1),total};
}

/** Map exact frame time into an equal-width shot sequence, including shot boundaries. */
export function productionTimelinePosition(items:ReadonlyArray<{startFrame:number;durationFrames:number}>,frame:number){
 if(!items.length)return 0;
 const total=items.reduce((sum,item)=>sum+item.durationFrames,0),bounded=Math.max(0,Math.min(total,frame));
 let elapsed=0;
 for(let index=0;index<items.length;index++){
  const item=items[index],end=elapsed+item.durationFrames;
  if(bounded<=end||index===items.length-1)return (index+Math.max(0,Math.min(1,(bounded-elapsed)/Math.max(1,item.durationFrames))))/items.length;
  elapsed=end;
 }
 return 1;
}
