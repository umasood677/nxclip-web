import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

/** Saved shot states, scoped to the current direction and its canonical timeline. */
export function productionProgress(direction:MasterStoryDraft,board:StoryProductionWorkspace){
 const groups={source:[] as string[],animated:[] as string[],approved:[] as string[],waiting:[] as string[],review:[] as string[],active:[] as string[]};
 for(const item of direction.timeline.tracks[0].items){
  const id=item.binding.shot.id,row=board.shots.find(row=>row.directionId===direction.id&&row.shotId===id);
  if(row?.visual&&row.visualApproval)groups.source.push(id);
  const pending=!!row?.animationRequest&&row.animationRequest.status!=='completed'&&!row.animationRequest.notSubmitted;
  if(pending)groups.active.push(id);
  if(row?.animation&&!pending){groups.animated.push(id);if(row.animationApproval)groups.approved.push(id);else groups.review.push(id);}
  if(row?.visual&&row.visualApproval&&!row.animation&&!pending)groups.waiting.push(id);
 }
 return {...groups,total:direction.timeline.tracks[0].items.length};
}

/** Admission feedback expires when saved animation results cover the whole timeline. */
export function productionRequestNotice(direction:MasterStoryDraft,board:StoryProductionWorkspace,message:string){
 if(!/^(Animation requests saved\.|Animation requests submitted\.)/.test(message))return message;
 const progress=productionProgress(direction,board);return progress.total>0&&progress.animated.length===progress.total?'':message;
}

/** Canonical playback scope is independent of generation/approval checkboxes. */
export function readyAnimationTimelineItems(direction:MasterStoryDraft,board:StoryProductionWorkspace){
 return direction.timeline.tracks[0].items.filter(item=>{const row=board.shots.find(value=>value.directionId===direction.id&&value.shotId===item.binding.shot.id);return !!row?.animation&&(!row.animationRequest||row.animationRequest.status==='completed'||row.animationRequest.notSubmitted===true);});
}
export function animationRequestMessage(directionId:string,shotIds:string[],board:StoryProductionWorkspace){
 const ids=[...new Set(shotIds)],existing=ids.filter(id=>board.shots.some(row=>row.directionId===directionId&&row.shotId===id&&row.animation)).length;
 if(existing>0&&existing<ids.length)return 'Generating and regenerating animations…';
 return `${existing?'Regenerating':'Generating'} ${ids.length===1?'animation':'animations'}…`;
}
