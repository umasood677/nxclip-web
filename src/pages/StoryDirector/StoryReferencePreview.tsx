import {useCallback,useEffect,useRef,useState,type CSSProperties} from 'react';
import {ChevronLeft,ChevronRight,ImageOff,LoaderCircle,RotateCw} from 'lucide-react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
import {EmptyState} from '@/components/common/EmptyState';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import {referenceKey,type StorySourceOption} from './storyComposerContext';
import './storyReferencePreview.css';

/** Preserve the story's primary/reference order and match both source kind and identity. */
export function storyReferenceImages(references:StoryReference[],sources:StorySourceOption[]):StorySourceOption[]{
 return references.flatMap(reference=>{const source=sources.find(value=>referenceKey(value.reference)===referenceKey(reference)&&value.mediaType==='image');return source?[source]:[];});
}

export function referenceImageRatio(aspect?:string){
 const match=aspect?.match(/^\s*(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)\s*$/);
 if(!match)return 1;const width=Number(match[1]),height=Number(match[2]);return width>0&&height>0?width/height:1;
}

export function StoryReferencePreview({images}:{images:StorySourceOption[]}){
 const viewport=useRef<HTMLDivElement>(null),[edges,setEdges]=useState({left:false,right:false});
 const updateEdges=useCallback(()=>{const row=viewport.current;if(!row)return;const next={left:row.scrollLeft>2,right:row.scrollLeft+row.clientWidth<row.scrollWidth-2};setEdges(previous=>previous.left===next.left&&previous.right===next.right?previous:next);},[]);
 useEffect(()=>{const row=viewport.current;if(!row)return;updateEdges();const observer=new ResizeObserver(updateEdges);observer.observe(row);for(const tile of row.children)observer.observe(tile);return()=>observer.disconnect();},[images,updateEdges]);
 const slide=(direction:number)=>{const row=viewport.current;if(!row)return;const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;row.scrollBy({left:direction*Math.max(160,row.clientWidth*.8),behavior:reduced?'auto':'smooth'});};
 if(!images.length)return <EmptyState compact icon={ImageOff} title="No image reference is available" description="Add image references in Creative Input to view them here."/>;
 return <section className="sd-source-preview" aria-label="Story source references">
  <header className="sd-source-gallery-heading"><span>Source references <small>{images.length} {images.length===1?'image':'images'}</small></span><div><button type="button" aria-label="Previous references" disabled={!edges.left} onClick={()=>slide(-1)}><ChevronLeft size={15}/></button><button type="button" aria-label="Next references" disabled={!edges.right} onClick={()=>slide(1)}><ChevronRight size={15}/></button></div></header>
  <div ref={viewport} className="sd-source-gallery-row" tabIndex={0} role="region" aria-label="Uploaded reference images" onScroll={updateEdges}>{images.map((image,index)=><StoryReferenceTile key={referenceKey(image.reference)+':'+image.reference.contentHash} image={image} index={index}/>)}</div>
 </section>;
}

function StoryReferenceTile({image,index}:{image:StorySourceOption;index:number}){
 const [ratio,setRatio]=useState(()=>referenceImageRatio(image.aspectRatio)),[attempt,setAttempt]=useState(0);
 return <article className="sd-source-reference-tile" aria-label={`Reference ${index+1}: ${image.title}`} style={{'--sd-reference-ratio':ratio} as CSSProperties}>
  <StoryReferenceImage key={attempt} image={image} onRetry={()=>setAttempt(value=>value+1)} onDimensions={(width,height)=>{if(width>0&&height>0)setRatio(width/height);}}/>
  <footer><small>Reference {index+1}</small><span title={image.title}>{image.title}</span></footer>
 </article>;
}

function StoryReferenceImage({image,onRetry,onDimensions}:{image:StorySourceOption;onRetry:()=>void;onDimensions:(width:number,height:number)=>void}){
 const src=image.mediaPath??(image.reference.kind==='content'?`/content/${encodeURIComponent(image.reference.id)}/media`:image.reference.kind==='brand-asset'&&image.brandKitId?`/brands/${encodeURIComponent(image.brandKitId)}/assets/${encodeURIComponent(image.reference.id)}/media`:undefined);
 const [phase,setPhase]=useState<'loading'|'ready'|'failed'>(src?'loading':'failed');
 return <div className="sd-source-preview-art" aria-busy={phase==='loading'}>
  {src&&phase!=='failed'&&<AuthenticatedImage src={src} alt={image.title} disableRemoteFallback priority loadTimeoutMs={6000} wrapperClassName="absolute inset-0 h-full w-full" className="absolute inset-0 h-full w-full object-contain" onLoad={event=>{onDimensions(event.currentTarget.naturalWidth,event.currentTarget.naturalHeight);setPhase('ready');}} onError={()=>setPhase('failed')}/>}
  {phase!=='ready'&&<div className="sd-source-preview-status" role="status">{phase==='loading'?<><LoaderCircle size={20} className="animate-spin motion-reduce:animate-none"/><span>Loading reference…</span></>:<><ImageOff size={22}/><span>This reference could not load.</span>{src?<button type="button" onClick={onRetry}><RotateCw size={13}/>Retry reference</button>:<span>Review this reference in Creative Input.</span>}</>}</div>}
 </div>;
}
