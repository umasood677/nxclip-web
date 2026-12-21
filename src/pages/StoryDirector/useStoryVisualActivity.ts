import {useCallback,useEffect,useRef,useState} from 'react';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {restoreActivityReceipt,type VisualActivityReceipt,type PreviewDelivery} from './storyVisualActivity';

export function useStoryVisualActivity(ownerId:string|undefined,masterId:string){
 const storageKey=`nxclip.story-visual-activity.v1.${ownerId??'loading'}.${masterId}`;
 const [receipt,setReceipt]=useState<VisualActivityReceipt>(),[running,setRunning]=useState(false),[phase,setPhase]=useState<'authorizing'|'resuming'|'generating'>('authorizing'),[provider,setProvider]=useState<Record<string,string>>({}),[delivery,setDelivery]=useState<Record<string,PreviewDelivery>>({}),[attempts,setAttempts]=useState<Record<string,number>>({});
 const receiptRef=useRef(receipt),runningRef=useRef(false),epochs=useRef<Record<string,number>>({});
 useEffect(()=>{try{const saved=restoreActivityReceipt(JSON.parse(sessionStorage.getItem(storageKey)??'null'),ownerId,masterId);if(saved){receiptRef.current=saved;setReceipt(saved);}}catch{/* A damaged presentation receipt never authorizes execution. */}},[storageKey,ownerId,masterId]);
 const retain=useCallback((next:VisualActivityReceipt)=>{receiptRef.current=next;setReceipt(next);try{sessionStorage.setItem(storageKey,JSON.stringify(next));}catch{/* Backend request identities remain authoritative if UI storage is unavailable. */}},[storageKey]);
 const start=(next:VisualActivityReceipt,phase:'authorizing'|'resuming'='authorizing')=>{if(runningRef.current)return false;runningRef.current=true;setPhase(phase);setRunning(true);retain(next);return true;};
 const authorized=()=>setPhase('generating');
 const submitted=(id:string)=>{const current=receiptRef.current;if(current)retain({...current,items:current.items.map(item=>item.requestId===id?{...item,submitted:true}:item)});};
 const released=(id:string)=>{const current=receiptRef.current;if(current)retain({...current,items:current.items.map(item=>item.requestId===id?{...item,submitted:false}:item)});setProvider(previous=>({...previous,[id]:'released'}));};
 const finish=()=>{runningRef.current=false;setRunning(false);};
 const observe=useCallback((key:string,state:PreviewDelivery,attempt:number)=>{if((epochs.current[key]??0)!==attempt)return;setDelivery(previous=>previous[key]===state||previous[key]==='error'&&state==='ready'?previous:{...previous,[key]:state});},[]);
 const retryPreview=useCallback((key:string)=>{const attempt=(epochs.current[key]??0)+1;epochs.current[key]=attempt;setAttempts(previous=>({...previous,[key]:attempt}));setDelivery(previous=>({...previous,[key]:'loading'}));},[]);
 const observeProvider=useCallback((id:string,status:string)=>setProvider(previous=>previous[id]===status?previous:{...previous,[id]:status}),[]);
 const reconcileReceipt=(board:StoryProductionWorkspace)=>{const current=receiptRef.current;if(!current)return;const items=current.items.map(item=>({...item,submitted:item.submitted||board.shots.some(row=>row.directionId===current.directionId&&row.shotId===item.shotId&&row.imageRequest?.id===item.requestId)}));if(items.some((item,index)=>item.submitted!==current.items[index].submitted))retain({...current,items});};
 return {retain,receipt,receiptRef,running,runningRef,phase,authorized,provider,delivery,attempts,observe,retryPreview,start,submitted,released,finish,observeProvider,reconcileReceipt};
}
export type StoryVisualActivity=ReturnType<typeof useStoryVisualActivity>;
