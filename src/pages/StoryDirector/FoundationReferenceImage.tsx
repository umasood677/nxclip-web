import {useState} from 'react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';

/** Source-image inspection never crops or trims the supplied visual. */
export function FoundationReferenceImage({src,alt,aspectRatio}:{src:string;alt:string;aspectRatio?:string}){
 const [ratio,setRatio]=useState(aspectRatio?.replace(':',' / ')||'3 / 4');
 return <div className="vf-reference-image" style={{aspectRatio:ratio}}>
  <AuthenticatedImage src={src} alt={alt} disableRemoteFallback wrapperClassName="absolute inset-0" className="h-full w-full object-contain" onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setRatio(`${image.naturalWidth} / ${image.naturalHeight}`);}}/>
 </div>;
}
