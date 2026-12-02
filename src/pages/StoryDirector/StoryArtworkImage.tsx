import {useEffect,useRef} from 'react';
import {AuthenticatedImage,type AuthenticatedImageProps} from '@/components/AuthenticatedImage';

/** Detect only nearly uniform black edge rows; ordinary dark artwork remains intact. */
export function artworkContentRows(data:Uint8ClampedArray,width:number,height:number){
 const black=(row:number)=>{let count=0;for(let x=0;x<width;x++){const i=(row*width+x)*4;if(data[i]<15&&data[i+1]<15&&data[i+2]<15&&data[i+3]>250)count++;}return count/width>=.99;};
 const limit=Math.floor(height*.22);let top=0,bottom=0;
 while(top<limit&&black(top))top++;
 while(bottom<limit&&black(height-1-bottom))bottom++;
 // A wholly black image or broad dark scene is not a letterboxed image.
 if(top===limit||bottom===limit)return {top:0,bottom:0};
 return {top:top>=2?top:0,bottom:bottom>=2?bottom:0};
}

/** Presentation-only trimming. Keeps stored images and authenticated media access unchanged. */
export function StoryArtworkImage(props:AuthenticatedImageProps){
 const observer=useRef<ResizeObserver|null>(null);
 useEffect(()=>()=>observer.current?.disconnect(),[props.src]);
 const onLoad:NonNullable<AuthenticatedImageProps['onLoad']>=event=>{
  props.onLoad?.(event);const image=event.currentTarget;
  observer.current?.disconnect();image.style.scale='1';image.style.translate='0 0';
  if(!image.naturalWidth||!image.naturalHeight||!image.parentElement)return;
  try{
   const canvas=document.createElement('canvas');canvas.width=128;canvas.height=192;
   const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return;
   context.drawImage(image,0,0,128,192);
   const rows=artworkContentRows(context.getImageData(0,0,128,192).data,128,192);
   if(!rows.top&&!rows.bottom)return;
   const top=rows.top/192*image.naturalHeight,bottom=rows.bottom/192*image.naturalHeight;
   const update=()=>{
    const parent=image.parentElement;if(!parent)return;
    const {width,height}=parent.getBoundingClientRect();if(!width||!height)return;
    const base=Math.max(width/image.naturalWidth,height/image.naturalHeight);
    const cropped=Math.max(width/image.naturalWidth,height/(image.naturalHeight-top-bottom));
    image.style.scale=String(cropped/base);
    image.style.translate=`0 ${(bottom-top)*cropped/2}px`;
   };
   update();observer.current=new ResizeObserver(update);observer.current.observe(image.parentElement);
  }catch{
   // Cross-origin media may prohibit pixel reads. Proportional cover fitting remains available.
  }
 };
 return <AuthenticatedImage {...props} onLoad={onLoad}/>;
}
