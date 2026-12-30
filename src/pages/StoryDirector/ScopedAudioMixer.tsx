import {useEffect,useRef,useState} from 'react';
import {StoryTimingSlider} from './StoryTimingSlider';
import {StoryAudioSlider} from './StoryAudioSlider';
import {AudioLines,MessageSquare,Mic,MicOff,Volume2,VolumeX} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {audioScopeRange,storyAudioLevel,type StoryAudioRole,type StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import './voicePerformanceControls.css';

const ROLES:Array<[StoryAudioRole,string]>=[['narration','Narration'],['dialogue','Dialogue'],['music','Background music'],['ambience','Environmental ambience'],['effects','Sound effects'],['native','Native video audio']];
function DuckTiming({label,value,disabled,onCommit}:{label:'Attack'|'Release';value:number;disabled:boolean;onCommit:(ms:number)=>void}){
 const [draft,setDraft]=useState(value);
 const committed=useRef(value);
 useEffect(()=>{setDraft(value);committed.current=value},[value]);
 const commit=(ms:number)=>{if(ms!==committed.current){committed.current=ms;onCommit(ms)}};
 const text=draft===0?'Instant':draft<1000?draft+' ms':(draft/1000).toFixed(2)+' s';
 return <label className="min-w-0">
  <span className="flex justify-between items-center gap-1">{label}<small className="tabular-nums">{text}</small></span>
  <StoryTimingSlider className="w-full" min={0} max={3000} step={50} value={draft} disabled={disabled}
   aria-label={'Ducking '+label.toLowerCase()} aria-valuetext={text}
   onChange={e=>setDraft(e.currentTarget.valueAsNumber)}
   onPointerUp={e=>commit(e.currentTarget.valueAsNumber)} onKeyUp={e=>commit(e.currentTarget.valueAsNumber)}
   onBlur={e=>commit(e.currentTarget.valueAsNumber)} onPointerCancel={()=>setDraft(value)}/>
 </label>;
}

export function ScopedAudioMixer({direction,workspace,scope,expanded=false,disabled=false,onCommand}:{direction:MasterStoryDraft;workspace:StoryProductionWorkspace;scope:StoryAudioScope;expanded?:boolean;disabled?:boolean;onCommand?:(value:Record<string,unknown>)=>void}){
 const local=workspace.scopedAudioMix?.find(value=>value.directionId===direction.id&&value.scope.kind===scope.kind&&value.scope.id===scope.id),frame=audioScopeRange(direction,scope).startFrame;
 const level=storyAudioLevel(direction,workspace,'music',frame,scope.kind);
 const change=(roles:NonNullable<typeof local>['roles'],ducking?:number,timing?:{duckAttackMs?:number;duckReleaseMs?:number})=>
   onCommand?.({operation:'scoped-mix',scope,roles:{...local?.roles,...roles},ducking:ducking??local?.ducking,
     duckAttackMs:local?.duckAttackMs,duckReleaseMs:local?.duckReleaseMs,...timing});
 return <details open={expanded||undefined} className="vpc-controls"><summary>Audio mixer<small>{local?'Custom':'Inherited'}</small></summary><div className="vpc-body"> <div className="vpc-quick-mutes" role="group" aria-label="Quick audio mutes">{([{label:'Narration',roles:['narration'],Icon:Mic},{label:'Dialogue',roles:['dialogue'],Icon:MessageSquare},{label:'Speech',roles:['narration','dialogue'],Icon:AudioLines},{label:'Native audio',roles:['native'],Icon:Volume2}] as Array<{label:string;roles:StoryAudioRole[];Icon:typeof Mic}>).map(({label,roles,Icon})=>{const muted=roles.every(role=>storyAudioLevel(direction,workspace,role,frame,scope.kind).muted),native=roles[0]==='native',StateIcon=muted&&native?VolumeX:muted&&roles[0]==='narration'&&roles.length===1?MicOff:Icon,action=`${muted?'Unmute':'Mute'} ${label.toLowerCase()}${native?'':' only'}`;return <button type="button" className="vpc-quick-mute" key={label} aria-label={action} aria-pressed={muted} title={native?`${action} · All embedded sound in the combined stream.`:action} disabled={disabled||!onCommand} onClick={()=>{const updates:NonNullable<typeof local>['roles']={};for(const role of roles)updates[role]={...local?.roles[role],muted:!muted};change(updates);}}><StateIcon size={12} aria-hidden="true"/><span>{label}</span></button>;})}</div>
 {ROLES.map(([role,label])=>{const level=storyAudioLevel(direction,workspace,role,frame,scope.kind);return <div className="vpc-mix-row" data-role={role} key={role}><span>{label}<small>{local?.roles[role]?'Override':'Inherited'}</small></span><Button size="sm" variant="ghost" disabled={disabled||!onCommand} title={(level.muted?'Unmute ':'Mute ')+label} aria-label={(level.muted?'Unmute ':'Mute ')+label} aria-pressed={level.muted} onClick={()=>change({[role]:{...local?.roles[role],muted:!level.muted}})}>{level.muted?<VolumeX size={16} aria-hidden/>:<Volume2 size={16} aria-hidden/>}</Button><StoryAudioSlider showPercentage aria-label={`${label} volume for ${scope.kind}`} key={`${scope.kind}:${scope.id}:${role}`} value={level.volume} disabled={disabled||!onCommand} onCommit={volume=>change({[role]:{...local?.roles[role],volume}})}/></div>;})}
 <label>Background level during speech<StoryAudioSlider showPercentage aria-label="Speech ducking gain" key={`${scope.kind}:${scope.id}`} value={level.ducking} disabled={disabled||!onCommand} onCommit={volume=>change({},volume)}/></label>

 <details className="vpc-duck"><summary>Auto voice ducking<small>{level.duckAttackMs===0&&level.duckReleaseMs===0?'Instant':level.duckAttackMs===250&&level.duckReleaseMs===600?'Smooth':level.duckAttackMs+' / '+level.duckReleaseMs+' ms'}</small></summary>
 <div className="grid gap-1" role="group" aria-label="Auto voice ducking">
  <div className="flex items-center justify-between gap-2">
   <button type="button" className="text-xs text-sky-400" disabled={disabled||!onCommand} onClick={()=>change({},undefined,{duckAttackMs:0,duckReleaseMs:0})}>Instant</button>
   <button type="button" className="text-xs text-sky-400" disabled={disabled||!onCommand}
    title="250 ms attack and 600 ms release" onClick={()=>change({},undefined,{duckAttackMs:250,duckReleaseMs:600})}>Smooth preset</button>
  </div>
  <div className="grid grid-cols-2 gap-3">
   <DuckTiming label="Attack" value={level.duckAttackMs} disabled={!!disabled||!onCommand} onCommit={duckAttackMs=>change({},undefined,{duckAttackMs})}/>
   <DuckTiming label="Release" value={level.duckReleaseMs} disabled={!!disabled||!onCommand} onCommit={duckReleaseMs=>change({},undefined,{duckReleaseMs})}/>
  </div>
  <small>{level.ducking===1?'Lower the background level below 100% to hear ducking.':'Attack lowers the background before speech. Release brings it back afterward.'}</small>
 </div></details>
 <Button size="sm" variant="ghost" disabled={disabled||!onCommand||!local} onClick={()=>onCommand?.({operation:'scoped-mix',scope,reset:true})}>Reset mixer to inherited</Button>
 </div></details>;
}
