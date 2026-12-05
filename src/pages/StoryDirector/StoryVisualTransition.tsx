import {transitionOptions,type TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import {useEffect,useRef,useState} from 'react';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import {createTransitionCanvas} from '../ClipEditor/transitionCanvas';

/** Same transition kernel as Clip Editor/export; references are authenticated owned media only. */
export function StoryVisualTransition({fromId,toId,type,progress,aspect,options={}}:{options?:TransitionOptions;fromId:string;toId:string;type:string;progress:number;aspect:number}){
  const optionsKey=JSON.stringify(transitionOptions(options)),settings=useRef(options);settings.current=transitionOptions(options);
  const canvas=useRef<HTMLCanvasElement>(null),current=useRef(progress),[ready,setReady]=useState(false);
  const pictures=useRef<{from:HTMLImageElement;to:HTMLImageElement;renderer:ReturnType<typeof createTransitionCanvas>}|null>(null);current.current=progress;
  useEffect(()=>{let alive=true;const node=canvas.current;if(!node)return;setReady(false);let renderer:ReturnType<typeof createTransitionCanvas>|undefined;
    const load=(id:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=buildGatewayProxyUrl(`/content/${encodeURIComponent(id)}/media`);});
    void Promise.all([load(fromId),load(toId)]).then(([from,to])=>{if(!alive)return;try{node.width=640;node.height=Math.round(640/aspect);renderer=createTransitionCanvas(node);pictures.current={from,to,renderer};renderer.draw(from,to,current.current,type,settings.current);setReady(true);}catch{pictures.current=null;}}).catch(()=>{});
    return()=>{alive=false;pictures.current=null;renderer?.dispose();};
  },[fromId,toId,type,aspect,optionsKey]);
  useEffect(()=>{const value=pictures.current;if(value){try{value.renderer.draw(value.from,value.to,progress,type,settings.current);}catch{setReady(false);}}},[progress,type,optionsKey]);
  return <canvas ref={canvas} aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:2,opacity:ready?1:0}}/>;
}
