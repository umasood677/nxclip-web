import {CLIP_OUTPUT_ASPECTS,type ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
const names:Record<ClipOutputAspect,string>={'9:16':'Portrait','16:9':'Landscape','1:1':'Square','4:5':'Portrait','3:4':'Portrait','4:3':'Landscape'};
/** Display only the server-advertised formats supported by the editor contract. */
export function animationOutputFormats(aspects:readonly string[]=[]){
 return CLIP_OUTPUT_ASPECTS.filter(aspect=>aspects.includes(aspect)).map(value=>({value,label:`${names[value]} · ${value}`}));
}
