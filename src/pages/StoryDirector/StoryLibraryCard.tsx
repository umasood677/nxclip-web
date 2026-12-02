import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Clapperboard,MoreHorizontal,Trash2} from 'lucide-react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {contentApi} from '@/services/apiClient';
type Story=Awaited<ReturnType<typeof contentApi.storyDirector.list>>[number];
export function StoryLibraryCard({story,deleting,onDelete,variant='standard'}:{story:Story;deleting:boolean;onDelete:()=>void;variant?:'standard'|'compact'}){
 const card=useRef<HTMLElement>(null),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(true),[active,setActive]=useState(0),[confirm,setConfirm]=useState(false),[pageVisible,setPageVisible]=useState(typeof document==='undefined'||!document.hidden);
 const images=[...new Set(story.thumbnail_content_ids?.length?story.thumbnail_content_ids:story.thumbnail_content_id?[story.thumbnail_content_id]:[])];
 const imageKey=images.join('|');
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches),visibility=()=>setPageVisible(!document.hidden);update();media.addEventListener('change',update);document.addEventListener('visibilitychange',visibility);const observer=new IntersectionObserver(entries=>setVisible(entries[0]?.isIntersecting??false),{threshold:.15});if(card.current)observer.observe(card.current);return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);};},[]);
 useEffect(()=>{setActive(0);},[imageKey]);
 useEffect(()=>{if(!visible||!pageVisible||reduced||images.length<2)return;const timer=setInterval(()=>setActive(index=>(index+1)%images.length),4500);return()=>clearInterval(timer);},[visible,pageVisible,reduced,imageKey,images.length]);
 const ratio=/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(story.aspect??'');
 const artworkRatio=ratio&&Number(ratio[1])>0&&Number(ratio[2])>0?Number(ratio[1])/Number(ratio[2]):16/9;
 const step=story.resume_step??(images.length?'directions':'story');
 const url='/create/story-engine?'+new URLSearchParams({story:story.id,step});
 return <article ref={card} className={'se-story-card se-library-card se-library-card-'+variant} style={{'--story-art-ratio':artworkRatio} as CSSProperties} data-art-aspect={story.aspect??'16:9'}>
  <Link className="se-story-open" to={url} aria-label={'Continue '+story.title}>
   <div className="se-library-art" data-moving={visible&&pageVisible&&!reduced}>
    {images.length?images.map((id,index)=><div key={id} className={'se-library-slide'+(index===active?' is-active':'')} aria-hidden={index!==active}>{(visible||index===0)&&<AuthenticatedImage src={`/content/${id}/media`} alt={index===active?story.title+' · direction artwork':''} disableRemoteFallback placeholderAspectRatio={String(artworkRatio)} wrapperClassName="absolute inset-0 se-library-image" className="se-library-image-content" loading="lazy"/>}</div>):<div className="se-planned-art"><Clapperboard size={25}/><span>Story plan</span></div>}
    <span className="se-library-stage">{story.phase??'Story plan'}</span>
    {!!story.direction_count&&<span className="se-library-directions">{story.direction_count} creative {story.direction_count===1?'direction':'directions'}</span>}
    {images.length>1&&<div className="se-library-dots" aria-label={`${images.length} saved artworks`}>{images.map((id,index)=><i key={id} className={index===active?'is-active':''}/>)}</div>}
   </div>
   <div className="se-library-info"><h3>{story.title}</h3><div><span>{[story.aspect,story.duration_frames?`${story.duration_frames/30}s`:undefined].filter(Boolean).join(' · ')}{story.needs_attention?' · Needs attention':''}</span><span className="se-library-continue">{story.playable?'Watch':'Continue'} <ArrowRight size={13}/></span></div><time>{story.created_at?new Date(story.created_at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Saved story'}</time></div>
  </Link>
  <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="se-library-menu" aria-label={'Manage '+story.title} disabled={deleting}><MoreHorizontal size={17}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem variant="destructive" onClick={()=>setConfirm(true)}><Trash2 size={14}/>Delete story</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Delete this story?</DialogTitle><DialogDescription>Remove “{story.title}” from My Stories. Uploaded media is kept.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={deleting} onClick={()=>setConfirm(false)}>Keep story</Button><Button variant="destructive" disabled={deleting} onClick={()=>{setConfirm(false);onDelete();}}>Delete story</Button></DialogFooter></DialogContent></Dialog>
 </article>;
}
