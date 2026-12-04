import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
const normalized=(text:string)=>text.trim().replace(/\s+/g,' ').toLowerCase();
/** Legacy cards can reuse a saved treatment without rewriting or regenerating their approved documents. */
export function directionCardSummary(direction:MasterStoryDraft,directions:MasterStoryDraft[]):string{
 const repeated=directions.filter(doc=>normalized(doc.narrative.concept)===normalized(direction.narrative.concept)).length>1;
 const text=(repeated?direction.narrative.treatment:direction.narrative.concept).trim().replace(/\s+/g,' ');
 if(text.length<=240)return text;
 return text.slice(0,237).replace(/\s+\S*$/,'')+'…';
}
