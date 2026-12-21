import {useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {toast} from 'sonner';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import type {ClipJoin} from '@/lib/storyCore/contracts/clip-transitions';
import {createSequencePreview,type PreviewSequenceSource} from './sequencePreview';
import {createTransitionCanvas} from './transitionCanvas';
import {transitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
export function useSequencePreview({enabled,projectId,sources,joins,speed,video,onClock,onPlaying,surfaceKey,pictureStyle,sourceUrlResolver,audioLevel,onBufferingChange}:{onBufferingChange?:(value:boolean)=>void;audioLevel?:()=>{volume:number;muted:boolean};pictureStyle?:{filter?:string;transform?:string;objectFit?:string;objectPosition?:string};sourceUrlResolver?:(contentId:string)=>string;surfaceKey?:string;enabled:boolean;projectId?:string;sources:PreviewSequenceSource[];joins:ClipJoin[];speed:number;video:RefObject<HTMLVideoElement|null>;onClock:(seconds:number)=>void;onPlaying:(playing:boolean)=>void}) {
  const [src,setSrc]=useState<string>();
  const requestedSeek=useRef<number|null>(null);
  const sourceUrl=useRef<string|undefined>(undefined);
  const pool=useRef<{primary:HTMLVideoElement;spare:HTMLVideoElement;outgoing:HTMLVideoElement|null;source:(id:string)=>HTMLVideoElement}|null>(null);
  const latest=useRef({video,onClock,onPlaying,pictureStyle,sourceUrlResolver,audioLevel,onBufferingChange});latest.current={video,onClock,onPlaying,pictureStyle,sourceUrlResolver,audioLevel,onBufferingChange};
  const urlFor=(contentId:string)=>latest.current.sourceUrlResolver?.(contentId)??buildGatewayProxyUrl(`/content/${projectId}/media?variant=source&source=${encodeURIComponent(contentId)}`);
  const control=useMemo(()=>createSequencePreview({switchEveryInstance:true,video:()=>latest.current.video.current,source:contentId=>{
    const url=urlFor(contentId);sourceUrl.current=url;
    if(pool.current)return pool.current.source(contentId);
    setSrc(url);
  },clock:ms=>latest.current.onClock(ms/1000),playing:value=>{if(!value)pool.current?.outgoing?.pause();latest.current.onPlaying(value)},buffering:value=>{if(value){pool.current?.outgoing?.pause();if(latest.current.onBufferingChange)latest.current.video.current?.pause();}latest.current.onBufferingChange?.(value);},error:message=>toast.error(message)}),[projectId]);
  const signature=JSON.stringify([sources,joins,speed]);
  useEffect(()=>{
    if(!enabled){control.pause();return;}
    const primary=video.current;if(!primary)return;
    const spare=document.createElement('video');
    spare.playsInline=true;spare.preload='auto';spare.setAttribute('aria-hidden','true');
    spare.className=primary.className;spare.style.cssText=primary.style.cssText;
    Object.assign(spare.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',opacity:'0'});
    primary.parentElement?.appendChild(spare);
    const slots=[primary,spare];let frame=0,lastDraw=-Infinity,lastPicture='';
    const blend=document.createElement('canvas');blend.width=640;blend.height=Math.round(640/(primary.parentElement!.clientWidth/Math.max(1,primary.parentElement!.clientHeight)));Object.assign(blend.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'2',display:'none'});primary.parentElement?.appendChild(blend);let renderer:ReturnType<typeof createTransitionCanvas>|null=null;let previewError=false;
    const prepare=(target:HTMLVideoElement,index:number)=>{
      const source=sources.slice().sort((a,b)=>a.order-b.order)[index];if(!source)return;
      const url=urlFor(source.contentId);
      target.dataset.sequenceSource=source.contentId;
      if(target.getAttribute('src')!==url){target.src=url;target.load();}
      if(target.readyState>=1&&Math.abs(target.currentTime-source.inMs/1000)>.001)target.currentTime=source.inMs/1000;
    };
    pool.current={primary,spare,outgoing:null,source:contentId=>{
      const active=video.current??primary;
      const targetCandidate=slots.find(slot=>slot!==active)!;
      const target=!active.dataset.sequenceSource?primary:targetCandidate;
      if(target!==active){
        target.volume=active.volume;target.muted=active.muted;
        pool.current!.outgoing=active;active.style.opacity='1';active.style.zIndex='0';
      }
      target.dataset.sequenceSource=contentId;
      const url=urlFor(contentId);if(target.getAttribute('src')!==url){target.style.opacity='0';target.src=url;target.load();}
      target.style.zIndex='1';video.current=target;
      return target;
    }};
    const detach=slots.flatMap(slot=>{
      const ready=()=>{if(video.current===slot&&control.loading())control.metadata(slot);};
      const ended=()=>{if(video.current===slot)control.ended();};
      const failed=()=>{if(video.current===slot)control.fail();};
      // Both decoders alternate as the visible player. Metadata-only readiness is
      // insufficient after preloading or a seek; observe actual frame readiness.
      const bindings:Array<[string,()=>void]>=[['loadedmetadata',ready],['loadeddata',ready],['canplay',ready],['seeked',ready],['ended',ended],['error',failed]];
      bindings.forEach(([event,handler])=>slot.addEventListener(event,handler));
      return bindings.map(([event,handler])=>()=>slot.removeEventListener(event,handler));
    });
    control.configure(sources,joins,speed);
    if(video.current&&video.current.readyState>=2)control.metadata(video.current);
    if(requestedSeek.current!==null){control.seek(requestedSeek.current);requestedSeek.current=null;}
    const draw=(timestamp=0)=>{
      frame=requestAnimationFrame(draw);
      // Suspended/paused pages must not continuously upload video textures.
      if(document.hidden||timestamp-lastDraw<1000/30)return;
      lastDraw=timestamp;
      if(video.current&&(control.playing()||control.loading()))control.tick(video.current);
      const active=video.current,entry=pool.current;
      if(active&&entry){
        const visual=latest.current.pictureStyle??{};const baseFilter=visual.filter??'',baseTransform=visual.transform??'';
        spare.style.objectFit=visual.objectFit??'cover';spare.style.objectPosition=visual.objectPosition??'center';
        if(active.readyState>=2&&!active.seeking&&!control.loading()){
          const transition=control.transition();
          const progress=transition?.progress??1;
          // Scrubbing back may revisit a decoder already reused for the next clip.
          // Restore the actual outgoing source before evaluating the effect.
          if(transition&&progress<1&&control.activeIndex()>0){const previousIndex=control.activeIndex()-1,previous=[...sources].sort((a,b)=>a.order-b.order)[previousIndex],other=slots.find(slot=>slot!==active)!;if(other.dataset.sequenceSource!==previous.contentId)prepare(other,previousIndex);entry.outgoing=other;const target=Math.max(previous.inMs/1000,Math.min(previous.outMs/1000-.001,(previous.outMs+Math.min(0,control.position()-transition.boundaryMs))/1000));if(other.readyState>=1&&!other.seeking&&Math.abs(other.currentTime-target)>(control.playing()?0.12:0.015))other.currentTime=target;}
          const outgoing=entry.outgoing;
          const level=latest.current.audioLevel?.();if(level){active.muted=level.muted;active.volume=Math.min(1,Math.max(0,level.volume*(outgoing&&progress<1?progress:1)));if(outgoing){outgoing.muted=level.muted;outgoing.volume=Math.min(1,Math.max(0,level.volume*(progress<1?1-progress:0)));}}
          if(outgoing){
            if(transition?.preserveDuration&&control.position()<transition.boundaryMs&&control.playing()){if(outgoing.paused)void outgoing.play().catch(()=>{});}
            else outgoing.pause();
          }
          if(outgoing&&progress<1&&!previewError){
            try{
              const picture=JSON.stringify([outgoing.currentTime,active.currentTime,progress,transition!.type,transitionOptions(transition)]);
              if(picture!==lastPicture){renderer??=createTransitionCanvas(blend);renderer.draw(outgoing,active,progress,transition!.type,transitionOptions(transition));lastPicture=picture;}
              blend.style.filter=baseFilter;blend.style.transform=baseTransform;blend.style.display='block';active.style.opacity='0';
            }
            catch(error){blend.style.display='none';active.style.opacity='1';previewError=true;renderer?.dispose();renderer=null;toast.error(error instanceof Error?error.message:'Transition preview unavailable. Render to review the effect.');}
          }
          else {
            blend.style.display='none';
            lastPicture='';
            Object.assign(active.style,{opacity:'1',clipPath:'none',transform:baseTransform,filter:baseFilter});
            if(outgoing){outgoing.style.opacity='0';entry.outgoing=null;}
            const other=slots.find(slot=>slot!==active)!;
            other.style.opacity='0';
            const next=(control.activeIndex()+1)%sources.length;
            // Reuse the hidden decoder only after the outgoing transition finishes.
            const ordered=sources.slice().sort((a,b)=>a.order-b.order);
            if(ordered[next]&&other.dataset.sequenceSource!==ordered[next].contentId)prepare(other,next);
          }
        }
      }
    };
    frame=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(frame);control.pause();spare.pause();renderer?.dispose();blend.remove();
      detach.forEach(remove=>remove());
      spare.removeAttribute('src');spare.load();spare.remove();delete primary.dataset.sequenceSource;
      Object.assign(primary.style,{opacity:'',zIndex:'',clipPath:'',transform:latest.current.pictureStyle?.transform??'',filter:latest.current.pictureStyle?.filter??''});
      if(video.current===spare)video.current=primary;pool.current=null;
    };
    // Stable serialized contract prevents clock updates from restarting playback.
  },[control,enabled,signature,surfaceKey]);
  return {active:enabled,src,control,seek:(ms:number)=>{if(enabled)control.seek(ms);else requestedSeek.current=ms;}};
}
