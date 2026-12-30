import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,GripVertical,RotateCcw,Volume2,VolumeX} from 'lucide-react';
import type {StoryAudioAssetTrack} from '@/lib/storyCore/contracts/audio-hierarchy';
import {audioScopeRange} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {loadSavedSpeechWaveform} from './speechWaveform';
import {SavedVoiceAudio} from './SavedVoiceAudio';
import {StoryAudioSlider} from './StoryAudioSlider';
import type {AudioCommand} from './AudioHierarchyControls';
import './trackSourceEditor.css';

export function sourceFrameAt(x:number,grab:number,total:number,length:number){
 return Math.max(0,Math.min(total-length,Math.round(x*total-grab)));
}

export function Seconds({label,frames,max,fps,disabled,onChange}:{label:string;frames:number;max:number;fps:number;disabled:boolean;onChange:(value:number)=>void}){
 const [text,setText]=useState<string>();
 return <label><span>{label}</span><span className="at-number">
  <input type="number" aria-label={label+' in seconds'} min={0} max={Math.ceil(max/fps*1000)/1000} step="any"
   value={text??Number((frames/fps).toFixed(3))} disabled={disabled||!max}
   onChange={event=>setText(event.currentTarget.value)}
   onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();if(event.key==='Escape')setText(undefined);}}
   onBlur={()=>{
    setText(undefined);
    if(!text||!Number.isFinite(Number(text)))return;
    const next=Math.max(0,Math.min(max,Math.round(Number(text)*fps)));
    if(next!==frames)onChange(next);
   }}/>
  <span aria-hidden="true">s</span></span></label>;
}

