import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

export function latestFoundationRequest(board:StoryProductionWorkspace,directionId:string,subjectId:string){
 const latest=[...(board.visualAuthorities??[])].reverse().find(value=>value.directionId===directionId&&value.subjectId===subjectId);
 return latest?.request&&latest.request.status!=='completed'?latest:undefined;
}
/** Legacy domain splits retain a request ID even when their authority ID differs. */
export function failedFoundationRequests(board:StoryProductionWorkspace,directionId:string){
 return new Set((board.foundationBatches??[]).filter(batch=>batch.directionId===directionId).flatMap(batch=>batch.entries.filter(entry=>entry.state==='failed').map(entry=>entry.requestId)));
}
