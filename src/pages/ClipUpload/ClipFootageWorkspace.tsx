import {clipListingAspect,clipProjectAspect} from '@/lib/clipListingAspect';
import {clipOutputDimensions,type ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
import {useAppSelector} from '@/store/hooks';
import {safeSessionStorage} from '@/lib/safeStorage';
import {parseFootageProjectDraft} from './footageProjectDraft';
import {ClipListingDetails} from './ClipListingDetails';
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowRight, Check, Film, Info, Layers, LoaderCircle, Plus, RefreshCw, RectangleHorizontal, Smartphone, Square, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import {
  contentApi,
  putToUploadUrl,
  type ContentDto,
} from "@/services/apiClient";
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {EditorTooltip} from '../ClipEditor/EditorTooltip';
import {recentClipDuration} from './clipStudioEntryModel';
const FOOTAGE_PAGE_SIZE=8;
const OUTPUT_FORMATS=[{value:'9:16',label:'Portrait',icon:Smartphone},{value:'16:9',label:'Landscape',icon:RectangleHorizontal},{value:'1:1',label:'Square',icon:Square},{value:'4:5',label:'Social',icon:Smartphone},{value:'3:4',label:'Portrait',icon:Smartphone},{value:'4:3',label:'Classic',icon:RectangleHorizontal}] as const;
function footageUrl(item:ContentDto){return `/content/${item.id}/media?variant=${item.clipExportReady?'render':'master'}`;}

export function ClipFootageWorkspace() {
  const navigate = useNavigate();
  const owner=useAppSelector(state=>state.auth.user?.uid);
  const draftKey=owner?`nxclip:footage-setup:v1:${owner}`:null;
  const [restoredKey,setRestoredKey]=useState<string|null>(null);
  const [dragging,setDragging]=useState(false);
  const dropDepth=useRef(0);

  const input = useRef<HTMLInputElement>(null);
  const [library, setLibrary] = useState<ContentDto[]>([]);
  const [selected, setSelected] = useState<ContentDto[]>([]);
  const [title, setTitle] = useState("");
  const [aspect, setAspect] = useState<ClipOutputAspect>("9:16");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mediaInfo,setMediaInfo]=useState<Record<string,{width:number;height:number;duration:number}>>({});
  const intent = useRef<{ key: string; id: string } | null>(null);
  const [libraryPage,setLibraryPage]=useState(0);
  const [libraryAttempt,setLibraryAttempt]=useState(0);
  const [libraryError,setLibraryError]=useState(false);
  const [hasMore,setHasMore]=useState(true);
  const libraryRoot=useRef<HTMLDivElement>(null);
  const libraryEnd=useRef<HTMLDivElement>(null);
  const loadingPageRef=useRef(true);
  useEffect(()=>{
    let active=true;setRestoredKey(null);setSelected([]);setTitle('');setAspect('9:16');
    if(!draftKey)return;
    const draft=parseFootageProjectDraft(safeSessionStorage.getItem(draftKey));
    if(!draft){setRestoredKey(draftKey);return;}
    setTitle(draft.title);setAspect(draft.aspect);
    void Promise.allSettled(draft.sourceIds.map(id=>contentApi.getUserContentById(id,{suppressErrorLog:true,cacheBust:true}))).then(results=>{
      if(!active)return;
      const clips=results.flatMap(result=>result.status==='fulfilled'&&result.value.contentType==='clip'&&result.value.storageKey&&result.value.status!=='deleted'?[result.value]:[]);
      setSelected(clips);setLibrary(previous=>[...new Map([...clips,...previous].map(item=>[item.id,item])).values()]);
      if(clips.length!==draft.sourceIds.length)setError('Some previously selected footage could not be restored. Add it again from your library.');
      setRestoredKey(draftKey);
    });
    return()=>{active=false;};
  },[draftKey]);
  useEffect(()=>{
    if(draftKey&&restoredKey===draftKey)safeSessionStorage.setItem(draftKey,JSON.stringify({version:1,title,aspect,sourceIds:selected.map(item=>item.id)}));
  },[draftKey,restoredKey,title,aspect,selected]);
  const restoring=Boolean(draftKey&&restoredKey!==draftKey);
  useEffect(()=>{
    let active=true;loadingPageRef.current=true;setLoading(true);setLibraryError(false);
    void contentApi.listClipProjects({limit:FOOTAGE_PAGE_SIZE,offset:libraryPage*FOOTAGE_PAGE_SIZE,scope:'footage'}).then(rows=>{
      if(!active)return;
      const footage=rows.filter(row=>!!row.storageKey&&row.status!=='deleted');
      setLibrary(previous=>[...new Map([...previous,...footage].map(row=>[row.id,row])).values()]);
      setHasMore(rows.length===FOOTAGE_PAGE_SIZE);
    }).catch(()=>{if(active)setLibraryError(true);}).finally(()=>{if(active){loadingPageRef.current=false;setLoading(false);}});
    return()=>{active=false;};
  },[libraryPage,libraryAttempt]);
  useEffect(()=>{
    if(!libraryEnd.current||!libraryRoot.current||loading||libraryError||!hasMore)return;
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting&&!loadingPageRef.current){loadingPageRef.current=true;setLibraryPage(page=>page+1);}
    },{root:libraryRoot.current,rootMargin:'0px 0px 200px 0px'});
    observer.observe(libraryEnd.current);return()=>observer.disconnect();
  },[library.length,loading,libraryError,hasMore]);
  async function upload(files: FileList) {
    if(busy||restoring)return;
    setBusy(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (!/\.(mp4|m4v)$/i.test(file.name) || file.size > 64 * 1024 * 1024)
          throw new Error("Choose MP4 footage up to 64 MB per file.");
        const destination = await contentApi.requestUploadUrl(
          file.name,
          file.type || "video/mp4",
          file.size,
        );
        await putToUploadUrl(
          destination.uploadUrl,
          file,
          file.type || "video/mp4",
        );
        const row = await contentApi.confirmUpload(
          destination.contentId || destination.assetId,
        );
        setLibrary((previous) => [row, ...previous]);
        setSelected((previous) => [...previous, row].slice(0, 20));
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Upload failed. Previously uploaded footage is preserved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    if (!selected.length || busy) return;
    setBusy(true);
    setError("");
    try {
      const key = JSON.stringify([
        selected.map((item) => item.id),
        aspect,
        title,
      ]);
      if (intent.current?.key !== key)
        intent.current = { key, id: crypto.randomUUID() };
      const project = await contentApi.createClipProject({
        requestId: intent.current.id,
        sourceContentIds: selected.map((item) => item.id),
        aspect,
        title,
      });
      if(draftKey)safeSessionStorage.removeItem(draftKey);
      navigate(`/create/clip/${project.id}/edit?step=trim&manual=1`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The project could not be saved. Retry this import.",
      );
    } finally {
      setBusy(false);
    }
  }
  function move(index: number, delta: number) {
    setSelected((previous) => {
      const next = [...previous];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  }
  return (
    <div className="space-y-3">
      {error&&<p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs">{error}</p>}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-3">
        <section aria-label="Upload footage" onDragEnter={event=>{event.preventDefault();if(event.dataTransfer.types.includes('Files')){dropDepth.current++;setDragging(true);}}} onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect=busy||restoring?'none':'copy';}} onDragLeave={event=>{event.preventDefault();dropDepth.current=Math.max(0,dropDepth.current-1);if(!dropDepth.current)setDragging(false);}} onDrop={event=>{event.preventDefault();dropDepth.current=0;setDragging(false);if(event.dataTransfer.files.length)void upload(event.dataTransfer.files);}} className={`flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-4 transition-colors ${dragging?'border-primary bg-primary/10':'border-primary/25 bg-primary/[0.025] hover:border-primary/50'}`}>
          <input ref={input} type="file" multiple accept="video/mp4,.m4v" className="hidden" onChange={event=>{if(event.target.files)void upload(event.target.files);event.currentTarget.value='';}}/>
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary"><Upload size={20}/></span>
          <div className="min-w-0 flex-1 space-y-0.5"><div className="flex items-center gap-1.5"><h2 className="!m-0 text-sm font-semibold !leading-5">{busy?'Uploading footage...':dragging?'Drop to upload':'Upload footage'}</h2><EditorTooltip content="MP4 or M4V up to 64 MB each and 128 MB per project. Select up to 20 clips, subject to your plan. Confirmed uploads stay in your Content Library."><button type="button" aria-label="Footage upload limits" className="inline-flex !h-5 !min-h-5 !w-5 items-center justify-center !p-0 text-muted-foreground"><Info size={12}/></button></EditorTooltip></div><span className="block !m-0 text-xs !leading-4 text-muted-foreground">Drag and drop videos, or browse your files.</span></div>
          <Button type="button" variant="outline" size="sm" disabled={busy||restoring} onClick={()=>input.current?.click()} className="!h-9 !min-h-9 gap-1.5 px-3 text-xs">{busy?<LoaderCircle size={14} className="animate-spin"/>:<Plus size={14}/>}Browse files</Button>
        </section>
        <section aria-label="Saved footage" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2"><h2 className="inline-flex items-center gap-2 text-xs font-semibold"><Film size={14} className="text-primary"/>Saved footage</h2><span className="text-[11px] text-muted-foreground">Select clips to add to your project</span></div>
          <div ref={libraryRoot} className="clip-footage-library max-h-[68dvh] overflow-y-auto pr-1">
            {!library.length&&(loading||hasMore&&!libraryError)?<div className="clip-footage-grid" aria-label="Loading footage">{Array.from({length:6},(_,index)=><div key={index} className="overflow-hidden rounded-lg border border-border"><Skeleton className="h-48 w-full rounded-none"/><div className="space-y-2 p-2.5"><Skeleton className="h-3 w-3/4"/><Skeleton className="h-3 w-1/2"/><Skeleton className="h-7 w-full"/></div></div>)}</div>:
              libraryError&&!library.length?<EmptyState icon={Film} title="Footage could not load" description="Try again or upload a clip to continue." action={<Button type="button" variant="outline" size="sm" onClick={()=>setLibraryAttempt(value=>value+1)}><RefreshCw size={14}/>Retry</Button>}/>:
              !library.length?<EmptyState icon={Film} title="Add your footage" description="Upload clips to start an editing project."/>:
              <div className="clip-footage-grid">{library.map(item=>{
                const added=selected.some(row=>row.id===item.id),info=mediaInfo[item.id];
                const ratio=clipListingAspect(item,info?info.width/info.height:undefined)??9/16;
                const duration=clipProjectAspect(item)&&recentClipDuration(item)?recentClipDuration(item):info?`${Math.floor(info.duration/60)}:${String(Math.floor(info.duration%60)).padStart(2,'0')}`:recentClipDuration(item);
                return <article key={item.id} className={`clip-footage-tile ${ratio>1.2?'clip-footage-tile-wide':''} min-w-0 overflow-hidden rounded-lg border bg-background/40 transition-colors ${added?'border-primary/60':'border-border hover:border-primary/30'}`}>
                  <div className="relative overflow-hidden bg-muted/20" style={{aspectRatio:ratio}}><AuthenticatedMediaPreview kind="video" src={footageUrl(item)} alt={item.title||'Footage preview'} playable className={clipProjectAspect(item)&&!item.clipExportReady?"object-cover":"object-contain"} wrapperClassName="h-full w-full" onLoad={event=>{const video=event.currentTarget;if(video instanceof HTMLVideoElement&&video.videoWidth>0&&video.videoHeight>0){if(Number.isFinite(video.duration))setMediaInfo(previous=>({...previous,[item.id]:{width:video.videoWidth,height:video.videoHeight,duration:video.duration}}));}}}/></div>
                  <div className="space-y-2 p-2.5"><h3 className="truncate text-xs font-semibold" title={item.title}>{item.title||'Untitled clip'}</h3><ClipListingDetails item={item} ratio={info?info.width/info.height:undefined} duration={duration}><Button type="button" variant={added?'secondary':'outline'} size="sm" className="!h-6 !min-h-6 gap-1 px-1.5 text-[11px]" aria-label={`Add ${item.title||'clip'} to project`} title={added?'Already added':'Add to project'} disabled={busy||restoring||added||selected.length>=20} onClick={()=>setSelected(previous=>previous.some(row=>row.id===item.id)?previous:[...previous,item].slice(0,20))}>{added?<Check size={13}/>:<Plus size={13}/>} {added?'Added':'Add'}</Button></ClipListingDetails></div>
                </article>;
              })}</div>
            }
            <div ref={libraryEnd} className="flex min-h-10 items-center justify-center pt-3" aria-live="polite">
              {library.length>0&&loading?<span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle size={13} className="animate-spin motion-reduce:animate-none"/>Loading more clips...</span>:libraryError&&library.length>0?<Button type="button" size="sm" variant="ghost" onClick={()=>setLibraryAttempt(value=>value+1)}><RefreshCw size={13}/>Retry loading clips</Button>:hasMore&&!loading?<Button type="button" size="sm" variant="ghost" onClick={()=>{if(!loadingPageRef.current){loadingPageRef.current=true;setLibraryPage(page=>page+1);}}}>Load more clips</Button>:library.length>0?<span className="text-[11px] text-muted-foreground">All available footage loaded</span>:null}
            </div>
          </div>
        </section>
        </div>
        <section aria-label="Create Project" className="space-y-4 rounded-xl border border-border bg-card p-3 sm:p-4 lg:sticky lg:top-4">
          <div className="flex items-center gap-2 border-b border-border pb-3"><Layers size={16} className="text-primary"/><h2 className="flex-1 text-sm font-semibold">Create Project</h2><EditorTooltip content="Creates a separate editing project from your selected footage. Your original clips remain in the Content Library."><button type="button" aria-label="About editing projects" className="inline-flex size-6 items-center justify-center text-muted-foreground"><Info size={13}/></button></EditorTooltip></div>
          <label className="flex flex-col gap-2 text-xs font-medium"><span>Project name</span><input disabled={busy||restoring} value={title} onChange={event=>setTitle(event.target.value)} maxLength={200} placeholder="Name your project" className="block h-9 w-full rounded-lg border border-input bg-background px-3 text-[13px] font-normal"/></label>
          <fieldset className="min-w-0"><legend className="mb-2 text-xs font-medium">Output format</legend><div className="grid grid-cols-3 gap-2">{OUTPUT_FORMATS.map(format=><button type="button" key={format.value} aria-pressed={aspect===format.value} disabled={busy||restoring} onClick={()=>setAspect(format.value)} className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2.5 transition-colors ${aspect===format.value?'border-primary/60 bg-primary/10 text-primary':'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground'}`}><format.icon size={17}/><span className="text-xs font-medium">{format.label}</span><span className="text-xs tabular-nums">{format.value}</span><span className="sr-only">{clipOutputDimensions(format.value).width} by {clipOutputDimensions(format.value).height} pixels</span></button>)}</div></fieldset>
          <div className="space-y-2"><div className="flex items-center justify-between"><h3 className="text-xs font-medium">Clip order</h3><span className="text-xs tabular-nums text-muted-foreground">{selected.length} / 20</span></div>
            {!selected.length?<EmptyState icon={Film} title="No clips selected" description="Add footage from the library to start." className="clip-footage-project-empty min-h-28 rounded-lg"/>:<ol className="clip-footage-selection max-h-[36dvh] space-y-1.5 overflow-y-auto">{selected.map((item,index)=><li key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-background/30 px-2 py-1.5"><span className="inline-flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[11px] tabular-nums text-muted-foreground">{index+1}</span><span className="min-w-0 flex-1 truncate text-xs font-medium" title={item.title}>{item.title||'Untitled clip'}</span><div className="flex shrink-0 items-center gap-0.5"><Button type="button" variant="ghost" size="icon-sm" disabled={!index||busy} aria-label={`Move ${item.title} earlier`} onClick={()=>move(index,-1)}><ArrowUp size={13}/></Button><Button type="button" variant="ghost" size="icon-sm" disabled={index===selected.length-1||busy} aria-label={`Move ${item.title} later`} onClick={()=>move(index,1)}><ArrowDown size={13}/></Button><Button type="button" variant="ghost" size="icon-sm" disabled={busy||restoring} aria-label={`Remove ${item.title} from selection`} onClick={()=>setSelected(previous=>previous.filter(row=>row.id!==item.id))}><X size={13}/></Button></div></li>)}</ol>}
          </div>
          <Button type="button" variant="brand-gradient" className="h-10 w-full gap-2 text-sm font-semibold" disabled={!selected.length||busy||restoring} onClick={()=>void create()}>{busy?<LoaderCircle size={15} className="animate-spin motion-reduce:animate-none"/>:<ArrowRight size={15}/>} {busy?'Preparing your project...':'Create editing project'}</Button>
        </section>
      </div>
    </div>
  );
}
