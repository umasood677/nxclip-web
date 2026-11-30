import {clipTransitionPlan,type ClipJoin} from '@/lib/storyCore/contracts/clip-transitions';
import type {PreviewSequenceSource} from './sequencePreview';
export function sequenceReviewLabels(sources:Array<PreviewSequenceSource&{label?:string}>,joins:ClipJoin[],start:number,end:number,speed=1):string[] {
  const plan=clipTransitionPlan(sources,joins);
  return plan.sources.flatMap((source,index)=>{const offset=(index?plan.joins[index-1].offsetFrame:0)/plan.fps/speed;return offset<end&&(offset+plan.sourceFrames[index]/plan.fps/speed)>start?[source.label||`Clip ${index+1}`]:[];});
}
