import {createEmptyComposition,createLayerDraft,aspectToPixelSize,type CanonicalLayerDraft,type CanonicalCompositionDraft} from '@/lib/clipTypography/canonicalAuthoring';
import {CANONICAL_FACE_OPTIONS,CLIP_TEXT_FACE_DEFAULT} from '@/lib/clipTypography/canonicalFaces';
interface LegacyTextSpec {captions?:{topText?:string;bottomText?:string;fontId?:string;textColor?:string;topX?:number;topY?:number;bottomX?:number;bottomY?:number};hooks?:Array<{text:string;startMs:number;durationMs:number}>}
/** Expose saved legacy overlays in the current layer editor without rewriting storage or preview. */
export function legacyTextComposition(spec:LegacyTextSpec,durationMs:number,aspect?:string):CanonicalCompositionDraft {
  const draft=createEmptyComposition(),caption=spec.captions??{};
  const faces:Record<string,string>={montserrat_black:'montserrat-900-normal',arial_black:'montserrat-900-normal',inter_bold:'inter-700-normal',arial:'inter-700-normal',anton:'anton-400-normal',impact:'anton-400-normal',bebas_neue:'bebas-neue-400-normal'};
  const face=CANONICAL_FACE_OPTIONS.find(option=>option.id===(faces[caption.fontId??'']??caption.fontId))?.id??CLIP_TEXT_FACE_DEFAULT;
  const duration=Math.max(34,durationMs),height=aspectToPixelSize(aspect).height;
  const append=(id:string,text:string|undefined,x:number,y:number,startMs=0,endMs=duration)=>{
    if(!text?.trim())return;
    const seed:Partial<CanonicalLayerDraft>={id,text,faceId:face,fill:caption.textColor||'#FFFFFF',fontSize:Math.round(height*0.04),positionX:Math.max(0,Math.min(1,x/100)),verticalAnchor:Math.max(0,Math.min(1,(y/100-draft.safeInset)/(1-2*draft.safeInset))),startMs,endMs};
    draft.layers.push(createLayerDraft({durationMs:duration,seed,existingIds:draft.layers.map(layer=>layer.id)}));
  };
  append('legacy-top',caption.topText,caption.topX??50,caption.topY??14);
  append('legacy-bottom',caption.bottomText,caption.bottomX??50,caption.bottomY??86);
  const top=caption.topText?.trim().toLowerCase();
  for(const [index,hook] of (spec.hooks??[]).entries())if(!top||hook.text.trim().toLowerCase()!==top)append(`legacy-hook-${index+1}`,hook.text,caption.topX??50,caption.topY??14,hook.startMs,hook.startMs+hook.durationMs);
  draft.activeLayerId=draft.layers[0]?.id??'';
  return draft;
}
