import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

/** Continue only the server-authorized batch. Never quote, replace IDs or retry failed entries. */
export async function continueVisualBatch(initial:StoryProductionWorkspace,batchId:string,resume:(batchId:string)=>Promise<StoryProductionWorkspace>,accept:(board:StoryProductionWorkspace)=>void){
 let board=initial;
 const signature=(value:StoryProductionWorkspace)=>{
  const batch=value.visualBatches?.find(item=>item.id===batchId);
  return JSON.stringify(batch?.entries.map(entry=>{const row=value.shots.find(shot=>shot.directionId===batch!.directionId&&shot.shotId===entry.shotId);return [entry.requestId,entry.state,entry.failureCode,row?.imageRequest?.id,row?.imageRequest?.status,row?.visual?.id];}));
 };
 // Twelve admitted shots, plus bounded reconciliation transitions. No polling or network-error retry.
 for(let step=0;step<24;step++){
  const batch=board.visualBatches?.find(item=>item.id===batchId);
  if(!batch||!batch.entries.some(entry=>['queued','generating','reconciling'].includes(entry.state))||batch.entries.some(entry=>entry.failureCode==='PROVIDER_ACCESS_DENIED'))return board;
  const before=signature(board);
  board=await resume(batchId);accept(board);
  if(signature(board)===before)return board;
 }
 return board;
}
