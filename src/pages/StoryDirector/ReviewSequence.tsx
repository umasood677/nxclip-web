import {productionTimelineGeometry,productionTimelinePosition} from './productionShotPresentation';
import {memo,useEffect,useRef,useState} from 'react';
import {Mic,Music2,Wind,Volume2,VolumeX,MessagesSquare,AudioLines,Scan,ZoomIn,ZoomOut} from 'lucide-react';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {TimelineIR} from '@/lib/storyCore/contracts/model';
import {formatStoryClock,formatStoryDuration} from '@/lib/storyCore/contracts/timing';
import type {PreparedTimeline} from '@/lib/preparedTimeline';
const ShotFrame=memo(function ShotFrame({player,id,prepared}:{player:PreparedTimeline|null;id:string;prepared:number}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{if(canvas.current&&prepared)player?.drawThumbnail(id,canvas.current);},[player,id,prepared]);
 return <canvas aria-hidden="true" ref={canvas} style={{width:'100%',height:'100%',objectFit:'cover'}}/>;
});
import type {reviewShots} from './ReviewWorkspace';
import {loadSavedSpeechWaveform,sourcePeaks} from './speechWaveform';

const Wave=memo(function Wave({id,start,duration,map}:{id:string;start:number;duration:number;map:string}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current;
  if(!el)return;
  el.getContext("2d")?.clearRect(0,0,el.width,el.height);
  let live=true,observer:ResizeObserver|undefined;
  loadSavedSpeechWaveform(id).then(wave=>{
   if(!live)return;
   const peaks=sourcePeaks(wave);
   const from=Math.floor(start/wave.durationMs*peaks.length);
   const to=Math.ceil((start+duration)/wave.durationMs*peaks.length);
   const values=peaks.slice(from,to);
   const peak=Math.max(0,...values);
   if(!peak)return;
   const knots=JSON.parse(map) as [number,number][];
   const index=(x:number)=>{
    const right=knots.findIndex(([at])=>at>=x);
    if(right<=0)return right===0?0:values.length;
    const [x0,y0]=knots[right-1],[x1,y1]=knots[right];
    return Math.floor(values.length*(y0+(x-x0)*(y1-y0)/(x1-x0)));
   };
   const draw=()=>{
    const width=el.clientWidth;
    const count=Math.min(values.length,Math.ceil(width/2));
    if(!count)return;
    el.width=width*2;el.height=56;
    const ctx=el.getContext('2d');
    if(!ctx)return;
    ctx.fillStyle=getComputedStyle(el).color;
    const step=el.width/count;
    for(let i=0;i<count;i++){
     const begin=index(i/count),end=Math.max(begin+1,index((i+1)/count));
     const height=25*Math.max(0,...values.slice(begin,end))/peak;
     ctx.fillRect(i*step,28-height,step*.68,height*2);
    }
   };
   observer=new ResizeObserver(draw);observer.observe(el);draw();
  }).catch(()=>{});
  return ()=>{live=false;observer?.disconnect();};
 },[id,start,duration,map]);
 return <canvas ref={canvas} aria-hidden="true"/>;
});

