import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import type {SourceWaveform} from '../ClipEditor/audioWaveform';

// Keep fine-grained peaks for short excerpts of long recordings without a second decode.
const finePeaks=new WeakMap<SourceWaveform,number[]>();
export function sourcePeaks(wave:SourceWaveform){return finePeaks.get(wave)??wave.peaks;}

/** Measure saved bytes locally. Decoding never starts playback or voice generation. */
export function peaksFromDecodedSpeech(audio:Pick<AudioBuffer,'duration'|'length'|'numberOfChannels'|'getChannelData'>):SourceWaveform{
 if(!Number.isFinite(audio.duration)||audio.duration<=0||audio.duration>600||!audio.length||audio.numberOfChannels<1||audio.numberOfChannels>8)throw Error('Invalid saved speech');
 const bins=Math.min(32768,Math.max(256,Math.ceil(audio.duration/2)*256));
 const detail=Array.from({length:bins},()=>0);
 for(let channel=0;channel<audio.numberOfChannels;channel++){
  const data=audio.getChannelData(channel);
  for(let bucket=0;bucket<bins;bucket++){let peak=detail[bucket];for(let i=Math.floor(bucket*audio.length/bins);i<Math.ceil((bucket+1)*audio.length/bins);i++)peak=Math.max(peak,Math.min(1,Math.abs(data[i]??0)));detail[bucket]=peak;}
 }
 const step=bins/256;
 const peaks=Array.from({length:256},(_,i)=>Math.max(...detail.slice(i*step,(i+1)*step)));
 const wave={durationMs:audio.duration*1000,hasAudio:true,peaks};
 finePeaks.set(wave,detail);
 return wave;
}
async function measureSavedSpeech(id:string):Promise<SourceWaveform>{
 try{
  const response=await fetch(buildGatewayProxyUrl(`/content/${encodeURIComponent(id)}/media`),{signal:AbortSignal.timeout(30000)});
  if(!response.ok||Number(response.headers.get('content-length'))>25*1024*1024)throw Error('Saved speech unavailable');
  const bytes=await response.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>25*1024*1024)throw Error('Invalid saved speech size');
  const decoder=new OfflineAudioContext(1,1,16000),decoded=await decoder.decodeAudioData(bytes);
  return peaksFromDecodedSpeech(decoded);
 }catch{
  // Keep the existing measured endpoint as a compatibility fallback for browsers/codecs.
  const response=await fetch(buildGatewayProxyUrl(`/content/${encodeURIComponent(id)}/source-waveform`),{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Waveform unavailable');const data=await response.json() as SourceWaveform;
  if(!Number.isFinite(data.durationMs)||data.durationMs<=0||!Array.isArray(data.peaks)||data.peaks.length!==256||data.peaks.some(value=>!Number.isFinite(value)||value<0||value>1))throw Error('Waveform unavailable');return data;
 }
}

let active=0;const waiting:Array<()=>void>=[];
async function queuedSpeechWaveform(id:string){
 if(active>=2)await new Promise<void>(resolve=>waiting.push(resolve));else active++;
 try{return await measureSavedSpeech(id);}finally{const next=waiting.shift();if(next)next();else active--;}
}

const measuredSavedSpeech=new Map<string,Promise<SourceWaveform>>();
/** Shared saved-asset cache for the inspector player and timeline lane. */
export function loadSavedSpeechWaveform(id:string){
 let value=measuredSavedSpeech.get(id);if(!value){value=queuedSpeechWaveform(id).catch(error=>{measuredSavedSpeech.delete(id);throw error;});if(measuredSavedSpeech.size>=64)measuredSavedSpeech.delete(measuredSavedSpeech.keys().next().value!);measuredSavedSpeech.set(id,value);}return value;
}
