import {useRef,useState} from 'react';
import {lookbookArtworkKey,lookbookStoryIndexes} from './lookbookPresentation';
import {Clapperboard,Expand,MoreHorizontal,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import {storyConceptIsCurrent} from '@/lib/storyCore/contracts/production';
import type {StorySourceOption} from './storyComposerContext';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {foundationPreparation} from '@/lib/storyCore/contracts/visual-continuity';
import {StoryArtworkImage} from './StoryArtworkImage';

export type LookbookFocus={subjectId:string;name:string;shotIds:string[];kind:'character'|'environment'|'product'|'look'|'shot'};
type LookImage={reference:StoryReference;label:string;approved:boolean;focus:LookbookFocus};

/** Sample existing delivered artwork; no provider call or authored colour changes. */
export function artworkPalette(data:Uint8ClampedArray){
 const buckets=new Map<string,{rgb:number[];count:number}>();for(let i=0;i<data.length;i+=4){if(data[i+3]<250)continue;const rgb=[data[i],data[i+1],data[i+2]].map(n=>Math.min(255,Math.floor(n/32)*32+16)),key=rgb.join(',');const found=buckets.get(key);if(found)found.count++;else buckets.set(key,{rgb,count:1});}
 const selected:number[][]=[];for(const {rgb} of [...buckets.values()].sort((a,b)=>b.count-a.count||a.rgb[0]-b.rgb[0]||a.rgb[1]-b.rgb[1]||a.rgb[2]-b.rgb[2])){if(selected.every(other=>Math.hypot(...rgb.map((v,i)=>v-other[i]))>55))selected.push(rgb);if(selected.length===6)break;}return selected.map(rgb=>'#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join(''));
}
export function FoundationLookbook({direction,board,sources,onRefine,onPreview}:{direction:MasterStoryDraft;board:StoryProductionWorkspace;sources:StorySourceOption[];onRefine:(focus:LookbookFocus)=>void;onPreview:(reference:StoryReference,name:string)=>void}){
 const plan=foundationPreparation(direction,board),savedConcept=board.directionConcepts?.find(c=>c.directionId===direction.id),concept=storyConceptIsCurrent(direction,savedConcept)?savedConcept?.visual:undefined;
 const rows=direction.timeline.tracks[0].items.flatMap(item=>{
  const shot=direction.shots.find(s=>s.id===item.binding.shot.id)!,row=board.shots.find(r=>r.directionId===direction.id&&r.shotId===shot.id);
  return row?.visual?[{reference:row.visual,label:shot.title,shot,approved:!!row.visualApproval,focus:{subjectId:'shot:'+shot.id,name:shot.title,shotIds:[shot.id],kind:'shot' as const}}]:[];
 });
 const references:LookImage[]=plan.subjects.flatMap(subject=>subject.candidates.map(candidate=>({reference:candidate.reference,label:subject.name,approved:candidate.established,focus:{subjectId:subject.id,name:subject.name,kind:subject.kind,shotIds:candidate.shotIds?.length?candidate.shotIds:subject.shotIds}})));
 const images:LookImage[]=[...(concept?[{reference:concept,label:direction.title,approved:!!board.directionApprovals?.some(a=>a.directionId===direction.id),focus:{subjectId:'look:'+direction.id,name:direction.title,kind:'look' as const,shotIds:direction.shots.map(s=>s.id)}}]:[]),...references,...rows].filter((v,i,all)=>all.findIndex(a=>a.reference.id===v.reference.id)===i);
 const paletteSource=images[0],paletteSourceKey=lookbookArtworkKey(paletteSource?.reference),currentPaletteSource=useRef(paletteSourceKey);currentPaletteSource.current=paletteSourceKey;
 const [sample,setSample]=useState<{key:string;colours:string[]}>(),[expandedStory,setExpandedStory]=useState(false);
 const palette=sample?.key===paletteSourceKey?sample.colours:[],storyIndexes=expandedStory?rows.map((_,index)=>index):lookbookStoryIndexes(rows.length);
 const art=(image:LookImage|undefined,title:string)=><div className="vf-look-art">
  {image?<><StoryArtworkImage key={image.reference.id+image.reference.contentHash} src={sources.find(s=>s.reference.kind===image.reference.kind&&s.reference.id===image.reference.id)?.mediaPath??`/content/${image.reference.id}/media`} alt={title+' · '+image.label} loading="lazy" disableRemoteFallback onLoad={event=>{
   if(!paletteSourceKey||lookbookArtworkKey(image.reference)!==paletteSourceKey||currentPaletteSource.current!==paletteSourceKey)return;try{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const context=canvas.getContext('2d');if(!context)return;context.drawImage(event.currentTarget,0,0,64,64);const colours=artworkPalette(context.getImageData(0,0,64,64).data);setSample(previous=>previous?.key===paletteSourceKey?previous:{key:paletteSourceKey,colours});}catch{/* Cross-origin images remain reviewable without a sampled palette. */}
  }}/><button type="button" className="vf-look-preview" aria-label={'Preview '+title+': '+image.label} onClick={()=>onPreview(image.reference,title+' · '+image.label)}/><span className="vf-look-caption"><strong>{title}</strong>{title!==image.label&&<small>{image.label}</small>}</span><DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="vf-look-actions" aria-label={'Actions for '+title+': '+image.label}><MoreHorizontal size={14}/></Button></DropdownMenuTrigger><DropdownMenuContent className="sd-context-menu"><DropdownMenuItem onClick={()=>onPreview(image.reference,title+' · '+image.label)}><Expand size={13}/>Preview artwork</DropdownMenuItem><DropdownMenuItem className="sd-refine-action" onClick={()=>onRefine(image.focus)}><Sparkles size={13}/>{image.focus.kind==='look'?'Refine direction look':image.focus.kind==='shot'?'Refine shot':'Refine reference'}</DropdownMenuItem></DropdownMenuContent></DropdownMenu></>:<div className="vf-look-empty"><Clapperboard size={22}/><span>Artwork will appear here as your visual world develops</span></div>}
 </div>;
 const concise=(text:string|undefined)=>text?.split(/(?<=[.!?])\s/)[0]?.slice(0,180)||'Inherited from the approved creative direction';
 return <section className="vf-lookbook" aria-label="Cinematic Lookbook">
  <div className="vf-look-hero">{art(images[0],'Creative direction')}{images[1]&&art(images[1],'Visual identity')}</div>
  <div className="vf-look-studies">{[{title:'Lighting',image:rows[0]??images[0],text:direction.bible.continuity.lighting},{title:'Atmosphere',image:references.find(r=>r.focus.kind==='environment')??images[1]??images[0],text:direction.bible.continuity.environmentRendering},{title:'Cinematography',image:rows[Math.floor(rows.length/2)]??images[2]??images[0],text:direction.narrative.treatment}].map(study=><article key={study.title}>{art(study.image,study.title)}<p>{concise(study.text)}</p></article>)}</div>
  <section className="vf-look-palette" data-palette-source={paletteSourceKey}><h4>Colour palette</h4>{palette.length?<><div>{palette.map(colour=><span key={colour} style={{background:colour}} title={colour}><small>{colour}</small></span>)}</div><small>{concept?'Sampled from direction artwork':'Sampled from '+paletteSource?.label}</small></>:<p>{concise(direction.bible.continuity.palette)}</p>}</section>
  {rows.length>0&&<section className="vf-look-progression"><header><div><h4>Visual storytelling</h4><small>{rows.length>4&&!expandedStory?`4 of ${rows.length} generated shots · evenly spaced through available artwork`:`${rows.length} generated ${rows.length===1?'shot':'shots'} · timeline order`}{rows.length<direction.shots.length?` · ${direction.shots.length-rows.length} awaiting artwork`:''}</small></div>{rows.length>4&&<Button size="sm" variant="ghost" aria-expanded={expandedStory} onClick={()=>setExpandedStory(value=>!value)}>{expandedStory?'Show sample':'Show all '+rows.length+' shots'}</Button>}</header><div>{storyIndexes.map(index=><article key={rows[index].shot.id} data-story-shot={rows[index].shot.id}>{art(rows[index],rows[index].label)}<small>{rows[index].approved?'Approved shot artwork':'Review required'}</small></article>)}</div></section>}

  <details className="vf-look-details"><summary>Creative details</summary><h4>Lighting</h4><p>{direction.bible.continuity.lighting}</p><h4>Colour treatment</h4><p>{direction.bible.continuity.palette}</p><h4>Protected story and visual restrictions</h4><p>{[...direction.bible.continuity.restrictions,...(direction.bible.continuity.visualRestrictions??[])].join(' · ')||'Approved narrative, character identities and authorized references are preserved.'}</p></details>
 </section>;
}
