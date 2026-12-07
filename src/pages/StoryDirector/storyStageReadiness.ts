import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {storyConceptIsCurrent,type StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
export function storyDirectionsApproved(board:StoryProductionWorkspace|null|undefined,directions:MasterStoryDraft[]){
 if(!board?.selectedDirectionIds.length)return false;
 return !board.directionReviewRequired||board.selectedDirectionIds.every(id=>{const doc=directions.find(d=>d.id===id);return !!doc&&!!board.directionApprovals?.some(a=>a.directionId===id&&a.directionHash===storyFingerprint(doc))&&(board.directionMode!=='artwork'||storyConceptIsCurrent(doc,board.directionConcepts?.find(c=>c.directionId===id)));});
}
