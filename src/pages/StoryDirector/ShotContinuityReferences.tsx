import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {shotContinuityReferences,type ContinuityPurpose} from '@/lib/storyCore/contracts/visual-continuity';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
import type {StorySourceOption} from './storyComposerContext';
import './storyboardContinuity.css';
const labels:Record<ContinuityPurpose,string>={facial_identity:'Facial identity only',wardrobe_only:'Wardrobe only',full_character_appearance:'Full character appearance',environment:'Environment',product:'Prop / product'};
/** Inspection only. Reference decisions live in the unified Visual Foundation view. */
export function ShotContinuityReferences({direction,board,shotId,sources=[]}:{direction:MasterStoryDraft;board:StoryProductionWorkspace;shotId:string;sources?:StorySourceOption[]}){
 const shot=direction.shots.find(s=>s.id===shotId),refs=shot?shotContinuityReferences(direction,board,shot):[];
 return refs.length?<section aria-label="Selected shot continuity references"><h4>Applicable continuity references</h4><div className="sb-continuity-thumbnails">{refs.map((r,i)=>{const source=sources.find(s=>s.reference.id===r.reference.id&&s.reference.kind===r.reference.kind);return <figure key={r.reference.id+':'+i}>{r.reference.kind==='content'?<AuthenticatedImage src={`/content/${r.reference.id}/media`} alt={labels[r.purpose]} wrapperClassName="sb-continuity-reference-image" className="h-full w-full object-contain" loading="lazy" disableRemoteFallback/>:source?.mediaPath?<AuthenticatedImage src={source.mediaPath} alt={labels[r.purpose]} wrapperClassName="sb-continuity-reference-image" className="h-full w-full object-contain" loading="lazy" disableRemoteFallback/>:<span>Authorized reference · preview unavailable</span>}<figcaption>{direction.bible.characters.find(c=>c.id===r.subjectId)?.name??direction.bible.locations.find(l=>l.id===r.subjectId)?.name??r.subjectId} · {labels[r.purpose]}</figcaption></figure>;})}</div></section>:<p className="sb-continuity-warning">No established visual reference applies to this shot. Review Visual Foundation to choose applicable references.</p>;
}
