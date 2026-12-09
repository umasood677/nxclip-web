import {transitionOptions,type TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {buildGatewayProxyUrl} from '@/lib/authenticatedMediaUrl';
import {createTransitionCanvas} from '../ClipEditor/transitionCanvas';

/** One retained Clip Editor renderer; Storyboard lends already decoded, authenticated stills. */
export function StoryVisualTransition({fromId,toId,fromImage,toImage,type,progress,aspect,options={},visible=true}:{visible?:boolean;options?:TransitionOptions;fromId?:string;toId?:string;fromImage?:HTMLImageElement;toImage?:HTMLImageElement;type:string;progress:number;aspect:number}){
 const canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<ReturnType<typeof createTransitionCanvas>|null>(null),[ready,setReady]=useState(false),[loaded,setLoaded]=useState<{key:string;from:HTMLImageElement;to:HTMLImageElement}>();
 const sourceKey=JSON.stringify([fromId,toId]),optionsKey=JSON.stringify(transitionOptions(options));
 // Compatibility for the older production preview; Storyboard never issues a second image request here.
 useEffect(()=>{if(!fromId||!toId)return;let alive=true;const load=(id:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=buildGatewayProxyUrl(`/content/${encodeURIComponent(id)}/media`);});void Promise.all([load(fromId),load(toId)]).then(([from,to])=>{if(alive)setLoaded({key:sourceKey,from,to});}).catch(()=>{});return()=>{alive=false;};},[sourceKey]);
 const from=fromImage??(loaded?.key===sourceKey?loaded.from:undefined),to=toImage??(loaded?.key===sourceKey?loaded.to:undefined);
 useLayoutEffect(()=>{
  if(!canvas.current||!from||!to){setReady(false);return;}
  try{const node=canvas.current,width=640,height=Math.round(width/aspect);if(node.width!==width||node.height!==height){node.width=width;node.height=height;}renderer.current??=createTransitionCanvas(node);renderer.current.draw(from,to,progress,type,transitionOptions(options));setReady(true);}catch{setReady(false);}
 },[from,to,type,progress,aspect,optionsKey]);
 useEffect(()=>()=>{renderer.current?.dispose();renderer.current=null;},[]);
 return <canvas ref={canvas} aria-hidden="true" data-transition={type} data-progress={progress} data-ready={ready} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:2,opacity:ready&&visible?1:0}}/>;
}
