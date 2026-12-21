import {StoryEngineNotice} from './StoryEngineNotice';
import {initialRecentStrip,rememberRecentStart,recentStripAt,RECENT_LAYOUT_GROUP} from './recentStoryLayouts';
import {StoryHeaderMedia} from './StoryHeaderMedia';
import {STORY_ENGINE_ARTWORK} from './productionStyleArtworkRegistry';
import {PRODUCTION_STYLES,type ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
import {ArtworkSequence,ProductionStyleArtwork} from './ProductionStyleArtwork';
import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowLeft,ArrowRight,Clapperboard,Image,Layers,Pause,PencilLine,Play,ShoppingBag,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {EmptyState} from '@/components/common/EmptyState';
import {StoryLibraryCard} from './StoryLibraryCard';
import {contentApi} from '@/services/apiClient';
import './storyEngine.home.css';
import './recentStoryOverview.css';
type Story=Awaited<ReturnType<typeof contentApi.storyDirector.list>>[number];
const modes=[{id:'original',title:'Original Story',description:'Turn your imagination into a scene-by-scene story.',artworks:STORY_ENGINE_ARTWORK.original,framing:'scene',icon:Clapperboard},{id:'product',title:'Product Story',description:'Build a visual story around your product and identity.',artworks:STORY_ENGINE_ARTWORK.product,framing:'product-object',icon:ShoppingBag},{id:'image',title:'Image to Story',description:'Start with your image. Let the Director discover its story.',artworks:STORY_ENGINE_ARTWORK.image,framing:'scene',icon:Image}] as const;
const inspirations=[{title:'A signature moment',artworks:STORY_ENGINE_ARTWORK.fashion,framing:'scene',idea:'An editorial beauty story revealing a signature lipstick through confident character moments, precise makeup detail and controlled cinematic lighting.',productionStyle:'live-action' as const},{title:'Beyond the familiar',framing:'scene',artworks:STORY_ENGINE_ARTWORK.discovery,idea:'An adventurous explorer discovers a floating world where painterly skies, impossible architecture and vivid colors reveal a new way of seeing.',productionStyle:'custom' as const},{title:'Into the open',framing:'scene',artworks:STORY_ENGINE_ARTWORK.documentary,idea:'A cinematic journey from a small personal moment to a wide landscape, expressing curiosity and a new beginning.',productionStyle:'documentary' as const}];

const styles=PRODUCTION_STYLES;
export default function StoryEngineHome(){
 const navigate=useNavigate();
 const [stories,setStories]=useState<Story[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[idea,setIdea]=useState('');
 const [recentPaused,setRecentPaused]=useState(false);
 const [recentStart]=useState(()=>{try{return initialRecentStrip(RECENT_LAYOUT_GROUP,sessionStorage);}catch{return initialRecentStrip(RECENT_LAYOUT_GROUP);}});
 useEffect(()=>{try{rememberRecentStart(RECENT_LAYOUT_GROUP,recentStart,sessionStorage);}catch{/* Visit presentation works without storage. */}},[recentStart]);
 const [deleting,setDeleting]=useState<string>(),[storyNotice,setStoryNotice]=useState('');
 const deleteStory=async(story:Story)=>{if(deleting)return;setDeleting(story.id);setStoryNotice('');try{await contentApi.storyDirector.delete(story.id,story.version);setStories(items=>items.filter(item=>item.id!==story.id));setStoryNotice('Story deleted. Uploaded media is kept.');}catch{setStoryNotice('The story could not be deleted. Refresh the list and try again.');}finally{setDeleting(undefined);}};
 const styleRail=useRef<HTMLDivElement>(null),styleDrag=useRef<{x:number;scroll:number;moved:boolean}|null>(null);
 const stylePauseUntil=useRef(0);
 const pauseStyleDrift=()=>{stylePauseUntil.current=Date.now()+8000;};
 const [styleEdges,setStyleEdges]=useState({left:false,right:true});
 const updateStyleEdges=()=>{const rail=styleRail.current;if(rail)setStyleEdges(previous=>{const next={left:rail.scrollLeft>3,right:rail.scrollLeft+rail.clientWidth<rail.scrollWidth-3};return previous.left===next.left&&previous.right===next.right?previous:next;});};
 useEffect(()=>{const rail=styleRail.current;if(!rail)return;const observer=new ResizeObserver(updateStyleEdges);observer.observe(rail);updateStyleEdges();return()=>observer.disconnect();},[]);
 const hero=useRef<HTMLElement>(null);
 const [paused,setPaused]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(true),[reelPhase,setReelPhase]=useState(0);
 const load=async()=>{setLoading(true);setError(false);try{setStories(await contentApi.storyDirector.list(3));}catch{setError(true);}finally{setLoading(false);}};
 useEffect(()=>{void load();},[]);
 useEffect(()=>{const preference=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(preference.matches);update();preference.addEventListener('change',update);const observer=new IntersectionObserver(entries=>setVisible(entries[0]?.isIntersecting??false),{threshold:.15});if(hero.current)observer.observe(hero.current);return()=>{observer.disconnect();preference.removeEventListener('change',update);};},[]);
 const playing=!paused&&!reduced&&visible;
 useEffect(()=>{if(!playing)return;const timer=setInterval(()=>{if(!document.hidden)setReelPhase(value=>(value+1)%4);},7000);return()=>clearInterval(timer);},[playing]);
 useEffect(()=>{
  const rail=styleRail.current;if(!rail||reduced)return;
  let inView=false,hovered=false,focused=false,previous=0,position=rail.scrollLeft,direction=1,frame=0;
  const observer=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??false;},{threshold:.2});observer.observe(rail);
  const enter=(event:PointerEvent)=>{if(event.pointerType==='mouse')hovered=true;};
  const leave=()=>{hovered=false;stylePauseUntil.current=0;};
  const focus=(event:FocusEvent)=>{focused=event.target instanceof HTMLElement&&event.target.matches(':focus-visible');};const blur=(event:FocusEvent)=>{focused=event.relatedTarget instanceof Node&&rail.contains(event.relatedTarget);if(!focused)stylePauseUntil.current=0;};
  const pause=()=>pauseStyleDrift();
  rail.addEventListener('pointerenter',enter);rail.addEventListener('pointerleave',leave);rail.addEventListener('focusin',focus);rail.addEventListener('focusout',blur);
  for(const event of ['pointerdown','wheel','keydown','touchstart'])rail.addEventListener(event,pause,{passive:true});
  const tick=(now:number)=>{
   const elapsed=previous?Math.min(now-previous,80):0;previous=now;
   const running=inView&&!document.hidden&&!hovered&&!focused&&Date.now()>stylePauseUntil.current;
   rail.dataset.autoscroll=running?'running':'paused';
   if(running){const end=rail.scrollWidth-rail.clientWidth;if(end>0){position=Math.max(0,Math.min(end,position+direction*elapsed*.006));rail.scrollLeft=position;if(position>=end)direction=-1;else if(position<=0)direction=1;}}
   else position=rail.scrollLeft;
   frame=requestAnimationFrame(tick);
  };frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();delete rail.dataset.autoscroll;rail.removeEventListener('pointerenter',enter);rail.removeEventListener('pointerleave',leave);rail.removeEventListener('focusin',focus);rail.removeEventListener('focusout',blur);for(const event of ['pointerdown','wheel','keydown','touchstart'])rail.removeEventListener(event,pause);};
 },[reduced]);
 const start=(mode='original',seed?:string,style?:string,productionStyle?:ProductionStyleId)=>'/create/story-engine?'+new URLSearchParams({mode,...(seed?{idea:seed}:{}),...(style?{style}: {}),...(productionStyle?{productionStyle}:{})});
 return <div className="se-home">
  <section ref={hero} className="se-hero" aria-label="AI Story Engine cinematic introduction">
   <div className="se-hero-visual"><StoryHeaderMedia playing={playing}/></div>
   <div className="se-hero-shade"/><div className="se-hero-content"><span className="se-eyebrow"><Sparkles size={13}/>AI Story Engine</span><h1>Every great story<br/>begins with an <em>idea.</em></h1><p>Imagine it. Direct it. Bring it to life.</p><div className="se-hero-actions"><Link className="se-primary" to={start()}><Sparkles size={15}/>Create Story<ArrowRight size={15}/></Link><a href="/create/story-engine/stories" className="se-secondary"><Layers size={14}/>My Stories</a></div></div>
   <div className="se-workflow-demo" aria-label="Illustrative workflow: shots, scenes, story and final animation"><span>FROM FIRST FRAME TO FINAL STORY</span><div>{[{title:'Shots',detail:'Frame the moment',icon:Clapperboard},{title:'Scenes',detail:'Connect the moments',icon:Layers},{title:'Story',detail:'Shape the journey',icon:Sparkles},{title:'Animation',detail:'Bring it all together',icon:Play}].map((step,i)=><div key={step.title} className={i===reelPhase?'is-active':i<reelPhase?'is-complete':''}><step.icon size={15}/><strong>{step.title}</strong><small>{step.detail}</small></div>)}</div><small>Owner-approved visual production showcase</small></div>
   <div className="se-hero-footer"><span>YOUR IMAGINATION. IN MOTION.</span><div className="se-hero-footer-controls"><a className="se-film-credits" href="/story-engine/open-films/credits.html" target="_blank" rel="noreferrer">Film credits</a><button aria-label={playing?'Pause cinematic banner':'Play cinematic banner'} disabled={reduced} onClick={()=>setPaused(value=>!value)}>{playing?<Pause size={13}/>:<Play size={13}/>}<span>{playing?'Pause':'Play'}</span></button></div></div>
  </section>
  <section className="se-section"><header><div><span className="se-kicker">CREATE WITH INTENTION</span><h2>Start Your Next Story</h2></div></header><form className="se-quick-idea" aria-label="Start a story with AI assistance" onSubmit={e=>{e.preventDefault();if(idea.trim())navigate('/create/story-engine?'+new URLSearchParams({mode:'original',idea:idea.trim(),assisted:'1',review:'1'}));}}><PencilLine size={19}/><label className="se-quick-field" htmlFor="story-start-idea"><span>Your story idea</span><input id="story-start-idea" value={idea} maxLength={12000} onChange={e=>setIdea(e.target.value)} placeholder="Share a simple idea… AI will shape the story."/></label><button type="submit" disabled={!idea.trim()}>Create Story<ArrowRight size={15}/></button></form><div className="se-mode-grid">{modes.map(mode=><Link to={start(mode.id)} key={mode.id} className="se-mode-card" data-framing={mode.framing}><div className="se-mode-art"><ArtworkSequence artworks={mode.artworks} fit="cover" label={mode.title+' showcase'}/></div><div className="se-card-shade"/><span className="se-mode-icon"><mode.icon size={18}/></span><div><h3>{mode.title}</h3><p>{mode.description}</p><span>Start creating<ArrowRight size={14}/></span></div></Link>)}</div></section>
  <section className="se-section" id="recent-stories"><header><div><span className="se-kicker">PICK UP YOUR THREAD</span><h2>Recent Stories</h2></div><div className="se-recent-navigation"><Button variant="ghost" size="sm" aria-pressed={recentPaused} onClick={()=>setRecentPaused(value=>!value)}>{recentPaused?<Play size={13}/>:<Pause size={13}/>} {recentPaused?'Resume motion':'Pause motion'}</Button><Link to="/create/story-engine/stories">View All Stories<ArrowRight size={13}/></Link></div></header>
   {loading?<div className="se-recent-overviews" aria-label="Loading recent stories">{Array.from({length:3},(_,i)=><Skeleton key={i} className="se-overview-skeleton w-full rounded-xl"/>)}</div>:error?<div className="se-load-error"><span>Your stories couldn’t load.</span><Button variant="ghost" onClick={()=>void load()}>Try again</Button></div>:!stories.length?<EmptyState compact icon={Clapperboard} title="Your first story starts here" description="Create a story above. Your saved story and production progress will appear here."/>:<div className="se-recent-overviews" id="all-stories">{stories.map((story,index)=><StoryLibraryCard key={story.id} initialStrip={recentStripAt(index,recentStart)} layoutDelayMs={index*180} variant="overview" motion={!recentPaused} story={story} deleting={!!deleting} onDelete={()=>void deleteStory(story)}/>)}</div>}{storyNotice&&<StoryEngineNotice>{storyNotice}</StoryEngineNotice>}
  </section>
  <section className="se-section"><header><div><span className="se-kicker">A SPARK TO START WITH</span><h2>Story Inspirations</h2></div><span className="se-curated-label">Creative prompts · showcase previews</span></header><div className="se-inspiration-grid">{inspirations.map(item=><Link key={item.title} to={start('original',item.idea,undefined,item.productionStyle)} data-framing={item.framing}><div className="se-inspiration-art"><ArtworkSequence artworks={item.artworks} fit="cover" label={item.title+' showcase'}/></div><div className="se-inspiration-copy"><span>Use as a starting idea</span><h3>{item.title}</h3><ArrowRight size={17}/></div></Link>)}</div></section>
  <section className="se-section se-style-section"><header><div><span className="se-kicker">FIND YOUR VISUAL LANGUAGE</span><h2>Visual Production Styles</h2></div><div className="se-style-navigation"><span>10 styles · drag to explore</span><button type="button" aria-label="Scroll styles left" disabled={!styleEdges.left} onClick={()=>{pauseStyleDrift();styleRail.current?.scrollBy({left:-Math.max(260,styleRail.current.clientWidth*.75),behavior:reduced?'instant':'smooth'});}}><ArrowLeft size={16}/></button><button type="button" aria-label="Scroll styles right" disabled={!styleEdges.right} onClick={()=>{pauseStyleDrift();styleRail.current?.scrollBy({left:Math.max(260,styleRail.current.clientWidth*.75),behavior:reduced?'instant':'smooth'});}}><ArrowRight size={16}/></button></div></header><div ref={styleRail} className="se-style-grid se-style-rail" aria-label="Visual production styles" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();event.currentTarget.scrollBy({left:event.key==='ArrowLeft'?-460:460,behavior:reduced?'instant':'smooth'});}}} onScroll={updateStyleEdges} onPointerDown={event=>{if(event.pointerType==='mouse'&&event.button===0)styleDrag.current={x:event.clientX,scroll:event.currentTarget.scrollLeft,moved:false};}} onPointerMove={event=>{const drag=styleDrag.current;if(!drag||!event.buttons)return;const delta=event.clientX-drag.x;if(Math.abs(delta)>6){drag.moved=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.scrollLeft=drag.scroll-delta;event.preventDefault();}}} onPointerUp={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);if(!styleDrag.current?.moved)styleDrag.current=null;}} onPointerCancel={()=>{styleDrag.current=null;}} onClickCapture={event=>{if(styleDrag.current?.moved){event.preventDefault();event.stopPropagation();styleDrag.current=null;}}} onDragStart={event=>event.preventDefault()}>{styles.map(style=><Link key={style.id} to={start('original',undefined,undefined,style.id)} data-production-style={style.id}><div className="se-style-artwork"><ProductionStyleArtwork id={style.id} motion/></div><span>{style.label}<ArrowRight size={12}/></span><small>{style.description}</small></Link>)}</div></section>
 </div>;
}
