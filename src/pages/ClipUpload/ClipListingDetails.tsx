import {clipProjectAspect} from '@/lib/clipListingAspect';
import type {ReactNode} from 'react';
import type {ContentDto} from '@/services/apiClient';
import {MediaAspectRatio} from '@/components/MediaAspectRatio';
import {clipProjectStatus,recentClipDuration} from './clipStudioEntryModel';

export function ClipListingDetails({item,ratio,duration,children}:{item:ContentDto;ratio?:number;duration?:string|null;children?:ReactNode}) {
  const state=clipProjectStatus(item);
  const stamp=item.updatedAt||item.createdAt;
  const date=new Date(stamp);
  const valid=Number.isFinite(date.getTime());
  const tones={ready:'text-emerald-400',processing:'text-violet-300',warning:'text-amber-300',error:'text-rose-400',neutral:'text-muted-foreground'};
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] leading-4">
      <span className={`inline-flex min-w-0 items-center gap-1.5 font-medium ${tones[state.tone]}`}><span className="size-1.5 shrink-0 rounded-full bg-current"/>{state.label}</span>
      <MediaAspectRatio value={clipProjectAspect(item)??item.aspectRatio} measured={clipProjectAspect(item)?undefined:ratio} className="text-muted-foreground"/>
      {(duration??recentClipDuration(item))&&<span className="tabular-nums text-muted-foreground" title="Clip duration">{duration??recentClipDuration(item)}</span>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/60 pt-1.5">
      {valid&&<time dateTime={stamp} title={`Last edited ${date.toLocaleString()}`} className="inline-flex flex-wrap items-center gap-x-1.5 text-[10px] leading-4 tabular-nums text-muted-foreground"><span>{date.toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span><span>{date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</span></time>}
      {children&&<div className="ml-auto flex items-center gap-1">{children}</div>}
    </div>
  </div>;
}
