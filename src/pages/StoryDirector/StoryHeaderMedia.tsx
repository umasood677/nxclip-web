import {useEffect,useRef,useState} from 'react';
import {ArtworkSequence} from './ProductionStyleArtwork';
import {STORY_ENGINE_ARTWORK} from './productionStyleArtworkRegistry';

/** Alternate the existing animation reel with the approved still-image showcase. */
export function StoryHeaderMedia({playing}:{playing:boolean}){
 const video=useRef<HTMLVideoElement>(null);
 const [images,setImages]=useState(false),[failed,setFailed]=useState(false),[pageVisible,setPageVisible]=useState(typeof document==='undefined'||!document.hidden),[loaded,setLoaded]=useState(false);
 const elapsed=useRef(0),active=playing&&pageVisible;
 useEffect(()=>{const update=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
 useEffect(()=>{if(active)setLoaded(true);},[active]);
 useEffect(()=>{const media=video.current;if(!media||!loaded)return;if(active&&!images&&!failed)void media.play().catch((error:unknown)=>{if(!(error instanceof DOMException&&error.name==='AbortError'))setImages(true);});else media.pause();return()=>media.pause();},[active,images,failed,loaded]);
 useEffect(()=>{if(!active||!images||failed)return;const timer=setInterval(()=>{elapsed.current++;if(elapsed.current>=STORY_ENGINE_ARTWORK.hero.length*7){elapsed.current=0;setImages(false);if(video.current)video.current.currentTime=0;}},1000);return()=>clearInterval(timer);},[active,images,failed,loaded]);
 return <div className="se-header-media" data-media={images?'images':'animation'}>
  <video ref={video} className="se-header-animation" src={loaded&&!failed?'/story-engine/cinematic-montage-v2.mp4?edit=editorial-3':undefined} poster={STORY_ENGINE_ARTWORK.hero[0].src} muted playsInline preload="none" onEnded={()=>{elapsed.current=0;setImages(true);}} onError={()=>{setFailed(true);setImages(true);}} aria-label="Original Story Engine cinematic animation"/>
  {images&&<div className="se-header-stills"><ArtworkSequence artworks={STORY_ENGINE_ARTWORK.hero} motion={active} interval={7000} label="Production style cinematic showcase"/></div>}
 </div>;
}
