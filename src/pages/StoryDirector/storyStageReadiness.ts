import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {storyConceptIsCurrent,type StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyboardReadiness} from '@/lib/storyCore/contracts/storyboard';
export type StoryStageCompletion={directions:boolean;storyboard:boolean;production:boolean};
export const EMPTY_STAGE_COMPLETION:StoryStageCompletion={directions:false,storyboard:false,production:false};
/** Completion is a projection of current saved approvals, never a record of navigation. */
export function storyStageCompletion(board:StoryProductionWorkspace|null|undefined,directions:MasterStoryDraft[],activeDirectionId=board?.selectedDirectionIds[0]):StoryStageCompletion{
 const approved=storyDirectionsApproved(board,directions);
 if(!board||!approved)return {...EMPTY_STAGE_COMPLETION};
 // Direction selection authorizes alternatives; production readiness belongs to the active treatment.
 const selected=activeDirectionId&&board.selectedDirectionIds.includes(activeDirectionId)?[directions.find(doc=>doc.id===activeDirectionId)]:[];
 if(!selected.length)return {directions:approved,storyboard:false,production:false};
 const storyboard=selected.every(doc=>!!doc&&storyboardReadiness(doc,board).storyboardReady&&doc.shots.every(shot=>{
  const row=board.shots.find(row=>row.directionId===doc.id&&row.shotId===shot.id);
  return row?.method==='footage'?!!row.animation&&row.animationApproval?.contentHash===storyFingerprint({animation:row.animation,shotId:shot.id,directionId:doc.id}):!!row?.visual&&row.visualApproval?.contentHash===storyFingerprint({visual:row.visual,shotId:shot.id,directionId:doc.id});
 }));
 const production=storyboard&&selected.every(doc=>!!doc&&doc.shots.every(shot=>{
  const row=board.shots.find(row=>row.directionId===doc.id&&row.shotId===shot.id);
  return !!row?.animation&&(!row.animationRequest||row.animationRequest.status==='completed')&&row.animationApproval?.contentHash===storyFingerprint({animation:row.animation,shotId:shot.id,directionId:doc.id});
 }));
 return {directions:approved,storyboard,production};
}
export function storyDirectionsApproved(board:StoryProductionWorkspace|null|undefined,directions:MasterStoryDraft[]){
 if(!board?.selectedDirectionIds.length)return false;
 return !board.directionReviewRequired||board.selectedDirectionIds.every(id=>{const doc=directions.find(d=>d.id===id);return !!doc&&!!board.directionApprovals?.some(a=>a.directionId===id&&a.directionHash===storyFingerprint(doc))&&(board.directionMode!=='artwork'||storyConceptIsCurrent(doc,board.directionConcepts?.find(c=>c.directionId===id)));});
}
