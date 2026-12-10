import {useEffect,useRef,useState} from 'react';
import {Film} from 'lucide-react';
import {contentApi} from '@/services/apiClient';
import type {StoryAnimationProgress,StoryProductionWorkspace,StoryProducedShot} from '@/lib/storyCore/contracts/production';

export type AnimationProgressDisplay=StoryAnimationProgress&{connectionInterrupted?:boolean};
const terminal=(value:StoryAnimationProgress)=>['completed','failed','review-required'].includes(value.phase);
export function animationProgressNeedsPolling(board:StoryProductionWorkspace,directionId:string,busy:boolean,snapshot?:{directionId:string;workspaceVersion:number;items:StoryAnimationProgress[]}):boolean{
 return busy||board.shots.some(row=>row.directionId===directionId&&row.animationRequest&&row.animationRequest.status!=='completed')||
  !!snapshot&&snapshot.directionId===directionId&&snapshot.workspaceVersion>=board.version&&(snapshot.workspaceVersion>board.version||snapshot.items.some(item=>!terminal(item)));
}
export function animationProgressForDisplay(value:StoryAnimationProgress,row:StoryProducedShot|undefined,deliveryFailed=false):AnimationProgressDisplay|undefined{
 if(row?.animationRequest&&row.animationRequest.id!==value.requestId)return undefined;
 if(row?.animation&&row.animationRequest?.status==='completed')return {...value,phase:'completed',percent:100};
 if(row?.animationRequest?.status==='review-required')return {...value,phase:'review-required',percent:null};
 return deliveryFailed&&!terminal(value)?{...value,percent:null,connectionInterrupted:true}:value;
}

export const animationProgressLabel:Record<StoryAnimationProgress['phase'],string>={preparing:'Preparing animation',queued:'Queued',generating:'Generating animation',baking:'Rendering animation',saving:'Saving animation',completed:'Animation ready',failed:'Animation failed','review-required':'Check saved request'};
const compactProgressLabel:Record<StoryAnimationProgress['phase'],string>={preparing:'Preparing',queued:'Queued',generating:'Generating',baking:'Rendering',saving:'Saving',completed:'Ready',failed:'Failed','review-required':'Check request'};
export function useAnimationBakingProgress(board:StoryProductionWorkspace,directionId:string,busy:boolean,onWorkspaceChange?:(board:StoryProductionWorkspace)=>void){
 const [saved,setSaved]=useState<{directionId:string;workspaceVersion:number;items:StoryAnimationProgress[]}>();
 const [failedDirection,setFailedDirection]=useState<string>();
 const change=useRef(onWorkspaceChange);change.current=onWorkspaceChange;
 const hasRequests=board.shots.some(row=>row.directionId===directionId&&row.animationRequest);
 const snapshot=saved?.directionId===directionId&&saved.workspaceVersion>=board.version?saved:undefined;
 const shouldPoll=animationProgressNeedsPolling(board,directionId,busy,snapshot),shouldRead=hasRequests||shouldPoll;
 useEffect(()=>{
  if(!shouldRead)return;
  let alive=true,checking=false;
  const read=async()=>{if(checking||document.hidden)return;checking=true;try{const result=await contentApi.storyDirector.productionAnimationProgress(board.master.id,directionId);if(alive&&result.directionId===directionId&&result.workspaceVersion>=board.version&&Array.isArray(result.items)){
   setSaved({directionId,workspaceVersion:result.workspaceVersion,items:result.items});setFailedDirection(undefined);
   if(result.workspaceVersion>board.version&&change.current){const fresh=await contentApi.storyDirector.productionGet(board.master.id);if(alive&&fresh&&fresh.id===board.id&&fresh.version>=result.workspaceVersion)change.current(fresh);}
  }}catch{if(alive)setFailedDirection(directionId);}finally{checking=false;}};
  void read();const timer=shouldPoll?setInterval(()=>void read(),2000):undefined;
  return()=>{alive=false;if(timer)clearInterval(timer);};
 },[board.id,board.master.id,board.version,directionId,shouldRead,shouldPoll]);
 const items=snapshot?.items??board.shots.filter(row=>row.directionId===directionId&&row.animationRequest).map(row=>({shotId:row.shotId,requestId:row.animationRequest!.id,phase:'preparing' as const,percent:null}));
 const projected=items.map(item=>animationProgressForDisplay(item,board.shots.find(row=>row.directionId===directionId&&row.shotId===item.shotId),failedDirection===directionId)).filter((value):value is AnimationProgressDisplay=>!!value);
 return new Map(projected.map(item=>[item.shotId,item]));
}

export function AnimationBakingProgress({value,compact=false}:{value:AnimationProgressDisplay;compact?:boolean}){
 if(value.phase==='completed')return null;
 if(value.connectionInterrupted)return <div className={'pw-baking-progress'+(compact?' is-compact':'')} data-phase="connection-interrupted" data-active={false} role="status"><span>{!compact&&<Film size={12}/>}Connection interrupted</span><small>Checking saved animation status</small></div>;
 const determinate=value.percent!==null,active=!['completed','failed','review-required'].includes(value.phase);
 const providerWaiting=value.phase==='generating'&&!determinate;
 const progressText=providerWaiting?'Generating animation. The video provider does not report a generation percentage.':animationProgressLabel[value.phase];
 return <div className={'pw-baking-progress'+(compact?' is-compact':'')} data-phase={value.phase} data-active={active}>
  <span title={progressText}>{!compact&&<Film size={12}/>}<span>{compact?compactProgressLabel[value.phase]:animationProgressLabel[value.phase]}</span></span>{determinate&&<b>{value.percent}%</b>}
  <div role="progressbar" aria-label={animationProgressLabel[value.phase]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value.percent??undefined} aria-valuetext={determinate?value.percent+'%':progressText}><i style={determinate?{width:value.percent+'%'}:undefined}/></div>
  {providerWaiting&&!compact&&<small className="pw-provider-progress-note">Live provider status · a generation percentage is unavailable.</small>}
 </div>;
}
