import {useCallback,useEffect,useRef,useState} from 'react';
import {HEADER_ITEMS,shuffledHeaderPlaylist} from './storyHeaderPlaylist';

/** One lazy local-media player. Each visit interleaves every approved still and clip. */
export function StoryHeaderMedia({playing}:{playing:boolean}){
 const video=useRef<HTMLVideoElement>(null),elapsed=useRef(0),failed=useRef(new Set<string>()),advancing=useRef<string|undefined>(undefined);
 const [playlist,setPlaylist]=useState(()=>[...HEADER_ITEMS]),[index,setIndex]=useState(0),[pageVisible,setPageVisible]=useState(typeof document==='undefined'||!document.hidden),[loaded,setLoaded]=useState(false),[reduced,setReduced]=useState(false);
 const current=playlist[index],active=playing&&pageVisible&&!reduced;
 const advance=useCallback(()=>{if(advancing.current===current.id)return;advancing.current=current.id;elapsed.current=0;setIndex(value=>{for(let offset=1;offset<=playlist.length;offset++){const next=(value+offset)%playlist.length;if(!failed.current.has(playlist[next].id))return next;}return value;});},[playlist,current.id]);
 useEffect(()=>{let previous:string|undefined;try{previous=sessionStorage.getItem('nxclip.header-first.v1')??undefined;}catch{/* Storage is optional. */}const items=shuffledHeaderPlaylist(Math.random,previous);setPlaylist(items);try{sessionStorage.setItem('nxclip.header-first.v1',items[0].id);}catch{/* Private browsing remains usable. */}},[]);
 useEffect(()=>{const preference=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>{setPageVisible(!document.hidden);setReduced(preference.matches);};update();document.addEventListener('visibilitychange',update);preference.addEventListener('change',update);return()=>{document.removeEventListener('visibilitychange',update);preference.removeEventListener('change',update);};},[]);
 useEffect(()=>{if(active)setLoaded(true);},[active]);
 useEffect(()=>{const media=video.current;if(!media||!loaded||current.kind!=='video')return;if(active)void media.play().catch(()=>{/* Autoplay policy keeps the poster; the user can press Play. */});else media.pause();return()=>media.pause();},[active,current,loaded]);
 useEffect(()=>{if(!active||current.kind!=='image')return;let last=performance.now();const timer=setInterval(()=>{const now=performance.now();elapsed.current+=(now-last)/1000;last=now;if(elapsed.current>=current.duration)advance();},200);return()=>clearInterval(timer);},[active,current,advance]);
 return <div className="se-header-media" data-media={current.kind==='video'?'animation':'images'} data-item={current.id} data-playing={active}>
  {current.kind==='video'?<video key={current.id} ref={video} className="se-header-animation" src={loaded?current.src:undefined} poster={current.poster} muted playsInline preload="none" onLoadedMetadata={event=>{event.currentTarget.currentTime=current.start;if(active)void event.currentTarget.play().catch(()=>{});}} onTimeUpdate={event=>{if(event.currentTarget.currentTime>=current.end)advance();}} onEnded={advance} onError={()=>{failed.current.add(current.id);advance();}} aria-label={current.label}/>:<div className="se-header-stills"><img key={current.id} src={current.artwork.src} alt="" width={current.artwork.width} height={current.artwork.height} loading="lazy" decoding="async"/></div>}
 </div>;
}
