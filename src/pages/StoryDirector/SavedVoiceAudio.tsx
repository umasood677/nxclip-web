import {StoryEngineNotice} from './StoryEngineNotice';
import {loadSavedSpeechWaveform} from './speechWaveform';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Play,Pause,Volume2,VolumeX,MoreHorizontal,RotateCcw,Download,Gauge,LoaderCircle} from 'lucide-react';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger,DropdownMenuSub,DropdownMenuSubTrigger,DropdownMenuSubContent,DropdownMenuRadioGroup,DropdownMenuRadioItem} from '@/components/ui/dropdown-menu';
import {StoryTimingSlider} from './StoryTimingSlider';
export function voicePreviewClock(seconds:number){const whole=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}`;}
export function SavedVoiceAudio({audioId,label,onPlay,action,mediaSrc,compact=false,kindLabel='voice'}:{compact?:boolean;mediaSrc?:string;kindLabel?:'voice'|'audio';audioId:string;label:string;onPlay?:()=>void;action?:ReactNode}){
 const [waveform,setWaveform]=useState<number[]>(),audio=useRef<HTMLAudioElement>(null),[failed,setFailed]=useState(false),[src,setSrc]=useState<string>(),[playing,setPlaying]=useState(false),[waiting,setWaiting]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(0),[muted,setMuted]=useState(false),[speed,setSpeed]=useState('1'),[issue,setIssue]=useState('');
 useEffect(()=>{setFailed(false);setPlaying(false);setPosition(0);setDuration(0);setIssue('');setSrc(mediaSrc??buildGatewayProxyUrl(`/content/${encodeURIComponent(audioId)}/media`));},[audioId,mediaSrc]);
 useEffect(()=>{let active=true;setWaveform(undefined);if(!mediaSrc)void loadSavedSpeechWaveform(audioId).then(value=>{if(active)setWaveform(value.peaks);}).catch(()=>{});return()=>{active=false;};},[audioId,mediaSrc]);
 const peak=Math.max(0,...(waveform??[])),path=waveform?.map((value,index)=>{const height=peak?value/peak*12:0;return `M${index+.5} ${16-height}V${16+height}`;}).join(' ')??'M0 16H256',progress=duration?Math.max(0,Math.min(100,position/duration*100)):0;
 const updateDuration=(element:HTMLAudioElement)=>{const value=element.duration;if(Number.isFinite(value)&&value>0)setDuration(value);};
 const play=async()=>{if(!audio.current)return;setIssue('');setWaiting(true);try{await audio.current.play();}catch{setIssue('Voice could not play. Try again or check the saved recording.');}finally{setWaiting(false);}};
 const toggle=()=>{if(!audio.current)return;if(!audio.current.paused)audio.current.pause();else void play();};
 const mute=()=>{const next=!muted;setMuted(next);if(audio.current)audio.current.muted=next;};
 return <div className="sa-saved-voice-player">{(!compact||action)&&<div className="sa-voice-player-heading">{!compact&&<span>{`Listen to saved ${kindLabel}`}</span>}{action}</div>}
  <div className="sa-voice-transport" role="group" aria-label={`Saved ${kindLabel} for ${label}`}>
   <Button size="icon" variant="ghost" disabled={!src||failed||waiting} aria-label={playing?`Pause saved ${kindLabel}`:`Play saved ${kindLabel}`} onClick={toggle}>{waiting?<LoaderCircle size={14} className="animate-spin"/>:playing?<Pause size={14}/>:<Play size={14}/>}</Button>
   <div className="sa-voice-wave-seek" data-measured={!!waveform} title={waveform?'Seek saved recording':'Seek saved recording · waveform unavailable'}><svg viewBox="0 0 256 32" preserveAspectRatio="none" aria-hidden="true"><path d={path}/></svg><svg className="sa-voice-wave-progress" viewBox="0 0 256 32" preserveAspectRatio="none" aria-hidden="true" style={{clipPath:`inset(0 ${100-progress}% 0 0)`}}><path d={path}/></svg><StoryTimingSlider aria-label={`Seek saved ${kindLabel} for ${label}`} aria-valuetext={`${position.toFixed(2)} of ${duration.toFixed(2)} seconds`} min={0} max={duration||1} value={position} step={.01} disabled={!duration||failed} onChange={event=>{const next=Number(event.target.value);if(audio.current){audio.current.currentTime=next;setPosition(next);}}}/></div>
   <time>{voicePreviewClock(position)} / {voicePreviewClock(duration)}</time>
   <Button size="icon" variant="ghost" disabled={!src||failed} aria-label={muted?'Unmute saved voice':'Mute saved voice'} onClick={mute}>{muted?<VolumeX size={13}/>:<Volume2 size={13}/>}</Button>
   <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Voice playback options for ${label}`}><MoreHorizontal size={14}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={5} className="sd-context-menu sa-voice-menu">
    <DropdownMenuItem disabled={!src||failed} onClick={toggle}>{playing?<Pause size={13}/>:<Play size={13}/>} {playing?'Pause':'Play'}</DropdownMenuItem>
    <DropdownMenuItem disabled={!duration||failed} onClick={()=>{if(audio.current){audio.current.currentTime=0;setPosition(0);void play();}}}><RotateCcw size={13}/>Restart voice</DropdownMenuItem>
    <DropdownMenuItem disabled={!src||failed} onClick={mute}>{muted?<VolumeX size={13}/>:<Volume2 size={13}/>} {muted?'Unmute':'Mute'}</DropdownMenuItem>
    <DropdownMenuSub><DropdownMenuSubTrigger><Gauge size={13}/>Playback speed</DropdownMenuSubTrigger><DropdownMenuSubContent className="sd-context-menu sa-voice-menu"><DropdownMenuRadioGroup value={speed} onValueChange={value=>{setSpeed(value);if(audio.current)audio.current.playbackRate=Number(value);}}>{[['.75','0.75×'],['1','Normal · 1×'],['1.25','1.25×'],['1.5','1.5×']].map(([value,text])=><DropdownMenuRadioItem key={value} value={value}>{text}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuSubContent></DropdownMenuSub>
    <DropdownMenuItem disabled={!src||failed} render={<a href={src} download={`voice-${audioId}.mp3`}/>}><Download size={13}/>Download voice</DropdownMenuItem>
   </DropdownMenuContent></DropdownMenu>
  </div>
  <audio ref={audio} hidden preload="metadata" data-story-voice-audition aria-label={`Saved voice recording for ${label}`} src={src} onDurationChange={event=>updateDuration(event.currentTarget)} onCanPlay={event=>updateDuration(event.currentTarget)} onLoadedMetadata={event=>{updateDuration(event.currentTarget);event.currentTarget.playbackRate=Number(speed);event.currentTarget.muted=muted;}} onTimeUpdate={event=>setPosition(event.currentTarget.currentTime)} onPlay={event=>{setPlaying(true);onPlay?.();const current=event.currentTarget;document.querySelectorAll<HTMLAudioElement>('audio[data-story-voice-audition]').forEach(other=>{if(other!==current)other.pause();});}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setFailed(true);setPlaying(false);setWaiting(false);}}/>
  {(failed||issue)&&<StoryEngineNotice tone="warning">{failed?'The saved recording could not load. Check its saved request before generating a replacement.':issue}</StoryEngineNotice>}
 </div>;
}
