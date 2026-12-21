import {useState,type ReactNode} from 'react';
import {Clapperboard} from 'lucide-react';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {visualBatchPhase,type FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {EmptyState} from '@/components/common/EmptyState';
import {StoryArtworkImage} from './StoryArtworkImage';
import {visualPhase,visualPhaseLabel,type PreviewDelivery} from './storyVisualActivity';

/** Read-only character coverage from the selected direction, ordered by its canonical timeline. */
export function CharacterShotGallery({subject,direction,board,onInspect,referenceSummary,headerAction}:{subject:FoundationSubject;direction:MasterStoryDraft;board:StoryProductionWorkspace;onInspect:(shotId:string)=>void;referenceSummary?:ReactNode;headerAction?:ReactNode}){
 const [delivery,setDelivery]=useState<Record<string,PreviewDelivery>>({});
 const ids=new Set(subject.shotIds),shots=direction.timeline.tracks[0].items.flatMap((item,index)=>{const shot=direction.shots.find(s=>s.id===item.binding.shot.id);return shot&&ids.has(shot.id)?[{shot,index}]:[];});
 return <section data-direction-id={direction.id} className="vf-character-shots" aria-label={subject.name+' applicable shots'}><header>{referenceSummary}<h4>Applicable shots</h4><span>{shots.length}</span>{headerAction}</header>{shots.length?<div className="vf-character-shot-grid">{shots.map(({shot,index})=>{
  const row=board.shots.find(r=>r.directionId===direction.id&&r.shotId===shot.id),ref=row?.visual,key=ref?[ref.id,ref.version,ref.contentHash].join(':'):'',phase=visualBatchPhase(board,direction.id,shot.id)??visualPhase(row,undefined,false,delivery[key]);
  return <button key={shot.id} type="button" className="vf-character-shot" data-shot-id={shot.id} data-status={phase} aria-label={'Open shot '+(index+1)+': '+shot.title} onClick={()=>onInspect(shot.id)}><div className="vf-character-shot-art" style={{aspectRatio:direction.timeline.output.aspectRatio.replace(':','/')}}>{ref?<StoryArtworkImage key={key} src={`/content/${ref.id}/media`} alt={shot.title} loading="lazy" loadingCompact disableRemoteFallback className="h-full w-full object-cover" wrapperClassName="h-full w-full" onLoad={()=>setDelivery(v=>({...v,[key]:'ready'}))} onError={()=>setDelivery(v=>({...v,[key]:'error'}))}/>:row?.method==='footage'&&row.animation?<AuthenticatedMediaPreview kind="video" src={`/content/${row.animation.id}/media`} alt={shot.title} className="h-full w-full object-cover" wrapperClassName="h-full w-full" disableRemoteFallback/>:<div className="vf-character-shot-empty"><Clapperboard size={19}/></div>}<span className="vf-character-shot-number">{String(index+1).padStart(2,'0')}</span></div><div className="vf-character-shot-caption"><strong title={shot.title+' — '+shot.intent}>{shot.title}</strong><small>{visualPhaseLabel[phase]}</small></div></button>;
 })}</div>:<EmptyState compact title="No shots assigned" description="This character’s applicable shots will appear from the selected direction."/>}</section>;
}
