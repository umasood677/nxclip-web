import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {PreparedTimeline,type PreviewState} from '@/lib/preparedTimeline';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {productionPreviewTimeline} from './productionPreviewTimeline';

export function useProductionPreview(direction:MasterStoryDraft,board:StoryProductionWorkspace,inline:RefObject<HTMLDivElement|null>,expandedHost:RefObject<HTMLDivElement|null>,expanded:boolean,muted:boolean,onClock:(frame:number,playing:boolean)=>void){
 const session=useRef<PreparedTimeline|null>(null),latest=useRef(onClock);latest.current=onClock;
 const [state,setState]=useState<PreviewState>({phase:'preparing',prepared:0,total:0,frame:0}),[retry,setRetry]=useState(0);
 const {timeline,serialized,error}=useMemo(()=>{try{const timeline=productionPreviewTimeline(direction,board);return {timeline,serialized:JSON.stringify(timeline),error:''};}catch(reason){return {timeline:undefined,serialized:'',error:reason instanceof Error?reason.message:'Preview timeline is unavailable.'};}},[direction,board]);
 useEffect(()=>{
  const player=new PreparedTimeline(asset=>buildGatewayProxyUrl(`/content/${encodeURIComponent(asset.source.id)}/media${asset.mediaType==='video'?'?variant=render':''}`),value=>{setState(value);latest.current(value.frame,value.phase==='playing');});session.current=player;
  const visibility=()=>{if(document.hidden)player.pause();};document.addEventListener('visibilitychange',visibility);
  return()=>{document.removeEventListener('visibilitychange',visibility);player.dispose();session.current=null;};
 },[direction.ownerId,direction.id]);
 useEffect(()=>{if(error){session.current?.pause();setState({phase:'failed',prepared:0,total:0,frame:0,error});return;}if(session.current)void session.current.prepare(JSON.parse(serialized));},[serialized,error,retry,direction.id]);
 useLayoutEffect(()=>{const player=session.current,host=expanded?expandedHost.current:inline.current;if(player&&host)player.mount(host);},[expanded,state.phase,inline,expandedHost]);
 useEffect(()=>{session.current?.setMuted(muted);},[muted,state.phase]);
 const attachExpanded=useCallback((host:HTMLDivElement|null)=>{expandedHost.current=host;if(host)session.current?.mount(host);},[expandedHost]);
 return {timeline,state,session,attachExpanded,retry:()=>setRetry(value=>value+1),ready:['ready','paused','playing'].includes(state.phase)};
}
