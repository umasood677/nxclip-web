import {useEffect,useRef,type RefObject} from 'react';
import type {TimelineEdlItem} from './AudioTimelineEditor';
import {applyLibraryMusicFrame} from './libraryMusicTimeline';
export function useLibraryMusicPreview(options:{audio:RefObject<HTMLAudioElement|null>;music:TimelineEdlItem|null;readOnly:boolean;playing:()=>boolean;positionMs:()=>number;muted:boolean;master:number}){
 const current=useRef(options);current.current=options;
 useEffect(()=>{
  let frame=0,playingPromise=false,nextAttempt=0,disposed=false;
  const tick=()=>{
   if(disposed)return;
   const state=current.current,audio=state.audio.current;
   if(audio&&state.music){
    const active=applyLibraryMusicFrame(audio,state.music,state.positionMs(),{playing:!state.readOnly&&state.playing(),muted:state.muted,master:state.master});
    if(active&&audio.paused&&!playingPromise&&Date.now()>=nextAttempt){
     playingPromise=true;void audio.play().catch(()=>{nextAttempt=Date.now()+1000;}).finally(()=>{playingPromise=false;});
    }
   }
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);return()=>{disposed=true;cancelAnimationFrame(frame);};
 },[]);
}
