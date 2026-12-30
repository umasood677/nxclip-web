import {useEffect,useRef} from 'react';
import {storyAudioGain} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';

/** Audio nodes are keyed by recording, never by active shot. The canonical frame clock owns seeking. */
export function StoryAudioPlayback({direction,workspace,frame,playing,muted=false}:{direction:MasterStoryDraft;workspace:StoryProductionWorkspace;frame:number;playing:boolean;muted?:boolean}){
 const refs=useRef<Record<string,HTMLAudioElement|null>>({}),tracks=(workspace.audioTracks??[]).filter(track=>track.directionId===direction.id),fps=direction.timeline.output.frameRate.numerator/direction.timeline.output.frameRate.denominator;
 useEffect(()=>{
  for(const track of tracks){const audio=refs.current[track.id];if(!audio)continue;const inside=frame>=track.startFrame&&frame<track.endFrame,target=(frame-track.startFrame+track.sourceInFrame)/fps;audio.muted=muted;audio.volume=Math.min(1,Math.max(0,storyAudioGain(direction,workspace,track.role,frame,track)));
   if(!inside){audio.pause();continue;}if(Math.abs(audio.currentTime-target)>.25&&Number.isFinite(audio.duration))audio.currentTime=Math.min(Math.max(0,target),Math.max(0,audio.duration-.01));if(playing){if(audio.paused)void audio.play().catch(()=>{});}else audio.pause();
  }
 },[direction,workspace,tracks,frame,playing,muted,fps]);
 useEffect(()=>()=>{for(const audio of Object.values(refs.current))audio?.pause();},[]);
 return <div className="sr-only" aria-hidden="true">{tracks.map(track=><audio key={`${track.id}:${track.audio.id}`} ref={node=>{refs.current[track.id]=node;}} src={buildGatewayProxyUrl(`/content/${encodeURIComponent(track.audio.id)}/media`)} preload="metadata"/>)}</div>;
}

export function StoryAudioLanes({direction,workspace,hideSpeech=false}:{direction:MasterStoryDraft;workspace:StoryProductionWorkspace;hideSpeech?:boolean}){
 const roles=(['narration','dialogue','music','ambience','effects'] as const).filter(role=>!hideSpeech||!['narration','dialogue'].includes(role)),total=direction.timeline.output.durationFrames;
 const tracks=(workspace.audioTracks??[]).filter(track=>track.directionId===direction.id&&(!hideSpeech||track.role==='effects'));
 const voices=(workspace.voiceTracks??[]).filter(track=>track.directionId===direction.id&&track.status==='completed'&&!track.reviewReason&&track.audio);
 if(!tracks.length&&(!voices.length||hideSpeech))return null;
 return <div className="ah-audio-lanes" aria-label="Playable audio timeline">{roles.map(role=>{const lines=role==='narration'||role==='dialogue'?voices.filter(track=>role==='dialogue'?track.lineId.includes(':dialogue:'):!track.lineId.includes(':dialogue:')).map(track=>({id:track.lineId,start:track.startFrame,end:track.endFrame,label:track.speakerId})):tracks.filter(track=>track.role===role).map(track=>({id:track.id,start:track.startFrame,end:track.endFrame,label:track.scope.kind}));if(!lines.length)return null;return <div className="ah-audio-lane" key={role}><strong>{role==='effects'?'Effects / Foley':role.charAt(0).toUpperCase()+role.slice(1)}</strong><div>{lines.map(line=><span key={line.id} data-role={role} style={{left:`${line.start/total*100}%`,width:`${(line.end-line.start)/total*100}%`}} title={`${role}: ${line.label}`}>{line.label}</span>)}</div></div>;})}</div>;
}
