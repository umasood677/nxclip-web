import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
export const VISUAL_PROVIDER_ACCESS_DENIED='Vertex rejected this image request (403). Review the provider denial before authorizing another attempt. Saved references and media are retained.';
export const VISUAL_BILLING_ELIGIBILITY='Google rejected this request’s billing or region eligibility (403). Review the provider details before another attempt. Saved media is kept.';
export const VISUAL_BATCH_INTERRUPTED='The connection was interrupted. Check AI Activity for the saved shot status.';
/** Read the exact interrupted batch, never infer failure from a dropped HTTP response. */
export function visualBatchRecoveryMessage(board:StoryProductionWorkspace|undefined,batchId:string,directionId:string){
 const batch=board?.visualBatches?.find(value=>value.id===batchId&&value.directionId===directionId);
 if(!batch)return board?.visualBatches?.some(value=>value.id===batchId)?'':VISUAL_BATCH_INTERRUPTED;
 if(batch.entries.length&&batch.entries.every(entry=>entry.state==='completed'))return '';
 if(batch.entries.some(entry=>entry.denialReason==='BILLING_ELIGIBILITY'))return VISUAL_BILLING_ELIGIBILITY;
 if(batch.entries.some(entry=>entry.failureCode==='PROVIDER_ACCESS_DENIED'))return VISUAL_PROVIDER_ACCESS_DENIED;
 if(batch.entries.some(entry=>['generating','reconciling'].includes(entry.state)))return 'Checking saved generation progress. Open AI Activity for shot status.';
 if(batch.entries.some(entry=>entry.state==='queued'))return 'Some selected shots are waiting. Use Resume authorized batch to continue.';
 return 'Some visuals could not finish. Open AI Activity to review the affected shots; successful artwork is kept.';
}
export function visualProviderFailure(board:StoryProductionWorkspace|undefined,directionId?:string){
 const batch=[...(board?.visualBatches??[])].reverse().find(value=>!directionId||value.directionId===directionId);
 return batch?.entries.some(entry=>entry.denialReason==='BILLING_ELIGIBILITY')?VISUAL_BILLING_ELIGIBILITY:batch?.entries.some(entry=>entry.failureCode==='PROVIDER_ACCESS_DENIED')?VISUAL_PROVIDER_ACCESS_DENIED:undefined;
}
