import {audioGainAtTime} from '@/lib/storyCore/contracts/audio';
/** Match the worker's SFX fades and its existing full-file commentary policy. */
export type ClipAudioAutomation={sourceInMs?:number;gainEnvelope?:Array<{startMs:number;endMs:number;gain:number}>;duckWindows?:Array<{startMs:number;endMs:number;gain:number;attackMs?:number;releaseMs?:number}>};
export function clipAudioEnvelope(cue:{id:string;type:'voice'|'foley'|'ambience'|'music'|'original';startMs:number;endMs?:number;fadeInMs?:number;fadeOutMs?:number}&ClipAudioAutomation,timeMs:number,decodedDurationSec?:number|null):number{
  const end=cue.type==='voice'&&decodedDurationSec&&decodedDurationSec>0?cue.startMs+decodedDurationSec*1000:cue.endMs??cue.startMs+3600000;
  const length=Math.max(1,end-cue.startMs);
  const mask=cue.gainEnvelope?.find(span=>timeMs>=span.startMs&&timeMs<span.endMs)?.gain??1,duck=(cue.duckWindows??[]).reduce((gain,span)=>{const attack=Math.max(20,span.attackMs??80),release=Math.max(50,span.releaseMs??220),start=Math.max(0,span.startMs-attack);if(timeMs>=start&&timeMs<span.startMs)return 1+(span.gain-1)*(timeMs-start)/Math.max(20,span.startMs-start);if(timeMs>=span.startMs&&timeMs<=span.endMs)return span.gain;if(timeMs>span.endMs&&timeMs<=span.endMs+release)return span.gain+(1-span.gain)*(timeMs-span.endMs)/release;return gain;},1);
  return mask*duck*audioGainAtTime({id:cue.id,startMs:cue.startMs,endMs:cue.startMs+length,volume:1,
    fadeInMs:Math.max(0,Math.min(length,cue.fadeInMs??0)),fadeOutMs:cue.type==='voice'?0:Math.max(0,Math.min(length,cue.fadeOutMs??0))},timeMs);
}

/** Canonical speech windows are reused by every inherited bed; this never synthesizes or separates audio. */
export type ClipDuckRule={trigger:string;targets:string[];gainDb:number;attackMs?:number;releaseMs?:number};
export function clipDuckingWindows(edl:unknown[],role:string,rules:ClipDuckRule[]=[]){return rules.filter(rule=>rule.trigger==='commentary'&&rule.targets.includes(role)).flatMap(rule=>edl.flatMap(raw=>{if(!raw||typeof raw!=='object')return [];const value=raw as {type?:string;enabled?:boolean;startMs?:number;endMs?:number;volume?:number};return value.type==='voice'&&value.enabled!==false&&value.volume!==0&&Number.isFinite(value.startMs)&&Number.isFinite(value.endMs)?[{startMs:value.startMs!,endMs:value.endMs!,gain:Math.min(1,Math.pow(10,Math.min(12,Math.max(-60,rule.gainDb))/20)),attackMs:rule.attackMs,releaseMs:rule.releaseMs}]:[];}));}
