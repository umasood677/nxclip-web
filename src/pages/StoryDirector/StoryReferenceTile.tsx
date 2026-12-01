import {useCallback,useEffect,useRef,useState,type SyntheticEvent} from 'react';
import {Check,Film,Image,Plus,VolumeX} from 'lucide-react';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {resolveContentKind} from '@/lib/contentKind';
import {Skeleton} from '@/components/ui/skeleton';
import type {StorySourceOption} from './storyComposerContext';

/** Uses existing authenticated media and visibility-aware playback; never generates a thumbnail. */
export function StoryReferenceTile({asset,selected,disabled,playing,onSelect,layout='masonry'}:{asset:StorySourceOption;selected:boolean;disabled:boolean;playing:boolean;onSelect:()=>void;layout?:'masonry'|'asset'}){
 const tile=useRef<HTMLButtonElement>(null),[load,setLoad]=useState(false),[width,setWidth]=useState(210),[failed,setFailed]=useState(false),[metadata,setMetadata]=useState<{ratio?:number;duration?:number}>({});
 useEffect(()=>{const node=tile.current;if(!node)return;const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setLoad(true);observer.disconnect();}},{rootMargin:'80px'});observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!tile.current||layout==='asset')return;let frame=0;const observer=new ResizeObserver(([entry])=>{const next=entry.contentRect.width;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setWidth(old=>Math.abs(old-next)<1?old:next));});observer.observe(tile.current);return()=>{observer.disconnect();cancelAnimationFrame(frame);};},[layout]);
 const loaded=useCallback((event:SyntheticEvent<HTMLImageElement|HTMLVideoElement>)=>{
  const node=event.currentTarget,w=node instanceof HTMLVideoElement?node.videoWidth:node.naturalWidth,h=node instanceof HTMLVideoElement?node.videoHeight:node.naturalHeight;
  const next={ratio:w>0&&h>0?w/h:undefined,duration:node instanceof HTMLVideoElement&&Number.isFinite(node.duration)?Math.round(node.duration*100)/100:undefined};
  setMetadata(old=>old.ratio===next.ratio&&old.duration===next.duration?old:next);
 },[]);
 const video=resolveContentKind({contentType:asset.mediaType})==='clip',path=asset.mediaPath??(asset.reference.kind==='content'?`/content/${asset.id}/media`:undefined);
 const ratio=metadata.ratio===undefined?undefined:Math.abs(metadata.ratio-9/16)<.03?'9:16':Math.abs(metadata.ratio-16/9)<.05?'16:9':Math.abs(metadata.ratio-1)<.03?'1:1':Math.abs(metadata.ratio-4/5)<.03?'4:5':`${metadata.ratio.toFixed(2)}:1`;
 const duration=metadata.duration===undefined?undefined:`${Math.floor(metadata.duration/60)}:${String(Math.floor(metadata.duration%60)).padStart(2,'0')}`;
 const displayRatio=metadata.ratio??(video?16/9:1),stamp=typeof asset.reference.version==='string'?new Date(asset.reference.version):undefined,date=stamp&&!Number.isNaN(stamp.getTime())?stamp:undefined;
 const details=<div className="sd-reference-tile-details"><strong title={asset.title}>{asset.title}</strong><span>{video?'Clip':asset.assetRole==='brand_model'?'Approved model':asset.assetRole==='product_image'?'Product image':'Image'}{duration&&` · ${duration}`}{ratio&&` · ${ratio}`}</span>{date&&<time dateTime={date.toISOString()} title={'Updated '+date.toLocaleString()}>Updated {date.toLocaleDateString(undefined,{month:'short',day:'numeric'})} · {date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</time>}</div>;
 return <button ref={tile} style={layout==='asset'?undefined:{gridColumn:displayRatio>1.25?'span 2':undefined,gridRowEnd:`span ${Math.ceil((width/displayRatio+14)/16)}`}} className={`sd-reference-tile${layout==='asset'?' sd-brand-asset-tile':''}`} type="button" aria-pressed={selected} aria-label={`${selected?'Remove':'Add'} ${asset.title}`} disabled={disabled} onClick={onSelect}>
  <div className="sd-reference-tile-preview" style={{aspectRatio:layout==='asset'?1:displayRatio}}>
   {!load?<Skeleton className="h-full w-full"/>:path&&!failed?<AuthenticatedMediaPreview kind={video?'video':'image'} src={path} alt={asset.title} className="h-full w-full object-contain" wrapperClassName="h-full w-full" showPlayBadge={false} previewLoopSeconds={video&&playing?3:undefined} onLoad={loaded} onError={()=>setFailed(true)} disableRemoteFallback/>:<span className="sd-reference-tile-unavailable">{video?<Film size={24}/>:<Image size={24}/>}<small>Preview unavailable</small></span>}
   {video&&<span className="sd-reference-tile-kind"><VolumeX size={11}/>{playing?'3s preview':'Clip'}</span>}
   {selected&&<span className="sd-reference-tile-selected"><Check size={12}/>Added</span>}
   {layout==='masonry'&&details}{!selected&&<span className="sd-reference-add" aria-hidden="true"><Plus size={13}/></span>}
  </div>
  {layout==='asset'&&details}
 </button>;
}