export function SourceWave({id,total,length,offset,disabled,move,fps,fades}:{fades?:[number,number];id:string;total:number;length:number;offset:number;disabled:boolean;move:(value:number)=>void;fps:number}){
 const [peaks,setPeaks]=useState<number[]>();
 const drag=useRef<{id:number;grab:number;origin:number}|null>(null);
 useEffect(()=>{let active=true;void loadSavedSpeechWaveform(id).then(data=>{if(active)setPeaks(data.peaks);}).catch(()=>{if(active)setPeaks([]);});return()=>{active=false;};},[id]);
 const host=useRef<HTMLDivElement>(null);
 const [bins,setBins]=useState(256);
 useEffect(()=>{
  if(!host.current||!fades||typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(([entry])=>setBins(Math.max(1,Math.floor(entry.contentRect.width/1.5))));
  observer.observe(host.current);
  return ()=>observer.disconnect();
 },[!!fades]);
 const count=Math.min(peaks?.length??0,bins);
 const path=useMemo(()=>{
  if(!peaks?.length)return '';
  const max=Math.max(.00001,...peaks);
  return Array.from({length:count},(_,i)=>{const value=Math.max(...peaks.slice(Math.floor(i*peaks.length/count),Math.floor((i+1)*peaks.length/count)));const height=value/max*19;return 'M'+(i+.5)+' '+(20-height)+'v'+(2*height);}).join(' ');
 },[peaks,count]);
 const left=offset/total*100,width=length/total*100,locked=disabled||total<=length;
 const relative=(element:HTMLElement,x:number)=>{const rect=element.getBoundingClientRect();return (x-rect.left)/rect.width;};
 return <div ref={host} className="at-wave" data-locked={locked}>
  {path?<svg aria-hidden="true" viewBox={'0 0 '+count+' 40'} preserveAspectRatio="none">
   <path d={path} stroke="#64677d"/><path d={path} stroke={fades?"var(--role)":"#8cdfcf"} style={{clipPath:'inset(0 '+Math.max(0,100-left-width)+'% 0 '+left+'%)'}}/>
  </svg>:<span className="at-loading">{peaks?'Waveform unavailable':'Loading waveform…'}</span>}
  {fades&&<svg aria-hidden="true" viewBox={'0 0 '+total+' 40'} preserveAspectRatio="none"><polyline vectorEffect="non-scaling-stroke" points={[offset,39,offset+fades[0],1,offset+length-fades[1],1,offset+length,39].join(' ')} fill="none" stroke="#ffdb90" strokeWidth="1.5"/></svg>}
  <span className="at-window" style={{left:left+'%',width:width+'%'}}>{width>6&&!locked&&<GripVertical size={13}/>}</span>
  <input type="range" min={0} max={Math.max(0,total-length)} step={1} value={offset} disabled={locked}
   aria-label="Move source selection" aria-valuetext={(offset/fps).toFixed(2)+' to '+((offset+length)/fps).toFixed(2)+' seconds'}
   onChange={event=>move(event.currentTarget.valueAsNumber)}
   onPointerDown={event=>{
    if(locked||event.button!==0||!event.isPrimary)return;
    event.preventDefault();
    const el=event.currentTarget,x=relative(el,event.clientX),at=x*total;
    el.focus({preventScroll:true});el.setPointerCapture(event.pointerId);
    const grab=at>=offset&&at<=offset+length?at-offset:length/2;
    drag.current={id:event.pointerId,grab,origin:offset};
    move(sourceFrameAt(x,grab,total,length));
   }}
   onPointerMove={event=>{const d=drag.current;if(d?.id===event.pointerId)move(sourceFrameAt(relative(event.currentTarget,event.clientX),d.grab,total,length));}}
   onPointerCancel={()=>{if(drag.current)move(drag.current.origin);drag.current=null;}}
   onLostPointerCapture={()=>{drag.current=null;}}/>
 </div>;
}

export function TrackSourceEditor({track,direction,onCommand,disabled=false,remove}:{track:StoryAudioAssetTrack;direction:MasterStoryDraft;onCommand?:AudioCommand;disabled?:boolean;remove:()=>void}){
 const rate=direction.timeline.output.frameRate,fps=rate.numerator/rate.denominator;
 const length=track.endFrame-track.startFrame,total=Math.max(length,track.sourceDurationFrames);
 const [offset,move]=useState(track.sourceInFrame);
 const changed=offset!==track.sourceInFrame,locked=disabled||!onCommand;
 const edit=(patch:Record<string,unknown>)=>onCommand?.({operation:'track',trackId:track.id,...patch});
 const role=track.role==='effects'?'Effects & Foley':track.role==='music'?'Music':'Ambience';
 const range=formatStoryRange(offset,length,rate);
 const scopeEnd=track.scope.kind==='story'?0:audioScopeRange(direction,track.scope).endFrame;
 return <article className="ah-asset at-editor" data-audio-track={track.id} tabIndex={-1}>
  <div><strong>{role}</strong><time title="Placement in story">{formatStoryRange(track.startFrame,length,rate)}</time></div>
  <div className="at-caption"><strong>Preview {track.role}</strong><span>Source {range}</span></div>
  <SourceWave id={track.audio.id} total={total} length={length} offset={offset} fps={fps} disabled={locked} move={move}/>
  <div className="at-scale"><span>0s</span><span>{total>length?'Drag to select':'Full recording'} · {(length/fps).toFixed(2)}s</span><span>{(total/fps).toFixed(2)}s</span></div>
  <SavedVoiceAudio compact kindLabel="audio" label={role} audioId={track.audio.id} passage={{start:offset/fps,end:(offset+length)/fps}}/>
  <div className="at-fields">
   <Seconds label="Source offset" frames={offset} max={total-length} fps={fps} disabled={locked} onChange={move}/>
   {(['fadeInFrames','fadeOutFrames'] as const).map(key=><Seconds key={key+track[key]} label={key==='fadeInFrames'?'Fade in':'Fade out'} frames={track[key]} max={Math.floor(length/2)} fps={fps} disabled={locked||changed} onChange={value=>edit({[key]:value})}/>)}
   {track.scope.kind!=='story'&&<Seconds label="Crossfade tail" frames={Math.max(0,track.endFrame-scopeEnd)} max={Math.max(0,Math.min(36,direction.timeline.output.durationFrames-scopeEnd,track.startFrame+total-offset-scopeEnd))} fps={fps} disabled={locked||changed} onChange={tailFrames=>edit({tailFrames})}/>}
  </div>
  {changed&&<div className="at-apply"><small>{track.approval?'Apply and reapprove this track.':'Story timing stays fixed.'}</small>
   <button type="button" disabled={disabled} onClick={()=>move(track.sourceInFrame)}><RotateCcw size={12}/>Reset</button>
   <button type="button" disabled={locked} onClick={()=>edit({sourceInFrame:offset})}><Check size={13}/>Apply selection</button></div>}
  <div className="ah-track-actions">
   <button type="button" aria-pressed={track.muted} disabled={locked} onClick={()=>edit({muted:!track.muted})}>{track.muted?<VolumeX size={13}/>:<Volume2 size={13}/>} {track.muted?'Unmute track':'Mute track'}</button>
   <label>Track volume<StoryAudioSlider showPercentage aria-label={track.role+' track volume'} value={track.volume} disabled={locked} onCommit={volume=>edit({volume})}/></label>
   <button type="button" disabled={locked||changed||!!track.approval} onClick={()=>onCommand?.({operation:'approve',trackId:track.id})}><Check size={12}/>{track.approval?'Approved':'Approve'}</button>
   <button type="button" disabled={locked} onClick={remove}>Remove</button>
  </div>
 </article>;
}
