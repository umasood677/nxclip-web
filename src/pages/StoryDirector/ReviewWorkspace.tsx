import {ReviewToolbar} from "./ReviewToolbar";
import {useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';

import {RefreshCw,Repeat,RotateCcw} from 'lucide-react';
import {ReviewInspector} from './ReviewInspector';
import {ReviewSequence} from './ReviewSequence';
import {ReviewDelivery} from './ReviewDelivery';
import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {formatStoryClock,formatStoryDuration} from '@/lib/storyCore/contracts/timing';

import {StoryEngineNotice} from './StoryEngineNotice';
import {CinemaTransport} from './CinemaTransport';

import {useProductionPreview} from './useProductionPreview';
import './reviewWorkspace.css';
import './reviewFinishing.css';

export type ReviewProps={
 direction:MasterStoryDraft;
 board:StoryProductionWorkspace;
 directionSelector:ReactNode;
 busy:boolean;
 onBoard:(board:StoryProductionWorkspace)=>void;
 backToProduction:(id?:string)=>void;
 reloadReview:()=>void;
 handoff:()=>Promise<void>;
};

export function reviewShots(direction:MasterStoryDraft,board:StoryProductionWorkspace){
 return direction.timeline.tracks[0].items.map(item=>{
  const id=item.binding.shot.id;
  const shot=direction.shots.find(value=>value.id===id)!;
  const row=board.shots.find(value=>value.directionId===direction.id&&value.shotId===id);
  const approved=!!row?.animation&&!!row.animationApproval;
  return {item,shot,row,approved,label:approved?'Approved':row?.animation?'Needs approval':'Needs animation'};
 });
}

export function ReviewWorkspace(props:ReviewProps){
 const {direction,board,reloadReview,directionSelector}=props;
 const current=useMemo(()=>board.directions.some(ref=>ref.id===direction.id&&ref.contentHash===storyFingerprint(direction)),[direction,board]);
 if(!current)return <><div className="rv-actions">{directionSelector}<button onClick={reloadReview}>Refresh production</button></div>
  <StoryEngineNotice>The saved direction and production versions differ. Refresh before reviewing this cut.</StoryEngineNotice></>;
 return <ReviewCut {...props}/>;
}


function ReviewCut(props:ReviewProps){
 const {direction,board,busy,directionSelector,reloadReview}=props;
 const [collapsed,collapse]=useState(false),[gain,setGain]=useState(1),[loop,setLoop]=useState(false);
 const [muted,setMuted]=useState(false),[full,setFull]=useState(false);
 const toolbar=useContext(ReviewToolbar);
 const monitor=useRef<HTMLDivElement>(null),host=useRef<HTMLDivElement>(null);
 const {timeline,state,session,ready,retry}=useProductionPreview(direction,board,host,host,false,muted,()=>{});
 const shots=useMemo(()=>reviewShots(direction,board),[direction,board]);
 const {frameRate:rate,durationFrames:total,width,height}=direction.timeline.output;
 const index=shots.findIndex(({item})=>state.frame<item.startFrame+item.durationFrames);
 const active=index<0?shots.length-1:index;
 const time=(frame:number)=>formatStoryClock(frame,rate);
 const [selected,select]=useState('');
 const stopSolo=()=>monitor.current?.closest('.rv-cut')?.querySelectorAll<HTMLAudioElement>('.rv-panel audio').forEach(el=>el.pause());
 useEffect(()=>{
  if(import.meta.env.DEV&&location.hostname==='localhost'&&new URLSearchParams(location.search).has('reviewStats'))
   console.debug('Review',session.current?.playbackStats());
 },[state.phase]);
 const seek=(frame:number)=>{stopSolo();if(state.phase!=='failed')void session.current?.seek(frame);};
 const pause=()=>session.current?.pause();
 const blocked=!ready||shots.some(row=>!row.approved);
 const key='review:'+board.ownerId+':'+direction.id;
 const restored=useRef(false);
 useEffect(()=>{
  if(!ready)return;
  if(!restored.current){
   restored.current=true;
   try{const saved=Number(sessionStorage.getItem(key));if(saved>0&&saved<total)seek(saved);}catch{}
  }else if(loop&&state.frame>=total&&state.phase==='paused')session.current?.toggle();
 },[ready,state.phase,state.frame>=total,loop]);
 useEffect(()=>{session.current?.setMonitorGain(gain);},[gain,session]);
 useEffect(()=>{
  const change=()=>setFull(document.fullscreenElement===monitor.current);
  document.addEventListener('fullscreenchange',change);
  return ()=>document.removeEventListener('fullscreenchange',change);
 },[]);
 const backToProduction=(id?:string)=>{
  const target=id&&id!==shots[active].shot.id?shots.find(s=>s.shot.id===id)?.item.startFrame:state.frame;
  try{sessionStorage.setItem(key,String(Math.floor(target??0)));}catch{}
  props.backToProduction(id);
 };
 return <div className="rv-cut">
  <ReviewDelivery {...props} backToProduction={backToProduction} pause={pause} blocked={!!blocked} toolbar={toolbar} collapsed={collapsed} collapse={()=>collapse(!collapsed)}/>
  <div className="rv-layout" data-wide={collapsed}>
   <div style={{minWidth:0}}>
   <div className="rv-player" ref={monitor}>
    <div className="rv-source">{directionSelector}<span>{formatStoryDuration(total,rate)} · {direction.timeline.output.aspectRatio}</span>
     <button aria-label="Refresh saved production" title="Refresh saved production" disabled={busy} onClick={reloadReview}><RefreshCw/></button>
    </div>
    <div className="rv-screen" style={{'--cut-ratio':width/height} as React.CSSProperties}>
     <div className="pw-prepared-host" ref={host}/>
     {state.phase==='preparing'&&<span role="status">Preparing preview…</span>}
     {state.phase==='failed'&&<div className="rv-error"><StoryEngineNotice>{state.error||'Preview unavailable.'}</StoryEngineNotice><button onClick={retry}>Retry preview</button></div>}
    </div>
    <CinemaTransport scene={direction.scenes.find(s=>s.id===shots[active].shot.sceneId)?.title} items={direction.timeline.tracks[0].items} index={active} title={shots[active].shot.title}
     frame={Math.floor(state.frame)} total={total} time={time} playing={state.phase==='playing'} muted={muted} fullscreen={full}
     status={state.phase==='playing'?state.buffering?'Buffering':'Playing':state.phase==='ready'?'Ready to screen':state.phase==='paused'?'Paused':state.phase==='failed'?'Playback unavailable':'Preparing preview'} canPlay={ready} busy={busy} pending={false}
     volumeControl={<input className="rv-volume" aria-label="Monitor volume" type="range" min={0} max={100} value={gain*100} onChange={e=>setGain(+e.target.value/100)}/>}
     monitorControls={<><button aria-label="Restart story" disabled={!ready} onClick={()=>{stopSolo();void session.current?.seek(0).then(()=>session.current?.play());}}><RotateCcw/></button>
     <button aria-label="Loop story" aria-pressed={loop} onClick={()=>setLoop(!loop)}><Repeat/></button></>}
     seek={seek} toggle={()=>{stopSolo();session.current?.toggle();}} toggleMute={()=>setMuted(value=>!value)}
     toggleFullscreen={()=>{if(full)void document.exitFullscreen();else void monitor.current?.requestFullscreen();}}/>
   </div>

   <ReviewSequence selected={selected} select={select} player={session.current} prepared={state.prepared} direction={direction} shots={shots} active={active} timeline={timeline} frame={state.frame} seek={seek}/>
   </div>
   {!collapsed&&<ReviewInspector {...props} selected={selected} select={select} source={session.current?.sourceInfo(shots[active].item.id)} playing={state.phase==="playing"} backToProduction={backToProduction} shots={shots} active={active} ready={ready} seek={seek} pause={pause}/>}
  </div>
 </div>;
}


