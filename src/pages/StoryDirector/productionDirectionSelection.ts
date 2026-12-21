import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {storyStageCompletion} from './storyStageReadiness';

type SelectionStorage=Pick<Storage,'getItem'|'setItem'>;
/** A selector value must never display another document through a first-plan fallback. */
export async function loadProductionDirection(board:StoryProductionWorkspace,directionId:string,read:(id:string)=>Promise<MasterStoryDraft>){
 if(!board.selectedDirectionIds.includes(directionId)||!board.directions.some(ref=>ref.id===directionId))throw Error('This direction is not selected for production. Review the approved direction selection.');
 const document=await read(directionId);
 if(document.id!==directionId||document.projectId!==board.projectId||document.ownerId!==board.ownerId)throw Error('The returned direction does not match this story selection. Your current workspace is unchanged.');
 return document;
}
const key=(ownerId:string,masterId:string)=>`nxclip.production.direction.${ownerId}.${masterId}`;

export function readProductionDirection(ownerId:string,masterId:string,storage?:SelectionStorage,session?:SelectionStorage):string|undefined{
  try {
    return (storage??globalThis.localStorage).getItem(key(ownerId,masterId))??
      (session??globalThis.sessionStorage).getItem('nxclip.production.direction.'+masterId)??undefined;
  } catch {return undefined;}
}

export function rememberProductionDirection(ownerId:string,masterId:string,directionId:string,storage?:SelectionStorage):void{
  try {(storage??globalThis.localStorage).setItem(key(ownerId,masterId),directionId);} catch {/* Saved media and approvals never depend on browser storage. */}
}

/** Viewing a treatment never changes approval, media, or paid execution state. */
export function resolveProductionDirection(board:StoryProductionWorkspace,directions:MasterStoryDraft[],retained?:string):string{
  const available=board.selectedDirectionIds.filter(id=>directions.some(doc=>doc.id===id));
  if(retained&&available.includes(retained))return retained;
  const progress=(id:string)=>{
    const doc=directions.find(doc=>doc.id===id)!;
    const completion=storyStageCompletion(board,directions,id);
    const rows=board.shots.filter(row=>row.directionId===id&&doc.shots.some(shot=>shot.id===row.shotId));
    return [Number(completion.production),Number(completion.storyboard),rows.filter(row=>row.animation).length,
      rows.filter(row=>row.visual&&row.visualApproval?.contentHash===storyFingerprint({visual:row.visual,shotId:row.shotId,directionId:id})).length,
      rows.filter(row=>row.visual).length];
  };
  return available.reduce((best,id)=>{
    if(!best)return id;
    const left=progress(id),right=progress(best),difference=left.findIndex((score,index)=>score!==right[index]);
    return difference>=0&&left[difference]>right[difference]?id:best;
  },'');
}
