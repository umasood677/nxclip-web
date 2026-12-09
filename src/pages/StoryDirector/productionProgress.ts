import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

/** Saved shot states, scoped to the current direction and its canonical timeline. */
export function productionProgress(direction:MasterStoryDraft,board:StoryProductionWorkspace){
 const groups={source:[] as string[],animated:[] as string[],approved:[] as string[],waiting:[] as string[],review:[] as string[],active:[] as string[]};
 for(const item of direction.timeline.tracks[0].items){
  const id=item.binding.shot.id,row=board.shots.find(row=>row.directionId===direction.id&&row.shotId===id);
  if(row?.visual&&row.visualApproval)groups.source.push(id);
  const pending=!!row?.animationRequest&&row.animationRequest.status!=='completed';
  if(pending)groups.active.push(id);
  if(row?.animation&&!pending){groups.animated.push(id);if(row.animationApproval)groups.approved.push(id);else groups.review.push(id);}
  if(row?.visual&&row.visualApproval&&!row.animation&&!pending)groups.waiting.push(id);
 }
 return {...groups,total:direction.timeline.tracks[0].items.length};
}
