import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {approvedAuthorities,type FoundationPreparationTask,type StoryVisualAuthority} from '@/lib/storyCore/contracts/visual-continuity';

/** Planning requirements and available candidates are never counted as created artwork. */
export function generatedFoundationReferences(direction:MasterStoryDraft,board:StoryProductionWorkspace){return (board.visualAuthorities??[]).filter(value=>value.directionId===direction.id&&value.visual&&value.request?.status==='completed');}
export function foundationInventory(direction:MasterStoryDraft,board:StoryProductionWorkspace,tasks:FoundationPreparationTask[]){
 const approved=approvedAuthorities(direction,board),approvedIds=new Set(approved.map(value=>value.id));
 const key=(value:StoryVisualAuthority)=>`${value.visual!.kind}:${value.visual!.id}:${value.visual!.version}:${value.visual!.contentHash}`;
 const generated=generatedFoundationReferences(direction,board);
 return {generatedImages:new Set(generated.map(key)).size,approvedImages:new Set(approved.map(key)).size,proposalsToReview:new Set(generated.filter(value=>!approvedIds.has(value.id)).map(key)).size,plannedNeeds:new Set(tasks.map(task=>task.key)).size};
}
