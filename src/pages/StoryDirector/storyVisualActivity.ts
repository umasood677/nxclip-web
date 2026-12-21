import type {StoryProducedShot} from '@/lib/storyCore/contracts/production';
export type PreviewDelivery='loading'|'ready'|'error';
export type VisualPhase='planned'|'authorizing'|'resuming'|'queued'|'generating'|'checking'|'loading'|'ready'|'approved'|'failed'|'preview-error'|'not-submitted';
export const visualPhaseLabel:Record<VisualPhase,string>={planned:'Planned',authorizing:'Starting approved generation',resuming:'Resuming approved batch',queued:'Queued',generating:'Generating',checking:'Checking generation status',loading:'Loading preview',ready:'Ready to review',approved:'Approved',failed:'Failed — review','preview-error':'Preview unavailable','not-submitted':'Not started'};
export type ActivityItem={shotId:string;title:string;requestId:string;submitted:boolean;instruction?:string;baseRequestId?:string};
/** Presentation receipt only. Quotes and paid consent are never stored or replayed. */
export type VisualActivityReceipt={id:string;ownerId:string;masterId:string;directionId:string;directionHash:string;storyTitle:string;directionTitle:string;style:string;items:ActivityItem[];createdAt:number};
export const previewKey=(row:StoryProducedShot|undefined)=>row?.visual?[row.visual.id,row.visual.version,row.visual.contentHash].join(':'):'';
export function visualPhase(row:StoryProducedShot|undefined,item:ActivityItem|undefined,running:boolean,delivery:PreviewDelivery|undefined,providerStatus?:string):VisualPhase{
 if(providerStatus==='released')item=undefined;
 const matching=!!item&&row?.imageRequest?.id===item.requestId;
 if(providerStatus==='failed'&&row?.imageRequest?.status!=='completed')return 'failed';
 if(item&&!item.submitted&&(running||row?.imageRequest?.status!=='completed'||!row.visual))return running?'queued':'not-submitted';
 if(item?.submitted&&!matching&&row?.imageRequest?.id===item.baseRequestId)return running?'queued':'checking';
 if(item?.submitted&&!matching&&!row?.imageRequest)return running?'queued':'checking';
 if(row?.imageRequest?.status==='pending'||matching&&row?.imageRequest?.status==='review-required'||item?.submitted&&!matching){if(providerStatus==='queued')return 'queued';return row?.imageRequest?.status==='pending'||['running','processing','generating'].includes(providerStatus??'')?'generating':'checking';}
 if(row?.imageRequest?.status==='review-required')return 'checking';
 if(row?.method==='footage'&&row.animation)return row.animationApproval?'approved':'ready';
 if(row?.visual){if(delivery==='error')return 'preview-error';if(delivery!=='ready')return 'loading';return row.visualApproval?'approved':'ready';}
 return 'planned';
}
export function batchGenerated(receipt:VisualActivityReceipt,rows:StoryProducedShot[]){return receipt.items.filter(item=>rows.some(row=>row.directionId===receipt.directionId&&row.shotId===item.shotId&&row.imageRequest?.id===item.requestId&&row.imageRequest.status==='completed'&&row.visual)).length;}
export const visualLocked=(phase:VisualPhase)=>['authorizing','resuming','queued','generating','checking'].includes(phase);
export function newerWorkspace<T extends {version:number}>(current:T|null,next:T):T{return current&&current.version>next.version?current:next;}
/** Reopening restores display context only; unknown fields (including consent) are discarded. */
export function restoreActivityReceipt(value:unknown,ownerId:string|undefined,masterId:string,now=Date.now()):VisualActivityReceipt|undefined{
 if(!value||typeof value!=='object')return;const candidate=value as VisualActivityReceipt;
 if(candidate.ownerId!==ownerId||candidate.masterId!==masterId||!Number.isFinite(candidate.createdAt)||candidate.createdAt>now+60000||now-candidate.createdAt>7*86400000||!['id','directionId','directionHash','storyTitle','directionTitle','style'].every(key=>typeof candidate[key as keyof VisualActivityReceipt]==='string'&&(candidate[key as keyof VisualActivityReceipt] as string).length<=2000)||!Array.isArray(candidate.items)||!candidate.items.length||candidate.items.length>36)return;
 if(candidate.items.some(item=>!item||!['shotId','title','requestId'].every(key=>typeof item[key as keyof ActivityItem]==='string'&&(item[key as keyof ActivityItem] as string).length<=2000)||typeof item.submitted!=='boolean'||item.instruction!==undefined&&(typeof item.instruction!=='string'||item.instruction.length>2000)||item.baseRequestId!==undefined&&typeof item.baseRequestId!=='string')||new Set(candidate.items.map(item=>item.shotId)).size!==candidate.items.length||new Set(candidate.items.map(item=>item.requestId)).size!==candidate.items.length)return;
 return {id:candidate.id,ownerId:candidate.ownerId,masterId:candidate.masterId,directionId:candidate.directionId,directionHash:candidate.directionHash,storyTitle:candidate.storyTitle,directionTitle:candidate.directionTitle,style:candidate.style,createdAt:candidate.createdAt,items:candidate.items.map(({shotId,title,requestId,submitted,instruction,baseRequestId})=>({shotId,title,requestId,submitted,...(instruction!==undefined?{instruction}:{}),...(baseRequestId?{baseRequestId}:{})}))};
}
