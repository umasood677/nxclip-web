import {useCallback,useEffect,useRef,useState} from 'react';
import {Check,LoaderCircle} from 'lucide-react';
import {contentApi,type ContentDto} from '@/services/apiClient';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {MediaAspectRatio} from '@/components/MediaAspectRatio';
import {JustifiedGallery,parseAspectRatio} from '@/components/JustifiedGallery';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {EmptyState} from '@/components/common/EmptyState';
import {ANIMATION_IMAGE_PAGE_SIZE,appendAnimationImages,assertImageCursor} from './animationImagePage';
const options={minTileEdge:180,minRowHeight:220,maxRowHeight:300,maxColumns:6};

export function AnimationImageLibrary({selectedId,uploadedImage,disabled,onSelect}:{selectedId?:string;uploadedImage:ContentDto|null;disabled:boolean;onSelect:(image:ContentDto)=>void}){
 const [images,setImages]=useState<ContentDto[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[more,setMore]=useState(true);
 const [request,setRequest]=useState<{cursor?:string;attempt:number}>({attempt:0});
 const root=useRef<HTMLDivElement|null>(null),sentinel=useRef<HTMLDivElement|null>(null),inFlight=useRef(true),nextCursor=useRef<string|undefined>(undefined),seen=useRef(new Set<string>());
 useEffect(()=>{
  let active=true;inFlight.current=true;setLoading(true);setError('');
  void contentApi.getUserContentPage(request.cursor,ANIMATION_IMAGE_PAGE_SIZE).then(page=>{
   if(!active)return;
   assertImageCursor(request.cursor,page.nextCursor,seen.current);
   if(request.cursor)seen.current.add(request.cursor);
   nextCursor.current=page.nextCursor;setMore(Boolean(page.nextCursor));
   setImages(previous=>appendAnimationImages(previous,page.items));
  }).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Images could not load.');})
   .finally(()=>{if(active){inFlight.current=false;setLoading(false);}});
  return()=>{active=false;};
 },[request]);
 useEffect(()=>{if(uploadedImage)setImages(previous=>appendAnimationImages(previous,[uploadedImage]));},[uploadedImage]);
 const loadMore=useCallback(()=>{
  if(inFlight.current)return;
  inFlight.current=true;setRequest(previous=>({cursor:nextCursor.current,attempt:previous.attempt+1}));
 },[]);
 useEffect(()=>{
  if(loading||error||!more||!root.current||!sentinel.current||typeof IntersectionObserver==='undefined')return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))loadMore();},{root:root.current,rootMargin:'0px 0px 160px 0px'});
  observer.observe(sentinel.current);return()=>observer.disconnect();
 },[loading,error,more,images.length,loadMore]);
 return <div ref={root} className="max-h-[min(70dvh,640px)] overflow-y-auto overscroll-contain pr-1" aria-busy={loading}>
  {!!images.length&&<JustifiedGallery items={images} getKey={image=>image.id} getRatio={image=>parseAspectRatio(image.aspectRatio)} getRatioKey={image=>`${image.id}:${image.updatedAt??image.createdAt}`} gap={10} options={options} renderItem={({item,reportRatio,resolvedRatio})=><button type="button" disabled={disabled} aria-pressed={selectedId===item.id} title={item.title||'Saved image'} onClick={()=>onSelect(item)} className={`relative block h-full w-full overflow-hidden rounded-lg border-2 focus-visible:ring-2 focus-visible:ring-primary ${selectedId===item.id?'border-primary':'border-transparent hover:border-primary/40'}`}>
   <AuthenticatedMediaPreview kind="image" loading="lazy" src={item.imageUrl||item.cdnUrl||item.thumbnailUrl||`/content/${item.id}/media`} alt={item.title||'Saved image'} disableRemoteFallback className="h-full w-full object-cover" wrapperClassName="absolute inset-0" onLoad={event=>{const image=event.currentTarget as HTMLImageElement;reportRatio(image.naturalWidth,image.naturalHeight);}}/>
   <MediaAspectRatio value={item.aspectRatio} measured={resolvedRatio} className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-white"/>
   {selectedId===item.id&&<span className="absolute right-2 top-2 rounded-full bg-primary p-1 text-primary-foreground"><Check className="h-3 w-3"/></span>}
   <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 pb-2 pt-5 text-left text-xs text-white">{item.title||'Saved image'}</span>
  </button>}/>}
  {loading&&<div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" role="status" aria-label="Loading images">{[0,1,2,3].map(index=><Skeleton key={index} className="h-60 rounded-lg"/>)}</div>}
  {!loading&&!images.length&&!more&&!error&&<EmptyState title="No saved images" description="Upload an image to start your animation." className="min-h-28"/>}
  {error?<div className="py-3 text-center"><p role="alert" className="text-xs text-destructive">{error}</p><Button type="button" variant="ghost" size="sm" onClick={loadMore}>Retry loading images</Button></div>:more&&<div ref={sentinel} className="py-3 text-center"><Button type="button" variant="ghost" size="sm" disabled={loading} onClick={loadMore}>{loading?<LoaderCircle size={13} className="animate-spin"/>:null}{loading?'Loading images...':'Load more images'}</Button></div>}
 </div>;
}
