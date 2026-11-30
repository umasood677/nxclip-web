import { useEffect, useState } from 'react';
import { Film, ArrowUpRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { contentApi, type ContentDto } from '@/services/apiClient';
import { EmptyState } from '@/components/common/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export function ClipStudioLibrary() {
  const [items,setItems]=useState<ContentDto[]>([]);
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;setLoading(true);setFailed(false);
    void contentApi.getUserContentList(40).then(result=>{
      if(active)setItems(result.filter(item=>item.contentType==='clip').sort((a,b)=>new Date(b.updatedAt??b.createdAt).getTime()-new Date(a.updatedAt??a.createdAt).getTime()).slice(0,8));
    }).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[attempt]);
  return <section aria-label="Recent clips" className="space-y-3">
    <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Continue editing</h2><Link to="/my-content" className="text-xs text-muted-foreground hover:text-foreground">Content Library <ArrowUpRight className="inline h-3 w-3" /></Link></div>
    {loading?<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-24 rounded-xl" />)}</div>:
      failed?<EmptyState title="Clips could not load" description="Your saved clips remain in the Content Library." action={<Button variant="outline" size="sm" onClick={()=>setAttempt(n=>n+1)}><RefreshCw size={14} className="mr-2"/>Retry</Button>}/>:
      !items.length?<EmptyState icon={Film} title="Your next clip starts here" description="Animate an image, upload footage, or create a new AI clip above." className="min-h-32"/>:
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map(item=><Link key={item.id} to={`/create/clip/${item.id}/edit?step=trim&manual=1`} className="group flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4 transition-colors hover:border-violet-400/40 hover:bg-violet-400/5">
        <span className="rounded-lg border border-white/10 bg-white/5 p-2 text-violet-300"><Film size={18}/></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium" title={item.title??'Untitled clip'}>{item.title||'Untitled clip'}</p><p className="mt-1 text-[10px] capitalize text-muted-foreground">{String(item.status).replaceAll('_',' ')} · {item.aspectRatio??'Video'}</p><p className="mt-2 text-[10px] text-muted-foreground">Edited {new Date(item.updatedAt??item.createdAt).toLocaleDateString()}</p></div><ArrowUpRight size={13} className="text-muted-foreground group-hover:text-violet-300"/>
      </Link>)}</div>}
  </section>;
}
