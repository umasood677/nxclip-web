import {useEffect,useState} from 'react';
import {Check,Film,FolderOpen,Image,LoaderCircle,Plus,Play,Expand} from 'lucide-react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
import {mediaAspectLabel} from '@/components/MediaAspectRatio';
import {LibraryClipPreview} from '../ContentLibrary/components/LibraryClipPreview';
import {libraryKey,type LibraryItem} from '@/services/contentLibraryApi';
import {canAttachImageReference} from './imageStoryReferences';

export function ImageStoryReferenceCard({item,selected,pending,disabled,visible,previewing,onAttach,onPreview,onBrowse,reportRatio,onVideoUnavailable}:{
 item:LibraryItem;selected:boolean;pending:boolean;disabled:boolean;visible:boolean;previewing:boolean;
 onAttach:()=>void;onPreview:()=>void;onBrowse:()=>void;reportRatio:(width:number,height:number)=>void;
 onVideoUnavailable?:()=>void;
}){
 const [failed,setFailed]=useState(false),[playing,setPlaying]=useState(false);
 const collection=item.kind==='collection',video=item.mediaType==='video';
 const poster=item.thumbnailPath||(visible?(item.previewPath||(!video?item.mediaPath:undefined)):undefined);
 useEffect(()=>{setFailed(false);},[poster]);
 const canPreview=!!item.mediaPath&&['image','video'].includes(item.mediaType);
 return <article className="isr-card library-asset-card" data-library-key={libraryKey(item)} data-preview-key={libraryKey(item)}>
  <button type="button" className="isr-artwork" aria-label={`${collection?'Browse collection':'Preview'} ${item.title}`} disabled={!collection&&!canPreview} onClick={collection?onBrowse:onPreview}>
   {poster&&!failed?<AuthenticatedImage src={poster} alt={item.title} disableRemoteFallback wrapperClassName="isr-poster" className="isr-poster-image" onError={()=>setFailed(true)} onLoad={event=>reportRatio(event.currentTarget.naturalWidth,event.currentTarget.naturalHeight)}/>:<span className="isr-artwork-unavailable">{collection?<FolderOpen size={25}/>:video?<Film size={25}/>:<Image size={25}/>}<small>{poster?'Preview unavailable':collection?'Open collection':'Preview'}</small></span>}
   {previewing&&video&&item.mediaPath&&<LibraryClipPreview src={item.mediaPath} active onPlaying={setPlaying} onUnavailable={onVideoUnavailable}/>}
   {video&&(!previewing||!playing)&&<span className="isr-preview-play"><Play size={19}/></span>}
   {video&&<span className="isr-clip-label">{previewing&&playing?'3s preview':'Clip'}</span>}
   {collection&&<span className="isr-collection-label"><FolderOpen size={12}/>Collection</span>}
  </button>
  <div className="isr-card-caption"><strong title={item.originalFilename??item.title}>{item.title}</strong><small>{item.direction?.title||item.project?.title||mediaAspectLabel(item.aspectRatio)|| (video?'Clip':collection?'Collection':'Image')}</small></div>
  {!collection&&<div className="isr-card-actions"><button type="button" className="isr-preview-action" aria-label={`Preview reference ${item.title}`} disabled={!canPreview} onClick={onPreview}><Expand size={13}/></button>{selected||canAttachImageReference(item)?<button type="button" className={`isr-attach${selected?' is-added':''}`} aria-label={`${selected?'Remove':'Add'} reference ${item.title}`} aria-pressed={selected} disabled={disabled||pending} onClick={onAttach}>{pending?<LoaderCircle size={13} className="animate-spin"/>:selected?<><Check size={12}/>Added</>:<Plus size={16}/>}</button>:<span className="isr-preview-only" title={item.referenceCompatibility?.reason}>Preview only</span>}</div>}
 </article>;
}
