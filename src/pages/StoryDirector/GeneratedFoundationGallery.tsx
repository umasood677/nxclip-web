import {ReferenceApprovalTag} from './ReferenceApprovalTag';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {approvedAuthorities} from '@/lib/storyCore/contracts/visual-continuity';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {EmptyState} from '@/components/common/EmptyState';
import {FoundationReferenceImage} from './FoundationReferenceImage';
import {generatedFoundationReferences} from './foundationInventory';

export function GeneratedFoundationGallery({direction,board,open,onOpenChange}:{direction:MasterStoryDraft;board:StoryProductionWorkspace;open:boolean;onOpenChange:(value:boolean)=>void}){
 const generated=generatedFoundationReferences(direction,board),approved=new Set(approvedAuthorities(direction,board).map(value=>value.id));
 const key=(value:typeof generated[number])=>`${value.visual!.kind}:${value.visual!.id}:${value.visual!.version}:${value.visual!.contentHash}`;
 const images=generated.filter((value,index,all)=>all.findIndex(other=>key(value)===key(other))===index);
 const subject=(id:string)=>direction.bible.characters.find(value=>value.id===id)?.name??direction.bible.locations.find(value=>value.id===id)?.name??direction.bible.continuity.products.find(value=>value.id===id)?.description??'Earlier foundation subject';
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="vf-reference-picker vf-generated-gallery"><DialogTitle>Generated references</DialogTitle><DialogDescription>{direction.title} · Images from all foundation sections. A generated image is not automatically selected or approved for a character.</DialogDescription><div className="vf-picker-grid">{images.map(value=><article key={key(value)}><FoundationReferenceImage src={`/content/${value.visual!.id}/media`} alt={subject(value.subjectId)}/><div><h4>{[...new Set(generated.filter(other=>key(other)===key(value)).map(other=>subject(other.subjectId)))].join(' · ')}</h4><small>{value.purpose==='environment'?'Environment':value.purpose==='product'?'Prop / product':'Character appearance'}</small><ReferenceApprovalTag approved={generated.some(other=>key(other)===key(value)&&approved.has(other.id))}/></div></article>)}</div>{!images.length&&<EmptyState compact title="No generated reference images" description="Planned looks and uploaded images are not counted as generated artwork."/>}</DialogContent></Dialog>;
}
