import {BackgroundAudioLane} from './BackgroundAudioLane';
import {narrationMoveBounds,validateNarrationMove} from '@/lib/storyCore/contracts/narration-placement';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {storyboardStripFrame,storyboardStripPosition} from './storyboardStripGeometry';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AudioLines,LoaderCircle,MessageSquare,Mic,Volume2,VolumeX} from 'lucide-react';
import {loadSavedSpeechWaveform} from './speechWaveform';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import type {SourceWaveform} from '../ClipEditor/audioWaveform';
import {narrationTimelineSegments,narrationWaveformPath,speechLaneRows,type NarrationTimelineSegment} from './narrationTimeline';
import './narrationTimeline.css';

const waveforms=new Map<string,Promise<SourceWaveform>>();
function measuredWaveform(audio:NonNullable<NarrationTimelineSegment['audio']>){
 const key=JSON.stringify(audio);let result=waveforms.get(key);
 if(!result){
  result=loadSavedSpeechWaveform(audio.id).catch(error=>{waveforms.delete(key);throw error;});
  if(waveforms.size>=64)waveforms.delete(waveforms.keys().next().value!);waveforms.set(key,result);
 }
 return result;
}
type AudioCommand=(command:Record<string,unknown>)=>Promise<boolean|void>;
function SpeechSegment({segment,direction,workspace,selected,onInspect,onCommand,onBeginMove}:{segment:NarrationTimelineSegment;direction:MasterStoryDraft;workspace:StoryProductionWorkspace;selected:boolean;onInspect:(segment:NarrationTimelineSegment)=>void;onCommand?:AudioCommand;onBeginMove?:()=>void}){
 const [moveFrame,setMoveFrame]=useState<number>(),[invalidMove,setInvalidMove]=useState(false),drag=useRef<{pointerId:number;grabFrame:number;startX:number;moved:boolean}|undefined>(undefined),suppressInspect=useRef(false);
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),lock=useRef(false);
 const ref=useRef<HTMLButtonElement>(null),[retry,setRetry]=useState(0),[waveform,setWaveform]=useState<SourceWaveform>(),[state,setState]=useState<'loading'|'ready'|'unavailable'>('loading'),audioKey=JSON.stringify(segment.audio??null);
 useEffect(()=>{
  setWaveform(undefined);setState('loading');const audio=JSON.parse(audioKey) as NarrationTimelineSegment['audio'];if(!audio)return;let active=true,started=false;
  const load=()=>{if(started)return;started=true;void measuredWaveform(audio).then(data=>{if(active){setWaveform(data);setState('ready');}}).catch(()=>{if(active)setState('unavailable');});};
  const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();load();}},{root:ref.current?.closest('.pw-timeline-scroll,.sb-timeline')??null,rootMargin:'100px'});
  if(observer&&ref.current)observer.observe(ref.current);else load();return()=>{active=false;observer?.disconnect();};
 },[audioKey,retry]);
 const bounds=useMemo(()=>{try{return narrationMoveBounds(direction,workspace,segment.lineId);}catch{return undefined;}},[direction,workspace,segment.lineId]);
 const displayed=moveFrame===undefined||!bounds?segment:{...segment,startFrame:moveFrame,endFrame:moveFrame+bounds.durationFrames,left:storyboardStripPosition(moveFrame,direction.timeline.tracks[0].items),width:storyboardStripPosition(moveFrame+bounds.durationFrames,direction.timeline.tracks[0].items)-storyboardStripPosition(moveFrame,direction.timeline.tracks[0].items)};
 const path=useMemo(()=>waveform?narrationWaveformPath(waveform.peaks,waveform.durationMs,displayed,direction):'',[waveform,displayed,direction]);
 const canMove=!!onCommand&&segment.kind==='narration'&&!!bounds&&bounds.maxStartFrame>bounds.minStartFrame;
 const commitMove=async(startFrame:number)=>{if(!onCommand||lock.current||startFrame===segment.startFrame){setMoveFrame(undefined);return;}try{validateNarrationMove(direction,workspace,segment.lineId,startFrame);}catch(error){setError((error as Error).message);setMoveFrame(undefined);return;}lock.current=true;setSaving(true);setError('');try{const result=await onCommand({operation:'voice-move',lineId:segment.lineId,startFrame,expectedDirectionHash:storyFingerprint(direction),expectedAudioHash:segment.audio?.contentHash,expectedStartFrame:segment.startFrame,expectedEndFrame:segment.endFrame});if(result===false)setError('Position could not be saved.');}catch(error){setError((error as Error).message||'Position could not be saved.');}finally{lock.current=false;setSaving(false);setMoveFrame(undefined);setInvalidMove(false);}};
 const title=`${segment.kind==='dialogue'?'Dialogue':'Narration'} · ${segment.speaker} · ${formatStoryRange(segment.startFrame,segment.endFrame-segment.startFrame,direction.timeline.output.frameRate)} · ${segment.status}\n${segment.text}${segment.reviewMessage?'\n'+segment.reviewMessage:''}`;
 const toggleMute=async()=>{if(!onCommand||lock.current)return;lock.current=true;setSaving(true);setError('');try{const result=await onCommand({operation:'voice-mute',lineId:segment.lineId,muted:!segment.muted});if(result===false)setError('Mute could not be saved.');}catch{setError('Mute could not be saved.');}finally{lock.current=false;setSaving(false);}};
 return <div className="ntl-segment" data-state={segment.status} data-recorded={!!segment.audio} data-selected={selected} data-muted={segment.muted} data-dragging={moveFrame!==undefined} data-invalid={invalidMove} data-start-frame={displayed.startFrame} style={{left:displayed.left+'%',width:displayed.width+'%'}}>
  {waveform?<svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-label="Measured speech waveform"><path d={path} vectorEffect="non-scaling-stroke"/></svg>:<span className={'ntl-trace'+(segment.audio&&state==='loading'?' is-loading':'')} aria-hidden="true"/>}
  <button ref={ref} type="button" className="ntl-segment-open" aria-label={`Open ${segment.kind} details: ${segment.speaker} — ${segment.text}`} aria-pressed={selected} data-draggable={canMove} title={title+(canMove?'\nDrag to move within this '+segment.scope+'. Alt+Arrow moves one frame; Alt+Shift+Arrow moves one second.':'')+(state==='unavailable'?'\nWaveform unavailable; click to retry and open details.':'')} onPointerDown={event=>{if(!canMove||saving||event.button!==0)return;const row=event.currentTarget.closest('.ntl-row')!.getBoundingClientRect(),pointerFrame=storyboardStripFrame((event.clientX-row.left)/row.width*100,direction.timeline.tracks[0].items);drag.current={pointerId:event.pointerId,grabFrame:pointerFrame-segment.startFrame,startX:event.clientX,moved:false};event.currentTarget.setPointerCapture(event.pointerId);setError('');}}
   onPointerMove={event=>{const pending=drag.current;if(!pending||pending.pointerId!==event.pointerId||!bounds)return;if(!pending.moved&&Math.abs(event.clientX-pending.startX)<4)return;if(!pending.moved){pending.moved=true;onBeginMove?.();}const row=event.currentTarget.closest('.ntl-row')!,scroller=row.closest<HTMLElement>('.pw-timeline-scroll,.sb-timeline');if(scroller){const box=scroller.getBoundingClientRect();if(event.clientX>box.right-24)scroller.scrollLeft+=16;else if(event.clientX<box.left+24)scroller.scrollLeft-=16;}const rect=row.getBoundingClientRect(),frame=Math.max(bounds.minStartFrame,Math.min(bounds.maxStartFrame,storyboardStripFrame((event.clientX-rect.left)/rect.width*100,direction.timeline.tracks[0].items)-pending.grabFrame));setMoveFrame(frame);try{validateNarrationMove(direction,workspace,segment.lineId,frame);setInvalidMove(false);setError('');}catch(error){setInvalidMove(true);setError((error as Error).message);}}}
   onPointerUp={event=>{const pending=drag.current;drag.current=undefined;if(pending?.moved){suppressInspect.current=true;setTimeout(()=>{suppressInspect.current=false;},150);if(moveFrame!==undefined)void commitMove(moveFrame);event.preventDefault();}if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
   onPointerCancel={()=>{drag.current=undefined;setMoveFrame(undefined);setInvalidMove(false);}}
   onKeyDown={event=>{if(!canMove||!bounds||!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key)||saving)return;event.preventDefault();onBeginMove?.();const step=event.shiftKey?Math.round(direction.timeline.output.frameRate.numerator/direction.timeline.output.frameRate.denominator):1;void commitMove(Math.max(bounds.minStartFrame,Math.min(bounds.maxStartFrame,segment.startFrame+(event.key==='ArrowRight'?step:-step))));}}
   onClick={()=>{if(suppressInspect.current)return;if(state==='unavailable')setRetry(value=>value+1);onInspect(segment);}}/>
  <span className="ntl-segment-label">{segment.kind==='dialogue'?<MessageSquare size={11}/>:<Mic size={11}/>}<strong>{segment.speaker}</strong><small>{segment.muted?'Muted':segment.audio?state==='unavailable'?'Waveform unavailable':segment.status:'Not generated'}</small></span>
  {segment.audio&&<button type="button" className="ntl-mute" aria-label={`${segment.muted?'Unmute':'Mute'} ${segment.kind}: ${segment.speaker}`} aria-pressed={segment.muted} disabled={saving||!onCommand} title={saving?'Saving mute setting…':`${segment.muted?'Unmute':'Mute'} this recording`} onClick={()=>void toggleMute()}>{saving?<LoaderCircle size={12} className="ntl-mute-spinner"/>:segment.muted?<VolumeX size={12}/>:<Volume2 size={12}/>}</button>}
  {moveFrame!==undefined&&!error&&<span className="ntl-move-time">{formatStoryRange(displayed.startFrame,displayed.endFrame-displayed.startFrame,direction.timeline.output.frameRate)}</span>}
  {error&&<span className="ntl-mute-error" role="alert">{error}</span>}
 </div>;
}
/** The lane is inside the existing scroll canvas, beneath cards and immediately above its scrollbar. */
export function NarrationTimelineLane({direction,workspace,selectedLineId,onInspect,onCommand,onBeginMove}:{direction:MasterStoryDraft;workspace:StoryProductionWorkspace;selectedLineId?:string;onInspect:(segment:Pick<NarrationTimelineSegment,'lineId'|'shotId'|'scope'>)=>void;onCommand?:AudioCommand;onBeginMove?:()=>void}){
 const segments=useMemo(()=>narrationTimelineSegments(direction,workspace),[direction,workspace]);
 const background=workspace.audioTracks?.filter(track=>track.directionId===direction.id&&['ambience','music'].includes(track.role))??[];
 if(!segments.length&&!background.length)return null;
 return <div className="ntl-lanes" aria-label="Audio timeline">{(['narration','ambience','music','dialogue'] as const).map(role=>{
  if(role==='ambience'||role==='music')return <BackgroundAudioLane key={role} role={role} tracks={background.filter(track=>track.role===role)} direction={direction} onCommand={onCommand} onInspect={onInspect} selectedLineId={selectedLineId}/>;
  const rows=speechLaneRows(segments.filter(line=>line.kind===role));return rows.length?<section className="ntl-role" key={role} aria-label={role==='narration'?'Narration timeline':'Dialogue timeline'}><header><AudioLines size={12}/>{role==='narration'?'Narration':'Dialogue'}<span>Drag to position · click for details</span></header>{rows.map((row,index)=><div className="ntl-row" key={index}>{row.map(segment=><SpeechSegment key={segment.lineId} segment={segment} direction={direction} workspace={workspace} selected={selectedLineId===segment.lineId} onInspect={onInspect} onCommand={onCommand} onBeginMove={onBeginMove}/>)}</div>)}</section>:null;})}</div>;
}
