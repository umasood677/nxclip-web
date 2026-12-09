import {useEffect,useState} from 'react';
import {Film} from 'lucide-react';
import {contentApi} from '@/services/apiClient';
import type {StoryAnimationProgress,StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

export const animationProgressLabel:Record<StoryAnimationProgress['phase'],string>={preparing:'Preparing animation',queued:'Queued',generating:'Generating motion',baking:'Baking animation',saving:'Saving animation',completed:'Animation ready',failed:'Animation failed','review-required':'Check saved request'};
export function useAnimationBakingProgress(board:StoryProductionWorkspace,directionId:string,busy:boolean){
 const [saved,setSaved]=useState<{directionId:string;workspaceVersion:number;items:StoryAnimationProgress[]}>();
 const pending=board.shots.some(row=>row.directionId===directionId&&row.animationRequest&&row.animationRequest.status!=='completed'),hasRequests=board.shots.some(row=>row.directionId===directionId&&row.animationRequest);
 useEffect(()=>{
  if(!hasRequests&&!busy)return;
  let alive=true,checking=false;
  const read=async()=>{if(checking||document.hidden)return;checking=true;try{const result=await contentApi.storyDirector.productionAnimationProgress(board.master.id,directionId);if(alive&&result.directionId===directionId&&result.workspaceVersion>=board.version&&Array.isArray(result.items))setSaved({directionId,workspaceVersion:result.workspaceVersion,items:result.items});}catch{/* A delivery failure never starts or retries a render. */}finally{checking=false;}};
  void read();const timer=pending||busy?setInterval(()=>void read(),2000):undefined;
  return()=>{alive=false;if(timer)clearInterval(timer);};
 },[board.master.id,board.version,directionId,hasRequests,pending,busy]);
 return new Map((saved?.directionId===directionId&&saved.workspaceVersion>=board.version?saved.items:[]).map(item=>[item.shotId,item]));
}

export function AnimationBakingProgress({value,compact=false}:{value:StoryAnimationProgress;compact?:boolean}){
 const determinate=value.percent!==null,active=!['completed','failed','review-required'].includes(value.phase);
 return <div className={'pw-baking-progress'+(compact?' is-compact':'')} data-phase={value.phase} data-active={active}>
  <span><Film size={compact?10:12}/>{animationProgressLabel[value.phase]}</span><b>{determinate?value.percent+'%':active?'Processing':'Needs review'}</b>
  <div role="progressbar" aria-label={animationProgressLabel[value.phase]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value.percent??undefined} aria-valuetext={determinate?value.percent+'%':animationProgressLabel[value.phase]}><i style={determinate?{width:value.percent+'%'}:undefined}/></div>
 </div>;
}
