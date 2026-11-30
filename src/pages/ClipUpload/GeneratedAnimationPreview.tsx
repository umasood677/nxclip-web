import {useState} from 'react';
import {ArrowRight,Check,Film,Image as ImageIcon,LoaderCircle,Video} from 'lucide-react';
import {AuthenticatedMediaPreview} from '@/components/AuthenticatedMediaPreview';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import type {ContentDto} from '@/services/apiClient';

export function GeneratedAnimationPreview({project,source,busy,onOpen,onRecover,onRefresh,onOpenSaved}:{project:ContentDto;source:ContentDto|null;busy:boolean;onOpen:()=>void;onRecover:()=>void;onRefresh:()=>void;onOpenSaved?:(id:string)=>void}){
 const [view,setView]=useState<'animation'|'source'>('animation');
 const execution=project.animationExecution;
 const failed=project.status==='generation_failed'||project.renderStatus==='failed'||execution?.phase==='failed';
 const waiting=execution?.canResume||execution?.phase==='blocked';
 const review=execution?.phase==='recovery-required';
 const pending=!failed&&(project.status==='processing'||['queued','processing'].includes(project.renderStatus??'')||!project.storageKey);
 const frozen=Boolean(project.clipEditSpec?.extras?.videoExecution||project.clipEditSpec?.extras?.stillExecution);
 const original=frozen?`/content/${project.id}/media?variant=animation-source`:source?`/content/${source.id}/media`:null;
 const title=project.title?.replace(/\.(png|jpe?g|webp)$/i,'').trim();
 const displayTitle=title&&!/^(cover[-_]?\d+|[\da-f-]{32,})$/i.test(title)?title:'Animated clip';
 const duration=project.clipEditSpec?.animate?.durationSec??Math.max(0,(project.clipEditSpec?.outMs??0)-(project.clipEditSpec?.inMs??0))/1000;
 return <>
  <header className="space-y-1.5">
   <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
    <h2 className="flex items-center gap-2 text-sm font-semibold"><Film className="h-4 w-4 shrink-0 text-primary"/>Animation preview</h2>
    <div className="flex items-center gap-2">
     <div role="group" aria-label="Preview view" className="flex items-center gap-0.5">
      {([{id:'animation',label:'Animation',Icon:Video},{id:'source',label:'Source image',Icon:ImageIcon}] as const).map(({id,label,Icon})=><button key={id} type="button" aria-pressed={view===id} disabled={id==='source'&&!original} onClick={()=>setView(id)} className={`!inline-flex !h-7 !min-h-7 !w-auto items-center gap-1 !rounded-md !border-0 !bg-transparent !px-2 !py-0 !text-[11px] !font-medium !leading-none !shadow-none transition-colors hover:!bg-white/5 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 ${view===id?'!text-primary underline decoration-primary/70 decoration-2 underline-offset-4':'!text-muted-foreground hover:!text-foreground'}`}><Icon className="!h-3 !w-3 shrink-0"/>{label}</button>)}
     </div>
   <span role="status" aria-live="polite" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium ${failed?'bg-destructive/10 text-destructive':pending?'bg-primary/10 text-primary':'bg-emerald-500/10 text-emerald-400'}`}>
    {pending&&!waiting&&!review?<LoaderCircle className="h-3 w-3 animate-spin motion-reduce:animate-none"/>:failed||waiting||review?null:<Check className="h-3 w-3"/>}{review?'Needs review':failed?'Failed':waiting?'Waiting':pending?'Generating':'Ready'}
   </span>
    </div>
   </div>
   <div className="flex min-w-0 items-center justify-between gap-3">
    <p className="min-w-0 truncate text-xs text-muted-foreground" title={project.title}>{displayTitle}</p>
    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{project.clipEditSpec?.aspect||project.aspectRatio}{duration?` · ${Number(duration.toFixed(2))}s`:''}</span>
   </div>
  </header>
  <div className="relative flex h-[min(56dvh,560px)] min-h-48 items-center justify-center overflow-hidden rounded-lg bg-black/35">
   {view==='source'&&original?<AuthenticatedMediaPreview kind="image" src={original} alt="Original image used to generate this clip" priority disableRemoteFallback className="h-full w-full object-contain" wrapperClassName="absolute inset-0 h-full w-full"/>:project.storageKey?<video src={buildGatewayProxyUrl(project.cdnUrl||`/content/${project.id}/media`)} controls playsInline preload="metadata" className="block max-h-full max-w-full object-contain"/>:waiting||review||failed?<div className="max-w-sm space-y-3 p-5 text-center"><Film className="mx-auto h-6 w-6 text-muted-foreground"/><p className="text-sm font-medium">{review?'This request needs review':failed?'Animation could not finish':execution?.phase==='blocked'?'Another animation needs attention':'Your animation request is saved'}</p><p className="text-xs leading-relaxed text-muted-foreground">{review?'Its submission status needs checking before another request can start.':failed?'Your source image is safe. Review this request before creating another animation.':execution?.phase==='blocked'?'Open the earlier saved request to continue.':'Generation has not started or needs to resume. Use the saved request below.'}</p></div>:<Skeleton className="h-full w-full rounded-lg"/>}
  </div>
  {failed&&!execution&&<div className="space-y-2 rounded-lg border border-destructive/20 p-3"><p className="text-xs text-muted-foreground">{(project as ContentDto&{failureReason?:string}).failureReason||'Your saved request can be recovered.'}</p><Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRecover}>Recover request</Button></div>}
  <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
   <p className="text-[11px] text-muted-foreground">{view==='source'?'Original image · unchanged':project.storageKey?'Continue editing your animation.':execution?.canResume?'Resume uses your existing authorization.':'Your source image is safe.'}</p>
   {project.storageKey?<Button type="button" variant="brand-gradient" className="min-h-10 text-xs" disabled={busy||pending||failed} onClick={onOpen}>{busy?<LoaderCircle className="h-3.5 w-3.5 animate-spin"/>:<ArrowRight className="h-3.5 w-3.5"/>}{busy?'Opening editor...':'Open Clip Editor'}</Button>:execution?.canResume?<Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRecover}>{busy?'Resuming...':'Resume saved request'}</Button>:execution?.blockingClipId&&onOpenSaved?<Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>onOpenSaved(execution.blockingClipId!)}>Open saved animation</Button>:<Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRefresh}>Refresh status</Button>}
  </footer>
 </>;
}
