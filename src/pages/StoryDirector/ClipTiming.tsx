import {useEffect,useRef,useState} from 'react';
import {Film} from 'lucide-react';

export function ClipTiming({source,frames,fps,range,playing}:{source?:{url:string;duration:number};frames:number;fps:number;range:string;playing:boolean}){
 const [open,setOpen]=useState(false),[status,setStatus]=useState('');
 const canvas=useRef<HTMLCanvasElement>(null);
 const url=source?.url,original=Math.round((source?.duration??0)*fps);
 const sampled=useRef('');
 useEffect(()=>{
  if(!open||!url||!canvas.current||sampled.current===url)return;
  const ctx=canvas.current.getContext('2d');
  if(!ctx)return;
  sampled.current='';
  ctx.clearRect(0,0,840,80);
  if(playing){setStatus('Pause to inspect frames');return;}
  const video=document.createElement('video');
  let i=0;
  video.muted=true;video.playsInline=true;
  setStatus('Loading frames…');
  const sample=()=>{video.currentTime=(i+.5)*video.duration/7;};
  video.onloadedmetadata=sample;
  video.onerror=()=>setStatus('Frames unavailable');
  video.onseeked=()=>{
   ctx.drawImage(video,i*120,0,120,80);
   if(++i<7)sample();else{sampled.current=url;setStatus('');}
  };
  video.src=url;
  return ()=>{video.onloadedmetadata=video.onerror=video.onseeked=null;video.removeAttribute('src');video.load();};
 },[open,url,playing]);
 const sec=(f:number)=>(f/fps).toFixed(2)+'s';
 return <details onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary><Film/>Clip Timing <small>{sec(frames)}{original?' of '+sec(original)+' source':''}</small></summary>
  {original>0?<><div className="rv-strip"><canvas ref={canvas} width="840" height="80"/><i style={{width:Math.min(100,100*frames/original)+'%'}}/>{status&&<span>{status}</span>}</div>
  <div className="at-scale"><b>In 0.00s · Out {sec(Math.min(frames,original))}</b>Original {sec(original)}</div></>:<p>No measured video source available.</p>}
  <p>Story {range} · Duration preserved</p>
 </details>;
}
