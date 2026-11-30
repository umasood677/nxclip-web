import {CLIP_MUSIC_CATALOG} from '@/lib/storyCore/contracts/music-catalog';
import {audioGainAtTime} from '@/lib/storyCore/contracts/audio';
import type {PersistedSoundDesign} from './SoundDesignPanel';
import type {TimelineEdlItem} from './AudioTimelineEditor';

export const musicLinearGain=(db:number)=>Math.pow(10,Math.max(-24,Math.min(6,db))/20);
/** Fit background beds to an explicitly proposed shorter edit; speech is protected. */
type TimedAudioRow={type:string;startMs:number;endMs?:number;fadeInMs?:number;fadeOutMs?:number;enabled?:boolean;metadata?:Record<string,unknown>};
export function fitAudioToSequence<T extends TimedAudioRow>(rows:T[],durationMs:number):T[];
export function fitAudioToSequence(rows:unknown[],durationMs:number):unknown[];
export function fitAudioToSequence(rows:unknown[],durationMs:number):unknown[]{
 return rows.map(input=>{
  if(!input||typeof input!=='object'||!('type' in input)||typeof input.type!=='string'||!('startMs' in input)||typeof input.startMs!=='number')throw Error('Audio timing needs validation before saving.');
  const row=input as TimedAudioRow;
  if(row.endMs===undefined||row.endMs<=durationMs)return row;
  if(['voice','foley'].includes(row.type)&&row.enabled!==false)throw Error('This edit would cut off commentary or a sound effect. Discard the automatic result or adjust its audio first.');
  const startMs=Math.min(row.startMs,Math.max(0,durationMs-34)),span=durationMs-startMs;
  const metadata=row.type==='music'&&row.endMs===row.metadata?.libraryDurationMs?{...row.metadata,libraryDurationMs:durationMs}:row.metadata;
  return {...row,startMs,endMs:durationMs,fadeInMs:Math.min(row.fadeInMs??0,span),fadeOutMs:Math.min(row.fadeOutMs??0,span),...(metadata?{metadata}:{})};
 });
}
export function musicBeatRequestPath(projectId:string|null|undefined,selectedTrackId:string|null,music?:Pick<TimelineEdlItem,'assetId'>){
 if(!projectId||selectedTrackId==='none')return undefined;
 const trackId=selectedTrackId||music?.assetId;
 return trackId?`/content/${encodeURIComponent(projectId)}/transition-music?trackId=${encodeURIComponent(trackId)}`:undefined;
}
const gainDb=(linear:number)=>Math.max(-24,Math.min(6,20*Math.log10(Math.max(.00001,linear))));
export function projectLibraryMusic(state:PersistedSoundDesign|null,selection:{trackId:string|null;durationMs:number;volume:number;muted:boolean;originalVolume:number;originalMuted:boolean}){
 const rows=(state?.audioEdl??[]).filter((row):row is TimelineEdlItem=>Boolean(row&&typeof row==='object'&&'id' in row&&'type' in row));
 const track=CLIP_MUSIC_CATALOG.find(item=>item.id===selection.trackId);
 const durationMs=Math.max(34,Math.round(selection.durationMs));
 const previous=rows.find(row=>row.type==='music'&&row.assetId===track?.id);
 const nonMusic=rows.filter(row=>row.type!=='music');
 if(!track)return {snapshot:state?{...state,audioEdl:nonMusic}:null,music:null};
 // Keep original source audio when a library-only project first enters the EDL path.
 if(!rows.length)nonMusic.push({id:'ed-original',type:'original',startMs:0,endMs:durationMs,gainDb:gainDb(selection.originalVolume),enabled:!selection.originalMuted});
 const fullLength=previous?.endMs===undefined||previous.endMs===previous.metadata?.libraryDurationMs;
 const startMs=Math.min(previous?.startMs??0,Math.max(0,durationMs-34));
 const endMs=Math.max(startMs+1,Math.min(durationMs,fullLength?durationMs:previous?.endMs??durationMs));
 const music:TimelineEdlItem={...previous,id:previous?.id??'ed-library-music',type:'music',assetId:track.id,
  sourceUrl:track.assetFile?`/music/${track.assetFile}`:track.url,startMs,endMs,
  gainDb:gainDb(selection.volume),enabled:!selection.muted,
  metadata:{...previous?.metadata,text:track.title,type:'music',libraryMusic:true,libraryDurationMs:durationMs}};
 return {snapshot:{...state,audioEdl:[...nonMusic,music]} as PersistedSoundDesign,music};
}
export function replaceLibraryMusic(rows:TimelineEdlItem[],music:TimelineEdlItem|null):TimelineEdlItem[]{
 return [...rows.filter(item=>item.type!=='music'),...(music?[music]:[])];
}
export function resizeMusicNote(item:TimelineEdlItem,edge:'start'|'end',deltaMs:number,durationMs:number):TimelineEdlItem{
 const end=item.endMs??durationMs;
 const startMs=edge==='start'?Math.max(0,Math.min(end-34,Math.round(item.startMs+deltaMs))):item.startMs;
 const endMs=edge==='end'?Math.min(durationMs,Math.max(startMs+34,Math.round(end+deltaMs))):end;
 const span=endMs-startMs;
 return {...item,startMs,endMs,fadeInMs:Math.min(span,item.fadeInMs??0),fadeOutMs:Math.min(span,item.fadeOutMs??0)};
}
/** Output clock; music starts at its note and loops its source until the note ends. */
export function libraryMusicFrame(music:TimelineEdlItem,timeMs:number){
 const endMs=music.endMs??Infinity,span=endMs-music.startMs;
 const active=music.enabled&&timeMs>=music.startMs&&timeMs<endMs;
 const fadeIn=Math.min(span,Math.max(0,music.fadeInMs??0)),fadeOut=Math.min(span,Math.max(0,music.fadeOutMs??0));
 const fade=audioGainAtTime({id:music.id,startMs:music.startMs,endMs,volume:1,muted:!music.enabled,fadeInMs:fadeIn,fadeOutMs:fadeOut},timeMs);
 return {active,offsetSec:Math.max(0,(timeMs-music.startMs)/1000),fade};
}
export function applyLibraryMusicFrame(audio:Pick<HTMLAudioElement,'pause'|'muted'|'volume'|'currentTime'|'duration'|'loop'>,music:TimelineEdlItem,timeMs:number,options:{playing:boolean;muted:boolean;master:number}){
 const frame=libraryMusicFrame(music,timeMs);
 if(!frame.active||!options.playing||options.muted){audio.muted=true;audio.pause();return false;}
 audio.loop=true;audio.muted=false;audio.volume=Math.min(1,musicLinearGain(music.gainDb)*Math.max(0,options.master)*frame.fade);
 const offset=Number.isFinite(audio.duration)&&audio.duration>0?frame.offsetSec%audio.duration:frame.offsetSec;
 if(Math.abs(audio.currentTime-offset)>.15)try{audio.currentTime=offset;}catch{/* Wait for media metadata. */}
 return true;
}
