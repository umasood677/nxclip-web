import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

export type AnimationRecovery={status:string;board:StoryProductionWorkspace};
export type AnimationResult=StoryProductionWorkspace|AnimationRecovery;
type Request={directionId:string;shotId:string;requestId:string};

/** Recover only the already authorized request; never replay an execute call. */
export function retainedAnimationResult(board:StoryProductionWorkspace|null,request:Request):AnimationResult|undefined{
 const row=board?.shots.find(row=>row.directionId===request.directionId&&row.shotId===request.shotId);
 if(!board||row?.animationRequest?.id!==request.requestId)return;
 if(row.animationRequest.notSubmitted)return {status:'not-submitted',board};
 return row.animationRequest.status==='completed'&&row.animation?board:{status:row.animationRequest.status,board};
}
export async function submitAnimationOnce(request:Request,execute:()=>Promise<AnimationResult>,load:()=>Promise<StoryProductionWorkspace|null>,onInterrupted?:()=>void):Promise<AnimationResult>{
 try{return await execute();}catch(error){
  const retained=retainedAnimationResult(await load().catch(()=>null),request);
  if(retained){onInterrupted?.();return retained;}
  throw error;
 }
}
