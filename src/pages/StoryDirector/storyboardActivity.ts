import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {previewKey,visualPhase,visualPhaseLabel,type VisualActivityReceipt,type PreviewDelivery,type VisualPhase} from './storyVisualActivity';
import {VISUAL_BILLING_ELIGIBILITY,VISUAL_PROVIDER_ACCESS_DENIED} from './visualProviderFailure';

export function storyboardNeedsReconciliation(board:StoryProductionWorkspace|undefined,receipt?:VisualActivityReceipt){
 if(!board)return false;
 const entries=(board.visualBatches??[]).flatMap(batch=>batch.entries),terminal=(requestId:string)=>entries.some(entry=>entry.requestId===requestId&&['completed','failed'].includes(entry.state));
 if(receipt&&!board.visualBatches?.some(batch=>batch.id===receipt.id)&&Number.isFinite(receipt.createdAt)&&Date.now()-receipt.createdAt>=0&&Date.now()-receipt.createdAt<300000)return true;
 return !!board.visualAuthorities?.some(value=>value.request?.status==='pending')||entries.some(entry=>['queued','generating','reconciling'].includes(entry.state))||board.shots.some(row=>row.imageRequest&&row.imageRequest.status!=='completed'&&!terminal(row.imageRequest.id))||!!receipt?.items.some(item=>item.submitted&&!terminal(item.requestId)&&!board.shots.some(row=>row.directionId===receipt.directionId&&row.imageRequest?.id===item.requestId));
}

/** Current shot outcomes come from the workspace, not only the last browser batch receipt. */
export function storyboardActivity(direction:MasterStoryDraft,board:StoryProductionWorkspace,local:{receipt?:VisualActivityReceipt;running:boolean;phase?:'authorizing'|'resuming'|'generating';delivery:Record<string,PreviewDelivery>;provider:Record<string,string>}){
 return direction.shots.flatMap(shot=>{
  const row=board.shots.find(value=>value.directionId===direction.id&&value.shotId===shot.id);
  const batch=[...(board.visualBatches??[])].reverse().find(value=>value.directionId===direction.id&&value.entries.some(entry=>entry.shotId===shot.id)),entry=batch?.entries.find(value=>value.shotId===shot.id);
  const item=local.receipt?.directionId===direction.id?local.receipt.items.find(value=>value.shotId===shot.id):undefined;
  const presentationItem=entry&&item?.requestId!==entry.requestId?undefined:item;
  let phase:VisualPhase=visualPhase(row,presentationItem,local.running,local.delivery[previewKey(row)],local.provider[row?.imageRequest?.id??item?.requestId??'']);
  if(entry?.state==='failed')phase=entry.failureCode==='BLOCKED_PROVIDER_ACCESS'?'not-submitted':'failed';
  else if(entry?.state==='queued')phase='queued';
  else if(entry?.state==='reconciling')phase='checking';
  else if(entry?.state==='generating'&&row?.imageRequest?.status!=='completed')phase='generating';
  if(local.running&&item&&local.phase&&local.phase!=='generating')phase=local.phase;
  const denied=phase==='failed'&&entry?.failureCode==='PROVIDER_ACCESS_DENIED';
  const detail=denied?(entry?.denialReason==='BILLING_ELIGIBILITY'?VISUAL_BILLING_ELIGIBILITY:VISUAL_PROVIDER_ACCESS_DENIED):phase==='not-submitted'?(entry?.failureCode==='BLOCKED_PROVIDER_ACCESS'?'Not submitted after another shot was rejected. Review the blocking request first.':'The saved authorization needs checking. No provider submission is confirmed.'):phase==='failed'?'This attempt could not complete. Saved artwork is kept; review its request before a new estimate.':undefined;
  return [{id:shot.id,title:shot.title,phase,label:denied?'Provider rejected request (403)':phase==='not-submitted'?'Not submitted':phase==='planned'?'Not started':visualPhaseLabel[phase],detail,retryable:!denied&&phase!=='not-submitted',row}];
 });
}
