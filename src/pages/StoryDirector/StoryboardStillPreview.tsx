import {useEffect,useLayoutEffect,useState} from 'react';
import type {TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import type {StoryVisualActivity} from './useStoryVisualActivity';
import {StoryboardArtwork} from './StoryboardArtwork';
import {StoryVisualTransition} from './StoryVisualTransition';

export interface StoryboardStill {id:string;key:string;title:string}
export interface StoryboardStillJoin {fromKey:string;toKey:string;type:string;progress:number;options:TransitionOptions;active:boolean}

/** Retain authenticated, revision-keyed stills between cuts and lend decoded images to the shared renderer. */
export function StoryboardStillPreview({stills,activeKey,join,aspect,playing,activity,onBufferingChange}:{stills:StoryboardStill[];activeKey:string;join?:StoryboardStillJoin;aspect:number;playing:boolean;activity?:StoryVisualActivity;onBufferingChange:(buffering:boolean)=>void}){
 const [images,setImages]=useState<Record<string,HTMLImageElement>>({}),[failed,setFailed]=useState<Record<string,boolean>>({}),[lastReady,setLastReady]=useState('');
 const keys=stills.map(s=>s.key).join('|'),ready=!!images[activeKey],waiting=playing&&(!ready&&!failed[activeKey]||!!join?.active&&[join.fromKey,join.toKey].some(key=>!images[key]&&!failed[key]));
 useLayoutEffect(()=>{if(ready)setLastReady(activeKey);},[activeKey,ready]);
 useEffect(()=>{onBufferingChange(waiting);},[waiting,onBufferingChange]);
 useEffect(()=>()=>onBufferingChange(false),[onBufferingChange]);
 useEffect(()=>{const valid=new Set(stills.map(s=>s.key));setImages(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>valid.has(key))));setFailed(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>valid.has(key))));},[keys]);
 const displayed=playing&&!ready&&!failed[activeKey]&&images[lastReady]?lastReady:activeKey;
 return <div className="sb-still-preview" data-buffering={waiting} style={{position:'absolute',inset:0}}>
  {stills.map(still=><div key={still.key} aria-hidden={still.key!==displayed} style={{position:'absolute',inset:0,visibility:still.key===displayed?'visible':'hidden'}}>
   <StoryboardArtwork id={still.id} assetKey={still.key} title={still.title} activity={activity} interactive={still.key===activeKey} onImageReady={image=>{setImages(previous=>previous[still.key]===image?previous:{...previous,[still.key]:image});setFailed(previous=>previous[still.key]?{...previous,[still.key]:false}:previous);}} onImageError={()=>{setImages(previous=>{const next={...previous};delete next[still.key];return next;});setFailed(previous=>previous[still.key]?previous:{...previous,[still.key]:true});}}/>
  </div>)}
  <StoryVisualTransition fromImage={join?images[join.fromKey]:undefined} toImage={join?images[join.toKey]:undefined} type={join?.type??'cut'} progress={join?.progress??0} options={join?.options} aspect={aspect} visible={join?.active??false}/>
  {waiting&&displayed!==activeKey&&<span className="sb-playback-buffering" role="status">Loading next preview</span>}
 </div>;
}
