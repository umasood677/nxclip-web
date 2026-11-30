import {MediaAspectRatio} from '@/components/MediaAspectRatio';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Loader2,Plus} from 'lucide-react';
import {contentApi,type ContentDto} from '@/services/apiClient';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {Skeleton} from '@/components/ui/skeleton';
import {EmptyState} from '@/components/common/EmptyState';
import {Button} from '@/components/ui/button';

export function ImageOverlayLibrary({disabled,onChoose}:{disabled?:boolean;onChoose:(image:ContentDto)=>void}) {
 const [visible,setVisible]=useState(8),[images,setImages]=useState<ContentDto[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[more,setMore]=useState(true);
 const [mediaRatios,setMediaRatios]=useState<Record<string,number>>({});
 const cursor=useRef<string|undefined>(undefined),busy=useRef(false),alive=useRef(false),root=useRef<HTMLDivElement>(null),sentinel=useRef<HTMLDivElement>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const load=useCallback(async()=>{
  if(busy.current||!alive.current)return;
  busy.current=true;setLoading(true);setError('');
  try{
   let added=0,hasNext=true;
   while(added<8&&hasNext&&alive.current){
    const page=await contentApi.getUserContentPage(cursor.current,8);
    if(!alive.current)return;
    if(page.nextCursor&&page.nextCursor===cursor.current)throw Error('The library could not load more images. Try again.');
    const eligible=page.items.filter(item=>['image','meme'].includes(item.contentType)&&Boolean(item.storageKey)&&!['generation_failed','pending_upload','processing'].includes(item.status));
    added+=eligible.length;
    setImages(previous=>[...new Map([...previous,...eligible].map(item=>[item.id,item])).values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.id.localeCompare(a.id)));
    cursor.current=page.nextCursor;hasNext=Boolean(page.nextCursor);setMore(hasNext);
   }
  }catch(reason){if(alive.current)setError(reason instanceof Error?reason.message:'Images could not load.');}
  finally{busy.current=false;if(alive.current)setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const reveal=useCallback(()=>{if(busy.current)return;setVisible(count=>count+8);if(images.length<visible+8&&more)void load();},[images.length,visible,more,load]);
 useEffect(()=>{
  if((!more&&visible>=images.length)||loading||error||!sentinel.current)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))reveal();},{root:root.current,rootMargin:'40px'});
  observer.observe(sentinel.current);return()=>observer.disconnect();
 },[more,visible,loading,error,images.length,reveal]);
 return <div className="clip-overlay-library space-y-2">
   <div className="flex justify-end text-[11px] text-muted-foreground">Newest first</div>
   <div ref={root} className="max-h-72 overflow-y-auto overscroll-contain pr-1">
    <div className="grid grid-cols-2 gap-2">{images.slice(0,visible).map(image=><button key={image.id} type="button" disabled={disabled} aria-label={`Add ${image.title||'image'} as overlay`} title={image.title||'Untitled image'} className="clip-overlay-image-option" onClick={()=>onChoose(image)}>
     <span className="relative block aspect-square overflow-hidden rounded-md bg-muted/30"><AuthenticatedMediaPreview kind="image" onLoad={event=>{const media=event.currentTarget;if(media instanceof HTMLImageElement&&media.naturalWidth>0&&media.naturalHeight>0)setMediaRatios(previous=>({...previous,[image.id]:media.naturalWidth/media.naturalHeight}));}} src={`/content/${image.id}/media`} alt={image.title||'Saved image'} loadingCompact disableRemoteFallback className="h-full w-full object-contain" wrapperClassName="absolute inset-0"/><MediaAspectRatio value={image.aspectRatio} measured={mediaRatios[image.id]} className="absolute left-1 top-1 rounded bg-black/65 px-1 py-0.5 text-white"/><span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded bg-background/90 text-primary"><Plus size={12}/></span></span>
     <span className="mt-1 block truncate text-left text-[11px] font-normal">{image.title||'Untitled image'}</span>
    </button>)}{loading&&[0,1,2,3].map(index=><Skeleton key={index} className="aspect-square rounded-md"/>)}</div>
    {!loading&&!images.length&&!error&&!more&&<EmptyState title="No saved images" description="Add images or logos to your Content Library to use them here." className="min-h-20"/>}
    {error?<div className="mt-2 space-y-1"><p role="alert" className="text-xs text-destructive">{error}</p><Button size="sm" variant="ghost" onClick={()=>void load()}>Retry</Button></div>:(more||visible<images.length)&&<div ref={sentinel} className="pt-2 text-center"><Button size="sm" variant="ghost" disabled={loading} onClick={reveal}>{loading?<Loader2 size={12} className="animate-spin"/>:null}{loading?'Loading images…':'Show 8 more'}</Button></div>}
   </div>
   {disabled&&<p className="mt-2 text-[11px] text-muted-foreground">Up to four overlays. Remove one to add another.</p>}
 </div>;
}
