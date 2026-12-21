import {useEffect,useRef,useState} from 'react';
import {Pause,Play,Volume2,VolumeX} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import type {ClipJoin} from '@/lib/storyCore/contracts/clip-transitions';
import type {PreviewSequenceSource} from '../ClipEditor/sequencePreview';
import {useSequencePreview} from '../ClipEditor/useSequencePreview';

/** Full-story viewer: its playlist never comes from generation/approval selection. */
export function ProductionSequencePreview({sources,joins,projectId,muted,volume,onMutedChange,onBufferingChange,onClock,onPlaying}:{sources:PreviewSequenceSource[];joins:ClipJoin[];projectId:string;muted:boolean;volume:number;onBufferingChange:(value:boolean)=>void;onMutedChange:(muted:boolean)=>void;onClock:(seconds:number)=>void;onPlaying:(value:boolean)=>void}){
 const video=useRef<HTMLVideoElement>(null),[playing,setPlaying]=useState(false),[seconds,setSeconds]=useState(0),[buffering,setBuffering]=useState(false);
 const total=sources.reduce((sum,item)=>sum+Math.max(0,item.outMs-item.inMs),0)/1000;
 const latest=useRef({onClock,onPlaying,onBufferingChange});latest.current={onClock,onPlaying,onBufferingChange};
 const lastClock=useRef(-Infinity);
 const sequence=useSequencePreview({enabled:sources.length>0,onBufferingChange:value=>{setBuffering(value);latest.current.onBufferingChange(value);},projectId,video,sources,joins,speed:1,pictureStyle:{objectFit:'contain'},sourceUrlResolver:id=>buildGatewayProxyUrl(`/content/${id}/media?variant=render`),audioLevel:()=>({volume,muted}),onClock:value=>{if(value<lastClock.current||value-lastClock.current>=.066){lastClock.current=value;setSeconds(value);latest.current.onClock(value);}},onPlaying:value=>{setPlaying(value);latest.current.onPlaying(value);}});
 useEffect(()=>{sequence.seek(0);sequence.control.toggle();return()=>{sequence.control.pause();};},[sequence.control]);
 return <div className="pw-sequence-preview">
  <video ref={video} playsInline preload="auto" muted={muted} aria-label="All ready story animations" onLoadedMetadata={event=>sequence.control.metadata(event.currentTarget)} onEnded={()=>sequence.control.ended()} onError={()=>sequence.control.fail()}/>
  {buffering&&<span className="pw-preview-buffering" role="status">Buffering next shot…</span>}
  <div className="pw-sequence-controls"><Button size="icon" variant="ghost" aria-label={playing?'Pause all ready animations':'Play all ready animations'} onClick={()=>sequence.control.toggle()}>{playing?<Pause size={16}/>:<Play size={16}/>}</Button><Button size="icon" variant="ghost" aria-label={muted?'Unmute animation preview':'Mute animation preview'} onClick={()=>onMutedChange(!muted)}>{muted?<VolumeX size={15}/>:<Volume2 size={15}/>}</Button><input aria-label="Full story animation playhead" type="range" min={0} max={total} step={.01} value={Math.min(total,seconds)} onChange={event=>{const value=Number(event.target.value);lastClock.current=value;setSeconds(value);sequence.seek(value*1000);}}/><span>{seconds.toFixed(1)} / {total.toFixed(1)}s · {sources.length} ready shots</span></div>
 </div>;
}
