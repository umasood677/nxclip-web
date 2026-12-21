import {useEffect,useRef,useState} from 'react';
import type {AuthenticatedImageProps} from '@/components/AuthenticatedImage';
import {StoryArtworkImage} from './StoryArtworkImage';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';

/** Retry delivery of saved media only. Never submits an artwork generation request. */
export function FoundationArtwork({src,onError,onLoad,native=false,bounded=false,...props}:AuthenticatedImageProps&{native?:boolean;bounded?:boolean}){
 const [attempt,setAttempt]=useState(0),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const [ratio,setRatio]=useState('3 / 4');
 const callbacks=useRef({onError,onLoad});callbacks.current={onError,onLoad};
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const separator=src.includes('?')?'&':'?';
 const Image=native?AuthenticatedImage:StoryArtworkImage;
 const artwork=<Image {...props} src={src+(attempt?separator+'_delivery='+attempt:'')} loading="eager" loadTimeoutMs={30000}
  {...(native?{wrapperClassName:'absolute inset-0',className:'h-full w-full object-contain'}:{})}
  onLoad={event=>{clearTimeout(timer.current);if(native&&event.currentTarget.naturalWidth&&event.currentTarget.naturalHeight)setRatio(`${event.currentTarget.naturalWidth} / ${event.currentTarget.naturalHeight}`);callbacks.current.onLoad?.(event);}}
  onError={event=>{if(attempt<3){clearTimeout(timer.current);timer.current=setTimeout(()=>setAttempt(value=>value+1),[750,1500,3000][attempt]);}else callbacks.current.onError?.(event);}}/>;
 return native?<div className="vf-native-reference" style={{aspectRatio:ratio,...(bounded?{width:`min(82vw, calc(68dvh * ${ratio.split('/').map(Number).reduce((width,height)=>width/height)}))`,maxWidth:'100%'}:{})}}>{artwork}</div>:artwork;
}
