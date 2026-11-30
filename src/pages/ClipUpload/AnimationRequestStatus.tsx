import {AlertCircle,LoaderCircle,RefreshCw,Trash2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {ContentDto} from '@/services/apiClient';
export function AnimationRequestStatus({project,busy,onResume,onRefresh,onOpenSaved,onDiscard,onNewDraft}:{project:ContentDto;busy:boolean;onResume:()=>void;onRefresh:()=>void;onOpenSaved:(id:string)=>void;onDiscard:(id:string)=>Promise<void>;onNewDraft:()=>void}){
 const status=project.animationExecution;
 const blocked=status?.phase==='blocked',cancelled=status?.phase==='cancelled';
 const canDiscard=blocked?status.blockingCanDiscard:status?.canDiscard;
 const active=!status||(!status.canResume&&!['blocked','failed','cancelled','recovery-required'].includes(status.phase));
 const label=blocked?'Blocked':cancelled?'Discarded':status?.phase==='failed'?'Failed':status?.phase==='recovery-required'?'Needs review':status?.canResume?status.hasStarted?'Paused':'Not started':'Generating';
 return <div role="status" aria-live="polite" className={`space-y-2 rounded-lg border p-3 ${active?'border-primary/20 bg-primary/5':'border-amber-500/20 bg-amber-500/5'}`}>
  <p className="flex items-center gap-2 !bg-transparent text-xs font-semibold !text-foreground">{active?<LoaderCircle className="h-3.5 w-3.5 animate-spin"/>:<AlertCircle className="h-3.5 w-3.5"/>}{label}</p>
  <p className="!bg-transparent text-xs leading-relaxed !text-muted-foreground">{blocked?status.blockingUnavailable?'An earlier deleted clip still has a saved AI request. Discard that unstarted request to continue.':'An earlier AI request is blocking this one. Open it or discard it if it has not started.':cancelled?'This request was discarded before generation. Your image is unchanged.':status?.phase==='recovery-required'?'This request needs review before another generation can start.':status?.canResume?'Generation could not continue. Your image and instructions are saved.':status?.phase==='failed'?'Generation failed. Your original image is safe.':'Your request is processing. This page will show the video after it finishes.'}</p>
  <div className="flex flex-wrap items-center gap-2">
   {status?.canResume&&<Button type="button" size="sm" variant="outline" disabled={busy} onClick={onResume}>{status.hasStarted?'Resume saved request':'Start saved request'}</Button>}
   {cancelled&&<Button type="button" size="sm" variant="outline" disabled={busy} onClick={onNewDraft}>Edit prompt and start again</Button>}
   {blocked&&!status.blockingUnavailable&&status.blockingClipId&&<Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>onOpenSaved(status.blockingClipId!)}>Open earlier request</Button>}
   {canDiscard&&<Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>void onDiscard(blocked?status!.blockingClipId!:project.id)}><Trash2 className="h-3.5 w-3.5"/>{blocked?'Discard earlier request':'Discard request'}</Button>}
   <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onRefresh}><RefreshCw className="h-3.5 w-3.5"/>Refresh status</Button>
  </div>
 </div>;
}
