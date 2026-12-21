import {PRODUCTION_STYLES} from '@/lib/storyCore/contracts/production-style';
import {initialRecentStrip,rememberRecentStart,RECENT_LAYOUT_INTERVAL_MS} from './recentStoryLayouts';
import {savedArtworkLabel} from './storyArtworkLabels';
import {formatStoryDuration} from '@/lib/storyCore/contracts/timing';
import {INITIAL_STORY_LIMITS} from '@/lib/storyCore/contracts/planning';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Clapperboard,MoreHorizontal,Trash2} from 'lucide-react';
import {StoryArtworkImage} from './StoryArtworkImage';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {contentApi} from '@/services/apiClient';
type Story=Awaited<ReturnType<typeof contentApi.storyDirector.list>>[number];
export function StoryLibraryCard({story,deleting,onDelete,variant='standard',motion=true,initialStrip,layoutDelayMs=0}:{story:Story;deleting:boolean;onDelete:()=>void;variant?:'standard'|'compact'|'overview';motion?:boolean;initialStrip?:boolean;layoutDelayMs?:number}){
 const card=useRef<HTMLElement>(null),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(true),[active,setActive]=useState(0),[confirm,setConfirm]=useState(false),[pageVisible,setPageVisible]=useState(typeof document==='undefined'||!document.hidden);
 const images=[...new Set(story.thumbnail_content_ids?.length?story.thumbnail_content_ids:story.thumbnail_content_id?[story.thumbnail_content_id]:[])];
 const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
 const overview=variant==='overview';
 const [libraryRows,setLibraryRows]=useState(42);
 useEffect(()=>{if(variant!=='standard'||!card.current)return;const node=card.current,update=()=>{const rows=Math.ceil((node.getBoundingClientRect().height+16)/8);setLibraryRows(previous=>previous===rows?previous:rows);};const observer=new ResizeObserver(update);observer.observe(node);update();return()=>observer.disconnect();},[variant]);
 const [strip,setStrip]=useState(()=>{if(!overview)return false;if(initialStrip!==undefined)return initialStrip;try{return initialRecentStrip(story.id,window.sessionStorage);}catch{return initialRecentStrip(story.id);}}),[menuOpen,setMenuOpen]=useState(false);
 useEffect(()=>{if(overview&&initialStrip===undefined)try{rememberRecentStart(story.id,strip,window.sessionStorage);}catch{/* Storage is optional. */}},[overview,story.id]);
 const cinematicStrip=overview&&images.length>0&&strip;
 const planningOnly=overview&&images.length===0;
 const moving=images.length>0&&motion&&visible&&pageVisible&&!reduced&&!hovered&&!focused&&!confirm&&!deleting&&!menuOpen;
 const previews=images.slice(0,3);
 const imageKey=images.join('|');
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches),visibility=()=>setPageVisible(!document.hidden);update();media.addEventListener('change',update);document.addEventListener('visibilitychange',visibility);const observer=new IntersectionObserver(entries=>setVisible(entries[0]?.isIntersecting??false),{threshold:.15});if(card.current)observer.observe(card.current);return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',visibility);};},[]);
 useEffect(()=>{setActive(0);},[imageKey]);
 useEffect(()=>{if(!moving||images.length<2)return;const timer=setInterval(()=>setActive(index=>(index+1)%images.length),4500);return()=>clearInterval(timer);},[moving,imageKey,images.length]);
 useEffect(()=>{if(!overview||!moving||!images.length)return;const timer=setInterval(()=>setStrip(value=>!value),RECENT_LAYOUT_INTERVAL_MS);return()=>clearInterval(timer);},[overview,moving,imageKey,images.length]);
 const ratio=/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(story.aspect??'');
 const artworkRatio=ratio&&Number(ratio[1])>0&&Number(ratio[2])>0?Number(ratio[1])/Number(ratio[2]):16/9;
 const step=story.resume_step??(images.length?'directions':'story');
 const url='/create/story-engine?'+new URLSearchParams({story:story.id,step});
 const management=<DropdownMenu onOpenChange={setMenuOpen}><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="se-library-menu" aria-label={'Manage '+story.title} disabled={deleting}><MoreHorizontal size={17}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem variant="destructive" onClick={()=>setConfirm(true)}><Trash2 size={14}/>Delete story</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
 const visualStyle=PRODUCTION_STYLES.find(style=>style.id===story.production_style)?.label;
 const displayDate=story.created_at?new Date(story.created_at):undefined;
 const dateLabel=displayDate&&!Number.isNaN(displayDate.getTime())?displayDate.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):undefined;
 return <article ref={card} className={'se-story-card se-library-card se-library-card-'+variant+(cinematicStrip?' is-cinematic-strip':'')+(planningOnly?' is-planning-only':'')} style={{...(variant==='standard'?{gridRowEnd:`span ${libraryRows}`}:{ }),'--story-art-ratio':artworkRatio,'--recent-layout-delay':layoutDelayMs+'ms','--overview-min-height':`${Math.max(248,Math.min(358,184/artworkRatio+28))}px`,'--overview-mobile-min-height':`${Math.max(380,Math.min(490,216/artworkRatio+110))}px`} as CSSProperties} data-motion={moving} data-presentation={overview?(planningOnly?'planning':cinematicStrip?'strip':'overview'):undefined} data-art-aspect={story.aspect??'16:9'} data-art-layout={artworkRatio>1.2?'landscape':artworkRatio<.9?'portrait':'square'} onPointerEnter={event=>{if(event.pointerType==='mouse')setHovered(true);}} onPointerLeave={()=>setHovered(false)} onPointerDownCapture={()=>setFocused(false)} onFocusCapture={event=>setFocused(event.target instanceof HTMLElement&&event.target.matches(':focus-visible'))} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
  {overview?<>{images.length>0&&<Link className="se-overview-cover" to={url} aria-label={'Continue '+story.title}><div className="se-library-art" data-moving={moving}>{images.length?images.map((id,index)=><div key={id} className={'se-library-slide'+(index===active?' is-active':'')} aria-hidden={index!==active}>{(visible||index===0)&&<StoryArtworkImage src={`/content/${id}/media`} alt={index===active?story.title+' · saved artwork':''} disableRemoteFallback placeholderAspectRatio={String(artworkRatio)} wrapperClassName="absolute inset-0 se-library-image" className="se-library-image-content" loading="lazy"/>}</div>):<div className="se-planned-art"><Clapperboard size={25}/><span>Story plan</span></div>}<span className="se-overview-phase">{story.phase??'Story plan'}</span></div></Link>}
   <div className="se-overview-info"><span className="se-overview-eyebrow">{planningOnly?'STORY PLANNING':cinematicStrip?story.phase??'Story plan':'PICK UP WHERE YOU LEFT OFF'}</span><h3><Link to={url}>{story.title}</Link></h3><p>{[story.aspect,story.duration_frames?formatStoryDuration(story.duration_frames,story.frame_rate??INITIAL_STORY_LIMITS.frameRate):undefined].filter(Boolean).join(' · ')}{visualStyle&&<>{(story.aspect||story.duration_frames)?' \u00b7 ':''}<strong><em>{visualStyle}</em></strong></>}</p><p className="se-overview-progress" data-attention={!!story.needs_attention}>{story.needs_attention?'Saved production needs attention':story.direction_count?`${story.direction_count} creative ${story.direction_count===1?'direction':'directions'}`:'Story planning'}</p>{dateLabel&&<time dateTime={story.created_at}>Created {dateLabel}</time>}<div className="se-overview-actions"><Button asChild><Link to={url}>{story.playable?'Review production':'Continue story'}<ArrowRight size={14}/></Link></Button>{management}</div></div>
   {images.length>0&&<div className="se-overview-directions"><div className="se-overview-previews-heading"><span>Saved artwork</span><span>{images.length>3?`3 of ${images.length}`:images.length} {images.length===1?'preview':'previews'}</span></div><div className="se-overview-preview-grid">{previews.map((id,index)=><button key={id} type="button" aria-label={`View ${savedArtworkLabel(story,id)} for ${story.title}`} title={savedArtworkLabel(story,id)} aria-pressed={index===active} onClick={()=>setActive(index)}><div className="se-overview-preview-image">{visible&&<StoryArtworkImage src={`/content/${id}/media`} alt={`${story.title} · ${savedArtworkLabel(story,id)}`} disableRemoteFallback placeholderAspectRatio={String(artworkRatio)} wrapperClassName="absolute inset-0 se-library-image" className="se-library-image-content" loading="lazy" loadingCompact/>}</div><span title={savedArtworkLabel(story,id)}>{savedArtworkLabel(story,id)}</span></button>)}</div></div>}
  </>:<>
  <Link className="se-story-open" to={url} aria-label={'Continue '+story.title}>
   <div className="se-library-art" data-moving={moving}>
    {images.length?images.map((id,index)=><div key={id} className={'se-library-slide'+(index===active?' is-active':'')} aria-hidden={index!==active}>{(visible||index===0)&&<StoryArtworkImage src={`/content/${id}/media`} alt={index===active?story.title+' · direction artwork':''} disableRemoteFallback placeholderAspectRatio={String(artworkRatio)} wrapperClassName="absolute inset-0 se-library-image" className="se-library-image-content" loading="lazy"/>}</div>):<div className="se-planned-art"><Clapperboard size={25}/><span>Story plan</span></div>}
    {variant==='standard'&&<span className="se-library-aspect">{story.aspect??'16:9'} · {artworkRatio>1.2?'Landscape':artworkRatio<.9?'Portrait':'Square'}</span>}
    <span className="se-library-stage">{story.phase??'Story plan'}</span>
    {!!story.direction_count&&<span className="se-library-directions">{story.direction_count} creative {story.direction_count===1?'direction':'directions'}</span>}
    {images.length>1&&<div className="se-library-dots" aria-label={`${images.length} saved artworks`}>{images.map((id,index)=><i key={id} className={index===active?'is-active':''}/>)}</div>}
   </div>
   <div className="se-library-info"><h3>{story.title}</h3><div><span>{[story.aspect,story.duration_frames?formatStoryDuration(story.duration_frames,story.frame_rate??INITIAL_STORY_LIMITS.frameRate):undefined].filter(Boolean).join(' · ')}{visualStyle&&<>{(story.aspect||story.duration_frames)?' \u00b7 ':''}<strong><em>{visualStyle}</em></strong></>}{story.needs_attention?' · Needs attention':''}</span><span className="se-library-continue">{story.playable?'Watch':'Continue'} <ArrowRight size={13}/></span></div><time>{story.created_at?new Date(story.created_at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Saved story'}</time></div>
  </Link>
  </>}
  {!overview&&management}
  <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Delete this story?</DialogTitle><DialogDescription>Remove “{story.title}” from My Stories. Uploaded media is kept.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={deleting} onClick={()=>setConfirm(false)}>Keep story</Button><Button variant="destructive" disabled={deleting} onClick={()=>{setConfirm(false);onDelete();}}>Delete story</Button></DialogFooter></DialogContent></Dialog>
 </article>;
}
