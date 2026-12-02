import {useEffect,useRef,useState,useId} from 'react';
import type {ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
import {PRODUCTION_STYLE_ARTWORK} from './productionStyleArtworkRegistry';
import './productionStyleArtwork.css';
/** Displays approved photographic/illustrated raster artwork, without changing selection or issuing requests. */
export function ProductionStyleArtwork({id,motion=false}:{id:ProductionStyleId;motion?:boolean}){
 const maskId=useId().replace(/:/g,'');
 const root=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),[moving,setMoving]=useState(false),[frame,setFrame]=useState(0);
 useEffect(()=>{let inView=false;const preference=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>{setMoving(motion&&inView&&!preference.matches&&!document.hidden);};const observer=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??false;if(inView)setVisible(true);update();},{threshold:.2});if(root.current)observer.observe(root.current);preference.addEventListener('change',update);document.addEventListener('visibilitychange',update);return()=>{observer.disconnect();preference.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};},[motion]);
 useEffect(()=>{if(id!=='auto'||!moving)return;const timer=setInterval(()=>setFrame(value=>(value+1)%4),3500);return()=>clearInterval(timer);},[id,moving]);
 const ids:ProductionStyleId[]=id==='auto'?['auto','live-action','animation-3d','illustration']:[id];
 return <div ref={root} className="sd-approved-artwork" data-style={id} data-moving={moving} aria-hidden="true">{ids.map((style,index)=>{const art=PRODUCTION_STYLE_ARTWORK[style];return <svg key={style} className={'sd-approved-artwork-frame'+(index===(id==='auto'?frame:0)?' is-active':'')} viewBox={`${art.x} ${art.y} ${art.width} ${art.height}`} preserveAspectRatio="xMidYMid meet" focusable="false"><defs><clipPath id={maskId+'-'+index}><rect x={art.x} y={art.y} width={art.width} height={art.height} rx={16}/></clipPath></defs>{visible&&<image clipPath={`url(#${maskId}-${index})`} href={`/story-engine/production-styles/approved/reference-${art.sheet}.png`} width={art.sourceWidth} height={art.sourceHeight}/>}</svg>;})}</div>;
}
