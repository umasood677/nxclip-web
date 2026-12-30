import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Download,PanelRight,Scissors} from 'lucide-react';
import {contentApi} from '@/services/apiClient';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import {clipOutputDimensions,isClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
import {formatStoryDuration} from '@/lib/storyCore/contracts/timing';
import {StoryEngineNotice} from './StoryEngineNotice';
import type {ReviewProps} from './ReviewWorkspace';

type Status={policy?:{plan:string;maxSources:number;watermark:boolean};version:number;cut?:{version:number;approvalId:string};stale:boolean;exports:Array<{version:number;approvalId:string;contentId:string;status:string;retryable:boolean}>};
const api=contentApi.storyDirector;
const active=(value:string)=>['queued','processing','rendering','pending'].includes(value);
export function ReviewDelivery({direction,board,busy,handoff,onBoard,toolbar,blocked,collapsed,collapse,pause}:ReviewProps&{blocked:boolean;toolbar:HTMLElement|null;collapsed:boolean;collapse:()=>void;pause:()=>void}){
 const [status,setStatus]=useState<Status>(),[error,setError]=useState(''),[action,setAction]=useState(''),[panel,setPanel]=useState(''),[retry,setRetry]=useState(0);
 const confirmRow=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(panel&&confirmRow.current&&confirmRow.current.getBoundingClientRect().top<90)confirmRow.current.scrollIntoView({block:'start'});},[panel]);
 const lock=useRef(false);
 const body=useMemo(()=>({directionId:direction.id,expectedVersion:board.version}),[direction.id,board.version]);
 const id=board.master.id;
 useEffect(()=>{
  let alive=true,timer:ReturnType<typeof setTimeout>;
  const load=async()=>{
   try{
    const next=await api.productionCommand<Status>(id,'review/status',body);
    if(!alive)return;
    setStatus(next);
    if(next.version!==board.version)setError('Production changed. Refresh the saved cut.');
    else if(next.exports.some(row=>active(row.status)))timer=setTimeout(load,4000);
   }catch{if(alive)setError('Delivery status unavailable. Refresh to check the saved production.');}
  };
  setStatus(undefined);setError('');void load();
  return ()=>{alive=false;clearTimeout(timer);};
 },[id,body,retry,board.version]);
 const fresh=status?.version===board.version,cut=fresh?status.cut:undefined;
 const receipt=status?.exports.find(value=>value.approvalId===cut?.approvalId);
 const execute=async(kind:'approve'|'export')=>{
  if(lock.current||!fresh||blocked)return;
  lock.current=true;pause();setAction(kind);setError('');
  try{
   if(kind==='approve')onBoard(await api.productionCommand(id,'review/approve',body));
   else{
    const result=await api.productionCommand<Status>(id,'review/export',{...body,approvalId:cut?.approvalId});
    const latest=await api.productionGet(id);if(latest)onBoard(latest);setStatus(result);setRetry(n=>n+1);
   }
   setPanel('');
  }catch(e){
   const message=(e as {message?:string}).message??'';
   setError(/^[a-z ,.’'-]{5,145}$/i.test(message)?message:'Check the saved production and refresh before trying again.');
  }finally{setAction('');lock.current=false;}
 };
 const output=direction.timeline.output,aspect=output.aspectRatio;
 const size=isClipOutputAspect(aspect)?clipOutputDimensions(aspect):null;
 const disabled=busy||!!action,rendering=receipt&&active(receipt.status);
 return <>
 {toolbar&&createPortal(<div className="rv-actions" role="group" aria-label="Production review" title={cut?'Approved cut v'+cut.version:'Production revision '+board.version}>
   <button title="Open in Clip Editor" aria-label="Open in Clip Editor" disabled={disabled||blocked} onClick={()=>{pause();void handoff();}}><Scissors/><span>Clip Editor</span></button>
   {cut?<button className="rv-open" title="Export Story" aria-label={rendering?'Rendering':receipt?.status==='completed'?'View export':'Export Story'} disabled={disabled||blocked||!size} onClick={()=>setPanel('export')}><Download/>{rendering?'Rendering…':receipt?.status==='completed'?'View export':'Export'}</button>:
    <button title={status?.stale?"Approve updated production":"Approve Production"} aria-label="Approve Production" className="rv-open" disabled={disabled||blocked||!fresh} onClick={()=>{pause();setPanel('approve');}}><Check/>{fresh?"Approve cut":"Checking…"}</button>}
   <button title={collapsed?'Show inspector':'Hide inspector'} aria-label="Toggle inspector" aria-expanded={!collapsed} onClick={collapse}><PanelRight/></button>
 </div>,toolbar)}
 {error&&<StoryEngineNotice>{error} <button onClick={()=>setRetry(n=>n+1)}>Check status</button></StoryEngineNotice>}
 {panel==='approve'&&!cut&&<div ref={confirmRow} className="rv-confirm">Check character continuity, pacing, transitions and sound balance. Approve production revision {board.version}? Export is separate.
  <button disabled={disabled||blocked||!fresh} onClick={()=>void execute('approve')}>{action?'Checking media…':'Confirm approval'}</button><button onClick={()=>setPanel('')}>Cancel</button></div>}
 {panel==='export'&&cut&&<div ref={confirmRow} className="rv-confirm">
  <span>{direction.title} · Final · MP4 · {size?.width} × {size?.height} · {aspect} · {output.frameRate.numerator/output.frameRate.denominator} fps · {formatStoryDuration(output.durationFrames,output.frameRate)}<br/>Approved v{cut.version} · {status?.policy?[status.policy.plan,status.policy.maxSources+' source limit',status.policy.watermark?'Watermarked':'No watermark'].join(' · '):'Checking plan…'} · No AI generation</span>
  {receipt?.status!=='completed'&&<button disabled={disabled||blocked||rendering||!status?.policy||!!receipt&&!receipt.retryable} onClick={()=>void execute('export')}>{action?'Preparing…':rendering?'Rendering…':receipt&&!receipt.retryable?'Check export history':receipt?'Retry export':'Export Video'}</button>}
  <button onClick={()=>setPanel('')}>Close</button>
 </div>}
 {!!status?.exports.length&&<details className="rv-history" open={panel==='export'||!!rendering}><summary>Export history · {status.exports.length}</summary>
 {status.exports.map(row=>{
  const url=buildGatewayProxyUrl('/content/'+row.contentId+'/media?variant=render');
  return <div key={row.contentId}>Production v{row.version} · {row.status==='completed'?'Completed':active(row.status)?'Rendering':row.status==='failed'?'Failed':'Waiting for dispatch'}
   {row.status==='completed'&&<><video onPlay={pause} controls preload="none" src={url}/><a download={direction.title+'.mp4'} href={url}>Download Video</a><a href="/my-content">Content Library</a></>}
  </div>;
 })}</details>}
 </>;
}
