import {useEffect,useRef,useState} from 'react';
import type {ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
import {PRODUCTION_STYLE_ARTWORK,type ProductionStyleArtwork as Artwork} from './productionStyleArtworkRegistry';
import './productionStyleArtwork.css';
/** Shared lazy artwork player. Stills receive camera motion, never fabricated character animation. */
export function ArtworkSequence({artworks,motion=true,label='Showcase artwork',fit='cover',interval=4800}:{artworks:readonly Artwork[];motion?:boolean;label?:string;fit?:'contain'|'cover';interval?:number}){
 const root=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),[moving,setMoving]=useState(false),[frame,setFrame]=useState(0);
 const count=artworks.length,key=artworks.map(art=>art.src).join('|');
 useEffect(()=>{let inView=false;const preference=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setMoving(motion&&inView&&!preference.matches&&!document.hidden);const observer=new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting??false;if(inView)setVisible(true);update();},{threshold:.15});if(root.current)observer.observe(root.current);preference.addEventListener('change',update);document.addEventListener('visibilitychange',update);return()=>{observer.disconnect();preference.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};},[motion]);
 useEffect(()=>{setFrame(0);},[key]);
 useEffect(()=>{if(!moving||count<2)return;const timer=setInterval(()=>setFrame(value=>(value+1)%count),interval);return()=>clearInterval(timer);},[moving,count,key,interval]);
 const current=frame<count?frame:0,next=(current+1)%count,previous=(current-1+count)%count;
 return <div ref={root} className="sd-approved-artwork" data-moving={moving} data-frame={current} data-count={count} aria-label={label}>{artworks.map((art,index)=><div key={art.src} className={'sd-approved-artwork-frame'+(index===current?' is-active':'')} aria-hidden={index!==current}>{visible&&(index===current||moving&&(index===next||index===previous))&&<img src={art.src} alt="" loading="lazy" decoding="async" draggable={false} style={{objectFit:fit}} width={art.width} height={art.height}/>}</div>)}</div>;
}
export function ProductionStyleArtwork({id,motion=true,composition='default'}:{id:ProductionStyleId;motion?:boolean;composition?:'default'|'landscape'}){
 const all=PRODUCTION_STYLE_ARTWORK[id],landscape=all.filter(art=>art.width/art.height>=1.6);
 return <div className="sd-style-artwork-scope" data-style={id} data-composition={composition}><ArtworkSequence artworks={composition==='landscape'&&landscape.length?landscape:all} fit={composition==='landscape'?'contain':'cover'} motion={motion} label={id+' production style variations'}/></div>;
}
