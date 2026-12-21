import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

/** Older unresolved attempts do not mask a later saved result for the same appearance facets. */
export function foundationRequestSuperseded(board:StoryProductionWorkspace,directionId:string,authorityId:string,shotIds?:string[]){
 const authorities=(board.visualAuthorities??[]).filter(value=>value.directionId===directionId),index=authorities.findIndex(value=>value.id===authorityId),request=authorities[index];
 if(!request?.request||request.request.status==='completed'||request.request.status==='pending')return false;
 const scope=request.shotIds.filter(id=>!shotIds||shotIds.includes(id));if(!scope.length)return false;
 const facets=(purpose:string)=>purpose==='full_character_appearance'?['facial_identity','wardrobe_only']:[purpose];
 const history=(board.foundationBatches??[]).filter(batch=>batch.directionId===directionId).flatMap(batch=>batch.entries);
 const requestOrder=history.map(entry=>entry.requestId).lastIndexOf(request.request.id);
 const later=authorities.slice(index+1).filter(value=>{
  if(value.subjectId!==request.subjectId||!value.visual||!(value.request?.status==='completed'||!value.request&&value.approval))return false;
  const savedOrder=value.request?history.map(entry=>entry.requestId).lastIndexOf(value.request.id):-1;
  return requestOrder<0||!value.request||savedOrder>requestOrder;
 });
 return scope.every(id=>facets(request.purpose).every(facet=>later.some(value=>value.shotIds.includes(id)&&facets(value.purpose).includes(facet))));
}

/** Durable authorization and request scope determine the tile that is working. */
export function foundationTileProgress(board:StoryProductionWorkspace,directionId:string,subjectId:string,shotIds?:string[]){
 const matches=(ids:string[])=>!shotIds||ids.some(id=>shotIds.includes(id));
 const entries=(board.foundationBatches??[]).filter(batch=>batch.directionId===directionId).flatMap(batch=>batch.entries).filter(entry=>entry.subjectId===subjectId&&matches(entry.shotIds));
 const completed=new Set((board.visualAuthorities??[]).filter(value=>value.directionId===directionId&&value.subjectId===subjectId&&matches(value.shotIds)&&value.visual&&value.request?.status==='completed').map(value=>value.request!.id));
 for(const value of board.visualAuthorities??[])if(value.directionId===directionId&&value.subjectId===subjectId&&value.request&&foundationRequestSuperseded(board,directionId,value.id,shotIds))completed.add(value.request.id);
 const latestEntry=entries.at(-1),failed=latestEntry?.state==='failed'&&!completed.has(latestEntry.requestId)?latestEntry:undefined;
 const active=entries.find(entry=>!completed.has(entry.requestId)&&['generating','reconciling'].includes(entry.state))??entries.find(entry=>!completed.has(entry.requestId)&&entry.state==='queued');
 const request=[...(board.visualAuthorities??[])].reverse().find(value=>value.directionId===directionId&&value.subjectId===subjectId&&matches(value.shotIds)&&value.request&&value.request.status!=='completed'&&!completed.has(value.request.id)&&!entries.some(entry=>entry.requestId===value.request!.id&&entry.state==='failed')&&!foundationRequestSuperseded(board,directionId,value.id,shotIds));
 return {active,request,latestEntry,failed,label:active?.state==='queued'?'Queued':active?.state==='reconciling'?'Checking saved request':active?.state==='generating'||request?.request?.status==='pending'?'Generating reference':request?'Check saved request':undefined,failure:failed?.failure};
}
