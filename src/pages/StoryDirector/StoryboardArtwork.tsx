import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {Skeleton} from '@/components/ui/skeleton';
import {StoryArtworkImage} from './StoryArtworkImage';
import type {StoryVisualActivity} from './useStoryVisualActivity';
/** Delivery retry only reloads the same authorized asset; it never calls a generation API. */
export function StoryboardArtwork({id,assetKey,title,activity,interactive=true,onImageReady,onImageError}:{id:string;assetKey:string;title:string;activity?:StoryVisualActivity;interactive?:boolean;onImageReady?:(image:HTMLImageElement)=>void;onImageError?:()=>void}){
 const [localState,setLocalState]=useState<'loading'|'ready'|'error'>('loading'),[localAttempt,setLocalAttempt]=useState(0);
 const attempt=activity?.attempts[assetKey]??localAttempt,shared=activity?activity.delivery[assetKey]??'loading':localState,state=shared==='ready'&&localState==='loading'?'loading':shared,observe=activity?.observe;
 // The browser can queue artwork behind video and audio reads. Replacing src
 // on a wall-clock timeout cancels the download and sends it to the back again.
 const [slowAttempt,setSlowAttempt]=useState<string>();
 const deliveryKey=assetKey+':'+attempt;
 useEffect(()=>{
  if(state!=='loading'||!interactive)return;
  const timer=window.setTimeout(()=>setSlowAttempt(deliveryKey),25000);
  return()=>window.clearTimeout(timer);
 },[state,deliveryKey,interactive]);
 const slow=state==='loading'&&interactive&&slowAttempt===deliveryKey;
 const retry=()=>{if(activity)activity.retryPreview(assetKey);else{setLocalState('loading');setLocalAttempt(value=>value+1);}};
 return <div className="sb-artwork sb-delivered-art" data-delivery={state}>
 <StoryArtworkImage key={deliveryKey} loadTimeoutMs={interactive?0:90000} src={`/content/${id}/media${attempt?'?_preview='+attempt:''}`} alt={title} disableRemoteFallback wrapperClassName="absolute inset-0 h-full w-full sb-delivery-image" className="h-full w-full object-cover" loading="eager" onLoad={event=>{if(event.currentTarget.naturalWidth>0){setLocalState('ready');onImageReady?.(event.currentTarget);observe?.(assetKey,'ready',attempt);}}} onError={()=>{setLocalState('error');onImageError?.();observe?.(assetKey,'error',attempt);}}/>
 {state==='loading'&&!slow&&<div className="sb-preview-loading"><Skeleton className="h-full w-full"/><span>Loading preview</span></div>}
 {(state==='error'||slow)&&<div className="sb-preview-error"><span>{slow?'Still loading preview…':'Artwork saved · preview unavailable'}</span>{interactive&&<button type="button" onClick={event=>{event.stopPropagation();retry();}}><RefreshCw size={12}/>Retry preview</button>}{interactive&&<small>No generation charge.</small>}</div>}
 </div>;
}
