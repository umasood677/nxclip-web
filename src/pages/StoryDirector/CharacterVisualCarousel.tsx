import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {ReferenceApprovalTag} from './ReferenceApprovalTag';
import {foundationReferenceApproved} from './foundationPortrait';
import type {CharacterVisualSlide} from './characterVisualSlides';

/** Display-only showcase: navigation never changes a saved identity or appearance. */
export function CharacterVisualCarousel({name,slides,enabled,renderImage,renderActions}:{name:string;slides:CharacterVisualSlide[];enabled:boolean;renderImage:(slide:CharacterVisualSlide)=>ReactNode;renderActions:(slide:CharacterVisualSlide)=>ReactNode}){
 const [selected,setSelected]=useState(''),[paused,setPaused]=useState(false),[interacting,setInteracting]=useState(false),[focused,setFocused]=useState(false),[visible,setVisible]=useState(true),[pageVisible,setPageVisible]=useState(true),[reduced,setReduced]=useState(false),[ratios,setRatios]=useState<Record<string,number>>({});
 const root=useRef<HTMLDivElement>(null),latestSlides=useRef(slides),keys=slides.map(slide=>slide.key).join('|'),count=slides.length;latestSlides.current=slides;
 const index=Math.max(0,slides.findIndex(slide=>slide.key===selected)),current=slides[index];
 useEffect(()=>{const preference=window.matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(preference.matches);update();preference.addEventListener('change',update);return()=>preference.removeEventListener('change',update);},[]);
 useEffect(()=>{const update=()=>setPageVisible(!document.hidden);update();document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
 useEffect(()=>{if(!root.current||typeof IntersectionObserver==='undefined')return;const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{threshold:.1});observer.observe(root.current);return()=>observer.disconnect();},[]);
 useEffect(()=>{
  if(!enabled||paused||interacting||focused||reduced||!visible||!pageVisible||count<2)return;
  const timer=setInterval(()=>setSelected(previous=>{const items=latestSlides.current,previousIndex=Math.max(0,items.findIndex(slide=>slide.key===previous));return items[(previousIndex+1)%items.length].key;}),6000);
  return()=>clearInterval(timer);
 },[enabled,paused,interacting,focused,reduced,visible,pageVisible,keys,count]);
 if(!current)return null;
 const navigate=(next:number)=>{setPaused(true);setSelected(slides[(next+slides.length)%slides.length].key);};
 return <section className="vf-character-carousel" ref={root} aria-label={name+' character visuals'} aria-roledescription="carousel" onPointerEnter={()=>setInteracting(true)} onPointerLeave={()=>setInteracting(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setFocused(false);}}>
  <div className="vf-reference-section-heading"><h5>{current.label}</h5><ReferenceApprovalTag approved={foundationReferenceApproved(current.candidate)}/></div>
  <div className="vf-carousel-stage" style={{paddingBottom:`${100/(ratios[current.key]??4/3)}%`}}>{slides.map((slide,slideIndex)=><div className="vf-carousel-slide" data-active={slideIndex===index} key={slide.key} onLoadCapture={event=>{const image=event.target;if(image instanceof HTMLImageElement&&image.naturalWidth>0&&image.naturalHeight>0){const ratio=image.naturalWidth/image.naturalHeight;setRatios(previous=>previous[slide.key]===ratio?previous:{...previous,[slide.key]:ratio});}}} role="group" aria-roledescription="slide" aria-label={slide.label+' · '+(slideIndex+1)+' of '+slides.length} aria-hidden={slideIndex!==index} inert={slideIndex!==index}>{renderImage(slide)}</div>)}</div>
  {slides.length>1&&<div className="vf-carousel-navigation">
   <button type="button" aria-label="Previous character visual" onClick={()=>navigate(index-1)}><ChevronLeft size={14}/></button>
   <div className="vf-carousel-dots">{slides.map((slide,slideIndex)=><button type="button" key={slide.key} className="vf-carousel-dot" aria-label={'Show '+slide.label} aria-current={slideIndex===index?'true':undefined} title={slide.label} onClick={()=>navigate(slideIndex)}/>)}</div>
   <small>{index+1} / {slides.length}</small>
   <button type="button" aria-label={paused?'Resume character rotation':'Pause character rotation'} title={reduced?'Automatic rotation disabled by reduced motion':paused?'Resume rotation':'Pause rotation'} disabled={!enabled||reduced} onClick={()=>{if(paused){setPaused(false);setFocused(false);setInteracting(false);}else setPaused(true);}}>{paused||!enabled||reduced?<Play size={12}/>:<Pause size={12}/>}</button>
   <button type="button" aria-label="Next character visual" onClick={()=>navigate(index+1)}><ChevronRight size={14}/></button>
  </div>}
  <div className="vf-carousel-actions">{renderActions(current)}</div>
 </section>;
}
