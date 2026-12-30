import {LoaderCircle,Check,Maximize2,Minimize2,Pause,Play,RefreshCw,SkipBack,SkipForward,Volume2,VolumeX} from 'lucide-react';
import {useState,type ReactNode} from 'react';
import './cinemaTransport.css';

type Props={
 items:ReadonlyArray<{startFrame:number}>;
 index:number;title:string;frame:number;total:number;time:(frame:number)=>string;
 playing:boolean;muted:boolean;fullscreen:boolean;status:string;canPlay:boolean;
 seek:(frame:number)=>void;toggle:()=>void;toggleMute:()=>void;toggleFullscreen:()=>void;
 volumeControl?:ReactNode;scene?:string;monitorControls?:ReactNode;approving?:boolean;approve?:()=>void;regenerate?:()=>void;busy:boolean;pending:boolean;
};

function Control({label,children,action,disabled=false,primary=false}:{label:string;children:ReactNode;action:()=>void;disabled?:boolean;primary?:boolean}){
 return <button type="button" title={label} aria-label={label} disabled={disabled} data-primary={primary} onClick={action}>{children}</button>;
}

export function CinemaTransport({items,index,title,frame,total,time,playing,muted,fullscreen,status,canPlay,seek,toggle,toggleMute,toggleFullscreen,volumeControl,scene,monitorControls,approving,approve,regenerate,busy,pending}:Props){
 const [hover,setHover]=useState<number>();
 const pct=(value:number)=>Math.min(100,Math.max(0,value/Math.max(total,1)*100))+'%';
 const current=time(frame),duration=time(total);
 return <footer className="pw-transport">
  <div className="pw-scrub" onPointerLeave={()=>setHover(undefined)} onPointerMove={event=>{
   const rect=event.currentTarget.getBoundingClientRect();
   setHover(Math.round(total*Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width))));
  }}>
   <div className="pw-rail" aria-hidden="true">
    <div className="pw-elapsed" style={{width:pct(frame)}}/>
    {items.slice(1).map(item=><i key={item.startFrame} style={{left:pct(item.startFrame)}}/>)}
    <span style={{left:pct(frame)}}/>
   </div>
   {hover!==undefined&&<output aria-hidden="true" style={{left:'clamp(38px,'+pct(hover)+',100% - 38px)'}}>{time(hover)}</output>}
   <input aria-label={monitorControls?"Review playhead":"Fullscreen production playhead"} type="range" min={0} max={total} step={1} value={frame}
    aria-valuetext={current+' of '+duration} onChange={event=>seek(event.currentTarget.valueAsNumber)}/>
  </div>
  <div className="pw-transport-row">
   {monitorControls?<>
    <div className="rv-left">   <Control label={muted?'Unmute preview':'Mute preview'} action={toggleMute}>{muted?<VolumeX/>:<Volume2/>}</Control>
{volumeControl}</div>
    <div className="rv-center">   <Control label="Previous shot" action={()=>seek(items[index-1].startFrame)} disabled={index<=0}><SkipBack/></Control>
   <Control label={playing?'Pause':'Play story'} action={toggle} primary disabled={!canPlay}>{playing?<Pause/>:<Play/>}</Control>
   <Control label="Next shot" action={()=>seek(items[index+1].startFrame)} disabled={index+1>=items.length}><SkipForward/></Control>
</div>
    <div className="rv-right">{monitorControls}   <Control label={fullscreen?'Exit fullscreen':'Fullscreen'} action={toggleFullscreen}>{fullscreen?<Minimize2/>:<Maximize2/>}</Control></div>
   </>:<>
   <Control label="Previous shot" action={()=>seek(items[index-1].startFrame)} disabled={index<=0}><SkipBack/></Control>
   <Control label={playing?'Pause':'Play story'} action={toggle} primary disabled={!canPlay}>{playing?<Pause/>:<Play/>}</Control>
   <Control label="Next shot" action={()=>seek(items[index+1].startFrame)} disabled={index+1>=items.length}><SkipForward/></Control>
   <Control label={muted?'Unmute preview':'Mute preview'} action={toggleMute}>{muted?<VolumeX/>:<Volume2/>}</Control>
   </>}<time><b>{current}</b> / {duration}</time>
   <span className="pw-now" title={title}>{scene&&scene+" · "}Shot {index+1} · {title}</span>
   <span className="pw-phase">{status}</span>
   {approve&&<Control label={(approving?'Approving… · ':'Approve animation · ')+title} disabled={busy||approving} action={approve}>{approving?<LoaderCircle className="animate-spin motion-reduce:animate-none"/>:<Check/>}</Control>}
   {regenerate&&<Control label={'Regenerate · '+title} disabled={busy||pending} action={regenerate}><RefreshCw/></Control>}
   {!monitorControls&&<Control label={fullscreen?'Exit fullscreen':'Fullscreen'} action={toggleFullscreen}>{fullscreen?<Minimize2/>:<Maximize2/>}</Control>}
  </div>
 </footer>;
}
