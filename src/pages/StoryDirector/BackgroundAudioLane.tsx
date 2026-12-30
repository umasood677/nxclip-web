import {useEffect,useMemo,useState} from 'react';
import {LoaderCircle,Music2,Volume2,VolumeX,Wind} from 'lucide-react';
import type {StoryAudioAssetTrack} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {audioCatalogApi} from '@/services/audioCatalogApi';
import {loadSavedSpeechWaveform} from './speechWaveform';
import {storyboardStripPosition} from './storyboardStripGeometry';
import {speechLaneRows,type NarrationTimelineSegment} from './narrationTimeline';

const presentation={
 music:{Icon:Music2,label:'Music',color:'#e5c98c'},
 ambience:{Icon:Wind,label:'Ambience',color:'#8ad1c3'}
};
type Props={
 role:keyof typeof presentation;
 direction:MasterStoryDraft;
 tracks:StoryAudioAssetTrack[];
 selectedLineId?:string;
 onInspect:(entry:Pick<NarrationTimelineSegment,'lineId'|'shotId'|'scope'>)=>void;
 onCommand?:(command:Record<string,unknown>)=>Promise<boolean|void>;
};
type Wave={durationMs:number;peaks:number[]};

export function backgroundSegments(direction:MasterStoryDraft,tracks:StoryAudioAssetTrack[]){
 const items=direction.timeline.tracks[0].items;
 return tracks.map(track=>{
  const left=storyboardStripPosition(track.startFrame,items);
  const width=storyboardStripPosition(track.endFrame,items)-left;
  const shotId=items.find(item=>item.startFrame+item.durationFrames>track.startFrame)?.binding.shot.id;
  return {track,left,width,shotId};
 }).filter(segment=>segment.width>0&&segment.shotId).sort((a,b)=>a.left-b.left);
}
type Segment=ReturnType<typeof backgroundSegments>[number];

// Clip the source envelope to the saved offset, mapping every bin through the shot strip.
export function backgroundPath(direction:MasterStoryDraft,{track,left,width}:Segment,wave:Wave){
 const rate=direction.timeline.output.frameRate;
 const frames=wave.durationMs*rate.numerator/(1000*rate.denominator);
 if(!wave.peaks.length||!(frames>0)||!(width>0))return '';
 const origin=track.startFrame-(track.sourceInFrame??0);
 const points=wave.peaks.flatMap((peak,index)=>{
  const a=Math.max(track.startFrame,origin+index*frames/wave.peaks.length);
  const b=Math.min(track.endFrame,origin+(index+1)*frames/wave.peaks.length);
  if(b<=a)return [];
  const x=(storyboardStripPosition((a+b)/2,direction.timeline.tracks[0].items)-left)*1000/width;
  return [{x:x.toFixed(2),peak:Number.isFinite(peak)?Math.max(0,peak):0}];
 });
 const max=points.reduce((v,p)=>Math.max(v,p.peak),0);
 if(!max)return '';
 const side=(sign:number)=>points.map(p=>p.x+','+(20+sign*16*p.peak/max).toFixed(2));
 return 'M0,20 L'+side(-1).join(' ')+' 1000,20 '+side(1).reverse().join(' ')+' Z';
}

function BackgroundAudioClip({role,segment,direction,onInspect,onCommand,selectedLineId}:Omit<Props,'tracks'>&{segment:Segment}){
 const {Icon,label,color}=presentation[role];
 const {track,left,width,shotId}=segment;
 const [wave,setWave]=useState<Wave>(),[saving,setSaving]=useState(false),[error,setError]=useState(false);
 const catalogId=Reflect.get(track,'catalogId');
 const audioId=track.audio.id;
 useEffect(()=>{
  const controller=new AbortController();
  setWave(undefined);
  const request=catalogId?audioCatalogApi.waveform(catalogId,controller.signal):loadSavedSpeechWaveform(audioId);
  void request.then(result=>{if(!controller.signal.aborted)setWave(result)}).catch(()=>{ /* Keep timing and controls available. */ });
  return ()=>controller.abort();
 },[catalogId,audioId]);
 const path=useMemo(()=>wave?backgroundPath(direction,segment,wave):'',[wave,direction,segment]);
 const lineId='track:'+track.id;
 const scope=track.scope.kind==='shots'?'shot':track.scope.kind;
 const range=formatStoryRange(track.startFrame,track.endFrame-track.startFrame,direction.timeline.output.frameRate);
 const mute=(track.muted?'Unmute':'Mute')+' '+role;
 async function toggle(){
  if(!onCommand||saving)return;
  setSaving(true);setError(false);
  try{setError(await onCommand({operation:'track',trackId:track.id,muted:!track.muted})===false)}
  catch{setError(true)}finally{setSaving(false)}
 }
 return <div className="ntl-segment" data-role={role} data-selected={selectedLineId===lineId} data-muted={track.muted} style={{left:left+'%',width:width+'%'}}>
  {path&&<svg aria-hidden="true" viewBox="0 0 1000 40" preserveAspectRatio="none"><path d={path} fill={color} stroke="none"/></svg>}
  <button type="button" className="ntl-segment-open" title={label+' · '+range} aria-label={'Open '+role+' details '+range} onClick={()=>shotId&&onInspect({lineId,shotId,scope})}/>
  <span className="ntl-segment-label"><Icon size={11}/><strong>{label}</strong><small>{track.muted?'Muted':range}</small></span>
  <button type="button" className="ntl-mute" title={mute} aria-label={mute+' '+range} aria-pressed={track.muted} disabled={saving||!onCommand} onClick={()=>void toggle()}>{saving?<LoaderCircle size={12} className="ntl-mute-spinner"/>:track.muted?<VolumeX size={12}/>:<Volume2 size={12}/>}</button>
  {error&&<span role="alert" className="ntl-mute-error">Could not save mute setting</span>}
 </div>;
}

export function BackgroundAudioLane({tracks,...props}:Props){
 const {Icon,label}=presentation[props.role];
 const rows=speechLaneRows(backgroundSegments(props.direction,tracks));
 return rows.length?<section className="ntl-role" data-lane={props.role} aria-label={label+' timeline'}>
  <header><Icon size={12}/>{label}<span>Click for details</span></header>
  {rows.map((row,index)=><div className="ntl-row" key={index}>{row.map(segment=><BackgroundAudioClip key={segment.track.id} segment={segment} {...props}/>)}</div>)}
 </section>:null;
}
