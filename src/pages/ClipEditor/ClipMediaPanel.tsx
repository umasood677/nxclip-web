import {MediaAspectRatio} from '@/components/MediaAspectRatio';
import {useEffect,useRef,useState} from 'react';
import {Plus,Upload,LoaderCircle,Play,Info,Search,Film} from 'lucide-react';
import {contentApi,putToUploadUrl,type ContentDto} from '@/services/apiClient';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {EditorTooltip} from './EditorTooltip';
import {EmptyState} from '@/components/common/EmptyState';
import type {ManualClip} from './manualTimeline';

export function ClipMediaPanel({projectId,sources,disabled,onAppend,onPreview}:{projectId:string;sources:Array<Omit<ManualClip,'instanceId'>&{instanceId?:string}>;disabled?:boolean;onAppend:(contentId:string,requestId:string)=>Promise<void>;onPreview:(contentId:string)=>void}){
  const [open,setOpen]=useState(false),[items,setItems]=useState<ContentDto[]>([]),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [query,setQuery]=useState(''),[visible,setVisible]=useState(8);
  const input=useRef<HTMLInputElement>(null),intents=useRef(new Map<string,string>());
  const imported=Array.from(new Map(sources.map(source=>[source.contentId,source])).values());
  useEffect(()=>{if(!open)return;let active=true;setLoading(true);setFailed(false);
    void contentApi.getUserContentList(100).then(rows=>{if(active)setItems(rows.filter(item=>item.contentType==='clip'&&!!item.storageKey&&item.id!==projectId));}).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[open,attempt,projectId]);
  async function append(contentId:string){if(busy||disabled)return;setBusy(true);setError('');
    if(!intents.current.has(contentId))intents.current.set(contentId,crypto.randomUUID());
    try{await onAppend(contentId,intents.current.get(contentId)!);}catch(reason){setError(reason instanceof Error?reason.message:'Footage could not be added.');}finally{setBusy(false);}
  }
  async function upload(file:File){if(busy||disabled)return;setBusy(true);setError('');try{
    if(!/\.(mp4|m4v)$/i.test(file.name)||file.size>64*1024*1024)throw new Error('Choose MP4 footage up to 64 MB.');
    const destination=await contentApi.requestUploadUrl(file.name,file.type||'video/mp4',file.size);
    await putToUploadUrl(destination.uploadUrl,file,file.type||'video/mp4');
    const item=await contentApi.confirmUpload(destination.contentId||destination.assetId);setItems(rows=>[item,...rows]);
    const requestId=crypto.randomUUID();intents.current.set(item.id,requestId);await onAppend(item.id,requestId);
  }catch(reason){setError(reason instanceof Error?reason.message:'Upload could not complete. Confirmed uploads remain in your media library.');}finally{setBusy(false);}}
  const available=items.filter(item=>!imported.some(source=>source.contentId===item.id)&&(!query.trim()||(item.title||'Untitled clip').toLowerCase().includes(query.trim().toLowerCase())));
  return <section aria-label="Project media" className="clip-project-media space-y-3 rounded-xl border border-border bg-card p-3">
    <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold"><Film size={15} className="shrink-0 text-primary" aria-hidden="true"/>Project media</h2><div className="flex items-center gap-2"><span className="text-[11px] text-muted-foreground">{imported.length} {imported.length===1?'source':'sources'}</span><EditorTooltip content="Preview a source here. Add footage to the end, then trim or reorder it on the timeline. Appending saves your draft; apply pending timeline edits first. Library originals remain unchanged."><button type="button" aria-label="How to use project media" className="media-icon-action"><Info size={14}/></button></EditorTooltip></div></div>
    <div className="space-y-1.5">{imported.map((source,index)=><button type="button" key={source.contentId} className="media-source-row" disabled={busy||disabled} onClick={()=>onPreview(source.contentId)} aria-label={`Preview ${source.label||'source clip'}`}>
      <SourceThumbnail src={source.contentId===projectId?`/content/${projectId}/media?variant=master`:`/content/${projectId}/media?variant=source&source=${encodeURIComponent(source.contentId)}`} label={source.label||"Source clip"}/>
      <span className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-medium" title={source.label}>{source.label||'Source clip'}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">Source {index+1} · Preview</span></span><Play size={13} className="shrink-0 text-muted-foreground"/>
    </button>)}</div>
    <input ref={input} type="file" accept="video/mp4,.m4v" className="hidden" onChange={event=>{const file=event.target.files?.[0];if(file)void upload(file);event.currentTarget.value='';}}/>
    <Button variant="outline" className="media-upload w-full gap-2" disabled={busy||disabled} onClick={()=>input.current?.click()}>{busy?<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>:<Upload size={14}/>}{busy?'Adding footage…':'Upload footage'}</Button>
    {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
    <details open={open} onToggle={event=>setOpen(event.currentTarget.open)} className="border-t border-border pt-2"><summary className="cursor-pointer py-1 text-xs font-medium">Add from library</summary><div className="mt-2 space-y-2">
      <label className="media-library-search flex items-center gap-2 rounded-md border border-border px-2"><Search size={13} className="shrink-0 text-muted-foreground"/><input aria-label="Search saved footage" value={query} onChange={event=>{setQuery(event.target.value);setVisible(8);}} placeholder="Search footage" className="min-w-0 w-full bg-transparent outline-none"/></label>
      {loading?<div className="space-y-1.5">{[0,1,2].map(row=><Skeleton key={row} className="h-12 w-full rounded-md"/>)}</div>:failed?<Button variant="outline" className="media-upload" onClick={()=>setAttempt(value=>value+1)}>Retry media library</Button>:!available.length?<EmptyState title={query?'No matching footage':'No additional footage'} description={query?'Try another name.':'Upload footage to extend this sequence.'} className="min-h-0"/>:<div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">{available.slice(0,visible).map(item=><button type="button" key={item.id} className="media-source-row" title={item.title} aria-label={`Append ${item.title||'untitled clip'} to timeline`} disabled={busy||disabled} onClick={()=>void append(item.id)}>
        <SourceThumbnail src={`/content/${item.id}/media`} label={item.title||"Saved clip"}/><span className="min-w-0 flex-1 truncate text-left text-xs font-medium">{item.title||'Untitled clip'}</span><Plus size={14} className="shrink-0 text-primary"/>
      </button>)}{visible<available.length&&<Button variant="ghost" className="media-upload w-full" onClick={()=>setVisible(count=>count+8)}>Show more footage</Button>}</div>}
    </div></details>
  </section>;
}

/** Clip thumbnail fields may point at MP4 media, so always decode a video frame.
 * Shared preview waits for auth, retries transient failures and seeks off frame zero. */
function SourceThumbnail({src,label}:{src:string;label:string}){
 const [ratio,setRatio]=useState<number>();
 return <span className="media-source-thumbnail relative block shrink-0 overflow-hidden rounded bg-muted/40">
   <AuthenticatedMediaPreview priority kind="video" onLoad={event=>{const video=event.currentTarget;if(video instanceof HTMLVideoElement&&video.videoWidth>0&&video.videoHeight>0)setRatio(video.videoWidth/video.videoHeight);}} src={src} alt={label} showPlayBadge={false} loadingCompact className="object-cover" wrapperClassName="absolute inset-0 h-full w-full"/>
 <MediaAspectRatio measured={ratio} className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] text-white [&>svg]:size-2.5"/>
 </span>;
}
