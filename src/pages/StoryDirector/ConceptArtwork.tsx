import {useState,type SyntheticEvent,type CSSProperties} from 'react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
type Crop={top:number;bottom:number};
/** Preview-only viewport correction. Original bytes, storage hashes and approvals never change. */
export function ConceptArtwork({id,title,full=false,original=false}:{id:string;title:string;full?:boolean;original?:boolean}){
 const [ratio,setRatio]=useState(9/16);
 const [crop,setCrop]=useState<Crop>({top:0,bottom:0});
 const loaded=(event:SyntheticEvent<HTMLImageElement>)=>{const img=event.currentTarget;setRatio(img.naturalWidth/img.naturalHeight);setCrop({top:0,bottom:0});try{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=Math.min(512,img.naturalHeight);const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;context.drawImage(img,0,0,canvas.width,canvas.height);const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;const black=(row:number)=>{let dark=0;for(let x=0;x<64;x++){const i=(row*64+x)*4;if(pixels[i]<15&&pixels[i+1]<15&&pixels[i+2]<15)dark++;}return dark>=63;};let top=0,bottom=0;const limit=Math.floor(canvas.height*.18);while(top<limit&&black(top))top++;while(bottom<limit&&black(canvas.height-bottom-1))bottom++;if(top>=limit||bottom>=limit)return;setCrop({top:top>2?top/canvas.height:0,bottom:bottom>2?bottom/canvas.height:0});}catch{/* Cross-origin or unreadable pixels keep the original viewport. */}};
 const shown=original?{top:0,bottom:0}:crop,fraction=1-shown.top-shown.bottom;
 const style={'--artwork-display-ratio':ratio/fraction,'--artwork-image-height':`${100/fraction}%`,'--artwork-image-top':`${-shown.top/fraction*100}%`} as CSSProperties;
 return <div data-artwork-id={id} className={`sd-concept-viewport${full?' is-full':''}`} style={style}><AuthenticatedImage src={`/content/${id}/media`} alt={title} disableRemoteFallback priority={full} onLoad={loaded} wrapperClassName="absolute inset-0" className="sd-concept-viewport-image"/></div>;
}