type Props={selected:string;select:(id:string)=>void;player:PreparedTimeline|null;prepared:number;direction:MasterStoryDraft;timeline?:TimelineIR;shots:ReturnType<typeof reviewShots>;active:number;frame:number;seek:(frame:number)=>void};
export function ReviewSequence({selected,select,player,prepared,direction,timeline,shots,active,frame,seek}:Props){
 const [zoom,setZoom]=useState(1),[audio,setAudio]=useState(false);
 useEffect(()=>{if(selected)setAudio(true);},[selected]);
 const scroll=useRef<HTMLDivElement>(null);
 const {frameRate:rate}=direction.timeline.output;
 const items=direction.timeline.tracks[0].items;
 const minimum=productionTimelineGeometry(items,zoom).minimumWidth;
 const position=(frame:number)=>productionTimelinePosition(items,frame);
 const span=(start:number,length:number)=>({left:position(start)*100+'%',width:(position(start+length)-position(start))*100+'%'});
 // A continuous recording can cross shots with different frame counts per pixel.
 const waveMap=(start:number,length:number)=>{
  const left=position(start),width=position(start+length)-left;
  const cuts=items.filter(i=>i.startFrame>start&&i.startFrame<start+length);
  return JSON.stringify([[0,0],...cuts.map(i=>[(position(i.startFrame)-left)/width,(i.startFrame-start)/length]),[1,1]]);
 };
 const ms=(frames:number)=>frames*1000*rate.denominator/rate.numerator;
 useEffect(()=>{
  const host=scroll.current;if(!host)return;
  const x=position(shots[active].item.startFrame)*host.scrollWidth;
  if(x<host.scrollLeft||x+Math.min(host.clientWidth,host.scrollWidth/shots.length)>host.scrollLeft+host.clientWidth+1)host.scrollLeft=Math.max(0,x-30);
 },[active,shots,items,zoom]);
 return <section className="rv-sequence" aria-label="Final sequence">
  <div className="rv-tools"><strong>Final sequence</strong>
   <button aria-expanded={audio} onClick={()=>setAudio(!audio)}><AudioLines/> Audio</button>
   <button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>setZoom(zoom-.25)}><ZoomOut/></button>
   <button aria-label={zoom===0?"Production size":"Fit story"} title={zoom===0?"Production size":"Fit story"} onClick={()=>setZoom(zoom===0?1:0)}><Scan/></button>
   <button aria-label="Zoom in" disabled={zoom===4} onClick={()=>setZoom(zoom===0?1:zoom+.25)}><ZoomIn/></button>
  </div>
  <div ref={scroll} className="rv-scroll"><div style={{width:Math.max(1,zoom)*100+'%',minWidth:minimum,position:'relative',containerType:'inline-size'}}>
   <div className="rv-ruler">{items.map((item,i)=>{
    const frame=item.startFrame;
    return <button key={i} onClick={()=>seek(frame)}>{formatStoryClock(frame,rate)}</button>;
   })}</div>
   <div className="rv-scenes">{direction.scenes.map((scene,i)=>{
    const group=shots.filter(s=>s.shot.sceneId===scene.id);
    if(!group.length)return null;
    const start=group[0].item.startFrame,end=group[group.length-1].item;
    return <button key={scene.id} title={scene.title} style={span(start,end.startFrame+end.durationFrames-start)} onClick={()=>seek(start)}>{i+1} · {scene.title}</button>;
   })}</div>
   <div className="rv-film" style={{height:zoom?String(56.25/items.length)+"cqw":"62px"}}>{shots.map(({item,shot},i)=>{
    const transition=timeline?.transitions.find(t=>t.fromItemId===item.id)?.type;
    const label=shot.title+' · '+formatStoryDuration(item.durationFrames,rate)+(transition?' · '+transition:'');
    return <button key={shot.id} aria-label={label} title={label} aria-current={i===active} style={span(item.startFrame,item.durationFrames)} onClick={()=>seek(item.startFrame)}>
     <ShotFrame player={player} id={item.id} prepared={prepared}/>
     <span>{formatStoryDuration(item.durationFrames,rate)}</span>{transition&&transition!=='cut'&&<b>⋈</b>}
    </button>;
   })}</div>
   {audio&&timeline?.tracks.map(track=><div className="rv-lane" key={track.id}>{track.items.map(item=>{
    const role=item.audio?.role,asset=timeline.assets.find(a=>a.id===item.assetId);
    if(!role||!asset||asset.mediaType==='image')return null;
    const Icon=item.audio?.muted?VolumeX:role==='music'?Music2:role==='ambience'?Wind:role==='native'?Volume2:role==='dialogue'?MessagesSquare:role==='narration'?Mic:AudioLines;
    return <button key={item.id} aria-label={role+' · '+formatStoryDuration(item.durationFrames,rate)+(item.audio?.muted?' · muted':'')} data-muted={!!item.audio?.muted} style={span(item.startFrame,item.durationFrames)} data-role={role} aria-current={item.id==="sound-"+selected} title={role+' · '+formatStoryDuration(item.durationFrames,rate)} onClick={()=>{if(item.id.startsWith("sound-"))select(item.id.slice(6));seek(item.startFrame);}}>
     {role!=='native'&&<Wave id={asset.source.id} start={ms(item.sourceInFrame??0)} duration={ms(item.durationFrames)} map={waveMap(item.startFrame,item.durationFrames)}/>}
     <span><Icon/><b>{role==='native'?'Source':role}</b></span>
    </button>;
   })}</div>)}
   <div className="rv-cursor" style={{left:position(frame)*100+'%'}}/>
  </div></div>
 </section>;
}
