import {useEffect,useMemo,useRef,useState} from 'react';
import {AlertTriangle,ChevronRight,Clapperboard,Film,Folder,FolderUp,Image,LoaderCircle,Megaphone,Pause,Play,RefreshCw,Search,Smile,Upload,X,Check} from 'lucide-react';
import {JustifiedGallery,parseAspectRatio,type JustifiedLayoutOptions} from '@/components/JustifiedGallery';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {EmptyState} from '@/components/common/EmptyState';
import {Skeleton} from '@/components/ui/skeleton';
import {contentApi} from '@/services/apiClient';
import {libraryKey,type LibraryItem,type LibraryStudio} from '@/services/contentLibraryApi';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import {useContentLibrary} from '../ContentLibrary/lib/useContentLibrary';
import {useLibraryInfiniteScroll} from '../ContentLibrary/lib/useLibraryInfiniteScroll';
import {observeLibraryPreviewCards} from '../ContentLibrary/lib/libraryPreviewVisibility';
import {LIBRARY_STUDIOS} from '../ContentLibrary/lib/libraryModel';
import {referenceKey,type StorySourceOption} from './storyComposerContext';
import {findImageReferenceSource,imageReferenceCompatible,imageReferencePreviewKeys,imageReferenceQuery,selectedImageReferences,type ImageReferenceBrowse} from './imageStoryReferences';
import {ImageStoryReferenceCard} from './ImageStoryReferenceCard';
import '../ContentLibrary/library.css';
import './imageStoryReferences.css';

const ICONS={uploads:FolderUp,image:Image,meme:Smile,clip:Clapperboard,ad:Megaphone,story:Film,other:Folder,all:Search};
const LAYOUT:JustifiedLayoutOptions={maxColumns:5,minTileEdge:130,minRowHeight:190,maxRowHeight:235};
const ratio=(item:LibraryItem)=>parseAspectRatio(item.aspectRatio);
const selectedItems=(refs:StoryReference[],sources:StorySourceOption[]):LibraryItem[]=>selectedImageReferences(refs,sources).map(({ref,source})=>({id:ref.id,kind:'asset',title:source?.title??'Unavailable selected reference',mediaType:source?.mediaType==='clip'?'video':source?.mediaType==='image'?'image':'other',studio:'other',origin:'unknown',status:'generated',createdAt:'',source:{kind:ref.kind==='brand-asset'?'brand-asset':'content',id:ref.id},mediaPath:source?.mediaPath,thumbnailPath:source?.thumbnailPath,aspectRatio:source?.aspectRatio,originalFilename:source?.originalFilename}));

