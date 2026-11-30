import {audioGainAtTime} from '@/lib/storyCore/contracts/audio';
/** Match the worker's SFX fades and its existing full-file commentary policy. */
export function clipAudioEnvelope(cue:{id:string;type:'voice'|'foley'|'ambience';startMs:number;endMs?:number;fadeInMs?:number;fadeOutMs?:number},timeMs:number,decodedDurationSec?:number|null):number{
  const end=cue.type==='voice'&&decodedDurationSec&&decodedDurationSec>0?cue.startMs+decodedDurationSec*1000:cue.endMs??cue.startMs+3600000;
  const length=Math.max(1,end-cue.startMs);
  return audioGainAtTime({id:cue.id,startMs:cue.startMs,endMs:cue.startMs+length,volume:1,
    fadeInMs:Math.max(0,Math.min(length,cue.fadeInMs??0)),fadeOutMs:cue.type==='voice'?0:Math.max(0,Math.min(length,cue.fadeOutMs??0))},timeMs);
}