/** Image to Story only. Navigation never owns or edits attachment membership. */
export function ImageStoryReferencesGallery({references,sources,brandKitId,disabled,replacement,uploadEpoch,onResolved,onSelect,onRemove,onUpload,onCancelReplacement}:{
 references:StoryReference[];sources:StorySourceOption[];brandKitId?:string;disabled:boolean;replacement?:StoryReference;uploadEpoch:number;
 onResolved:(sources:StorySourceOption[])=>void;onSelect:(asset:StorySourceOption)=>void;onRemove:(ref:StoryReference)=>void;onUpload:()=>void;onCancelReplacement:()=>void;
}){
 const [browse,setBrowse]=useState<ImageReferenceBrowse>({studio:'uploads',search:'',allAssets:false}),[search,setSearch]=useState(''),[selectedView,setSelectedView]=useState(false),[playing,setPlaying]=useState(true),[allowed,setAllowed]=useState(false);
 const [visible,setVisible]=useState<Set<string>>(new Set()),[pending,setPending]=useState<Set<string>>(new Set()),[message,setMessage]=useState(''),[preview,setPreview]=useState<LibraryItem>();
 const [unavailableVideos,setUnavailableVideos]=useState<Set<string>>(new Set());
 const root=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null),alive=useRef(true),requests=useRef(new Set<AbortController>()),locks=useRef(new Set<string>());
 const callbacks=useRef({onResolved,onSelect});callbacks.current={onResolved,onSelect};
 const query=imageReferenceQuery({...browse,brandKitId}),queryKey=JSON.stringify(query),library=useContentLibrary(query,!selectedView);
 const pages=useLibraryInfiniteScroll(root,`${queryKey}:${selectedView}`,library,!selectedView&&!preview);
 const selected=useMemo(()=>selectedItems(references,sources),[references,sources]);
 const items=selectedView?selected:library.items.filter(item=>item.kind==='collection'||imageReferenceCompatible(item,brandKitId));
 const itemKey=items.map(libraryKey).join('|');
 useEffect(()=>{const timer=setTimeout(()=>setBrowse(value=>({...value,search:search.trim(),directionId:undefined,purpose:undefined})),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{if(viewport.current)viewport.current.scrollTop=0;setPreview(undefined);setUnavailableVideos(new Set());},[queryKey,selectedView]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;for(const request of requests.current)request.abort();requests.current.clear();};},[]);
 useEffect(()=>{const host=root.current;if(!host)return;return observeLibraryPreviewCards(host,keys=>setVisible(previous=>previous.size===keys.size&&[...keys].every(key=>previous.has(key))?previous:keys));},[itemKey]);
 useEffect(()=>{const motion=matchMedia('(prefers-reduced-motion: reduce)'),sync=()=>setAllowed(playing&&!motion.matches&&!document.hidden&&!disabled&&!preview);sync();motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);return()=>{motion.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};},[playing,disabled,preview]);
 const previousUpload=useRef(uploadEpoch);
 useEffect(()=>{if(previousUpload.current===uploadEpoch)return;previousUpload.current=uploadEpoch;setSearch('');setBrowse({studio:'uploads',search:'',allAssets:false});setSelectedView(false);library.refresh();},[uploadEpoch]);
 const missing=references.filter(ref=>ref.kind!=='brand-kit'&&!sources.some(source=>referenceKey(source.reference)===referenceKey(ref))).map(ref=>ref.id).join(',');
 useEffect(()=>{if(!missing)return;const request=new AbortController();void contentApi.storyDirector.sourcePage(0,missing.split(','),request.signal).then(page=>{if(!request.signal.aborted)callbacks.current.onResolved(page.items.filter(source=>references.some(ref=>referenceKey(ref)===referenceKey(source.reference)&&ref.contentHash===source.reference.contentHash)));}).catch(()=>{});return()=>request.abort();},[missing]);
 const active=imageReferencePreviewKeys(items.filter(item=>item.mediaType==='video'&&!unavailableVideos.has(libraryKey(item))).map(libraryKey),visible,allowed);
 const chooseStudio=(studio:LibraryStudio)=>{setBrowse({studio,search:'',allAssets:false});setSearch('');setSelectedView(false);setMessage('');};
 const attach=async(item:LibraryItem)=>{
  const prior=references.find(ref=>ref.id===item.source?.id&&ref.kind===item.source?.kind);
  if(prior&&!replacement){onRemove(prior);return;}
  const key=libraryKey(item);if(locks.current.has(key)||disabled)return;
  locks.current.add(key);setPending(value=>new Set([...value,key]));setMessage('');
  const request=new AbortController();requests.current.add(request);
  try{const page=await contentApi.storyDirector.sourcePage(0,[item.source!.id],request.signal);if(!alive.current||request.signal.aborted)return;
   const source=findImageReferenceSource(item,page.items,brandKitId),enriched={...source,title:item.title,originalFilename:item.originalFilename??source.title,thumbnailPath:item.thumbnailPath,aspectRatio:item.aspectRatio};
   callbacks.current.onResolved([enriched]);callbacks.current.onSelect(enriched);
  }catch(error){if(alive.current&&!request.signal.aborted)setMessage(error instanceof Error?error.message:'This reference could not be attached. Refresh and try again.');}
  finally{requests.current.delete(request);locks.current.delete(key);if(alive.current)setPending(value=>{const next=new Set(value);next.delete(key);return next;});}
 };
 return <section id="sd-composer-tools" className="isr-gallery" aria-label="Image to Story references">
  <header className="isr-heading"><span>References</span><div><button type="button" onClick={()=>setSelectedView(value=>!value)} aria-pressed={selectedView}><Check size={13}/>Selected ({selected.length})</button><button type="button" onClick={()=>setPlaying(value=>!value)} aria-pressed={!playing}>{playing?<Pause size={13}/>:<Play size={13}/>}<span>{playing?'Pause previews':'Play previews'}</span></button></div></header>
  <nav className="library-studios isr-studios" aria-label="Reference studios">{LIBRARY_STUDIOS.filter(studio=>studio.id!=='all').map(studio=>{const Icon=ICONS[studio.id];return <button key={studio.id} type="button" className={browse.studio===studio.id&&!selectedView?'is-active':''} aria-pressed={browse.studio===studio.id&&!selectedView} onClick={()=>chooseStudio(studio.id)}><Icon size={14}/>{studio.label}</button>;})}</nav>
  <div className="isr-tools"><label className="isr-search"><Search size={14}/><input aria-label="Search reference library" maxLength={160} placeholder={selectedView?'Viewing attached references':browse.studio==='all'?'Search all studios…':'Search this studio…'} disabled={selectedView} value={search} onChange={event=>setSearch(event.target.value)}/></label><button type="button" aria-pressed={browse.studio==='all'&&!selectedView} onClick={()=>{setBrowse({studio:browse.studio==='all'?'uploads':'all',search:search.trim(),allAssets:true});setSelectedView(false);}}><Search size={13}/>All studios</button><select aria-label="Reference media filter" disabled={selectedView} value={browse.media??''} onChange={event=>setBrowse(value=>({...value,media:event.target.value as 'image'|'video'||undefined}))}><option value="">Images &amp; Clips</option><option value="image">Images</option><option value="video">Clips</option></select><button type="button" disabled={disabled} onClick={onUpload}><Upload size={13}/>Upload image</button><button type="button" aria-label="Refresh reference results" disabled={library.loading||selectedView} onClick={()=>{setUnavailableVideos(new Set());library.refresh();}}><RefreshCw size={14}/></button></div>
  {!selectedView&&['story','ad'].includes(browse.studio)&&<div className="isr-breadcrumbs"><button type="button" onClick={()=>setBrowse(value=>({...value,collection:undefined,directionId:undefined,purpose:undefined,allAssets:false}))}>{browse.studio==='story'?'Stories':'Campaigns'}</button>{browse.collection&&<><ChevronRight size={12}/><span>{browse.collection.title}</span></>}<button type="button" className="isr-all-assets" onClick={()=>setBrowse(value=>({...value,collection:undefined,directionId:undefined,purpose:undefined,allAssets:true}))}>All compatible assets</button></div>}
  {!selectedView&&browse.collection&&browse.studio==='story'&&<div className="isr-project-filters"><select aria-label="Creative direction" value={browse.directionId??''} onChange={event=>setBrowse(value=>({...value,directionId:event.target.value||undefined}))}><option value="">All creative directions</option>{library.referenceGroups.map(group=><option key={group.id} value={group.id}>{group.title}</option>)}</select><select aria-label="Story reference purpose" value={browse.purpose??''} onChange={event=>setBrowse(value=>({...value,purpose:event.target.value as ImageReferenceBrowse['purpose']||undefined}))}><option value="">All story visuals &amp; animations</option><option value="concept">Concept artwork</option><option value="foundation">Characters &amp; environments</option><option value="storyboard">Storyboard visuals</option><option value="animation">Animations</option></select></div>}
  {replacement&&<p className="isr-notice">Choose a replacement. Existing attachments stay in place until selection.<button type="button" onClick={onCancelReplacement}>Cancel replacement</button></p>}
  {message&&<p className="isr-notice" role="alert"><AlertTriangle size={14}/>{message}</p>}
  {preview&&<div className="isr-inline-preview"><header><strong>{preview.title}</strong><button type="button" aria-label="Close reference preview" onClick={()=>setPreview(undefined)}><X size={15}/></button></header><AuthenticatedMediaPreview kind={preview.mediaType==='video'?'video':'image'} src={preview.mediaPath!} alt={preview.title} playable={preview.mediaType==='video'} disableRemoteFallback wrapperClassName="isr-preview-media" className="h-full w-full object-contain"/></div>}
  <div className="isr-viewport" ref={viewport} aria-label="Reference gallery results" aria-busy={library.loading&&!selectedView}><div ref={root}>
   <div ref={pages.top} className="isr-scroll-sentinel"/>
   {!selectedView&&library.loading?<div className="isr-skeletons" aria-label="Loading references">{Array.from({length:6},(_,index)=><Skeleton key={index} className="h-48 rounded-lg"/>)}</div>:!items.length?<EmptyState compact title={selectedView?'No selected references':search?'No matching references':'No compatible references'} description={selectedView?'Add an image or clip from your library.':'Choose another studio or filter, or upload an image. Your attached references are kept.'}/>:<JustifiedGallery items={items} getRatio={ratio} getKey={libraryKey} getRatioKey={item=>`${libraryKey(item)}:${item.updatedAt??''}`} gap={9} options={LAYOUT} renderItem={({item,reportRatio})=><ImageStoryReferenceCard item={item} selected={references.some(ref=>ref.id===item.source?.id&&ref.kind===item.source?.kind)} pending={pending.has(libraryKey(item))} disabled={disabled} visible={visible.has(libraryKey(item))} previewing={active.has(libraryKey(item))} onAttach={()=>void attach(item)} onPreview={()=>setPreview(item)} onBrowse={()=>setBrowse(value=>({...value,collection:item,allAssets:false,directionId:undefined,purpose:undefined}))} reportRatio={reportRatio} onVideoUnavailable={()=>setUnavailableVideos(previous=>new Set([...previous,libraryKey(item)]))}/>}/>}
   {library.error&&!selectedView&&<p className="isr-notice" role="alert"><AlertTriangle size={14}/>References could not load.<button type="button" onClick={()=>{setUnavailableVideos(new Set());library.refresh();}}>Try again</button></p>}
   <div ref={pages.bottom} className="isr-scroll-sentinel" role="status">{library.paging&&!selectedView&&<><LoaderCircle size={13} className="animate-spin"/>Loading references…</>}</div>
  </div></div>
 </section>;
}
