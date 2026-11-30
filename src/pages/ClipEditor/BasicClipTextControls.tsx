import {CLIP_CAPTION_FONTS,type ClipCaptionFontId} from '@/lib/clipCaptionFonts';
export function BasicClipTextControls({top,bottom,font,color,disabled,onTop,onBottom,onFont,onColor}:{top:string;bottom:string;font:ClipCaptionFontId;color:string;disabled?:boolean;onTop:(value:string)=>void;onBottom:(value:string)=>void;onFont:(value:ClipCaptionFontId)=>void;onColor:(value:string)=>void}){
  return <fieldset disabled={disabled} className="space-y-4">
    <p className="text-xs text-muted-foreground">Basic captions are available. Advanced text layouts are unavailable in this environment.</p>
    <label className="block space-y-2 text-xs font-medium">Top text<textarea aria-label="Top caption text" maxLength={120} value={top} onChange={event=>onTop(event.target.value)} className="block min-h-24 w-full rounded-lg border border-input bg-background p-3 text-sm"/></label>
    <label className="block space-y-2 text-xs font-medium">Bottom text<textarea aria-label="Bottom caption text" maxLength={120} value={bottom} onChange={event=>onBottom(event.target.value)} className="block min-h-24 w-full rounded-lg border border-input bg-background p-3 text-sm"/></label>
    <label className="block space-y-2 text-xs font-medium">Caption font<select aria-label="Basic caption font" value={font} onChange={event=>onFont(event.target.value as ClipCaptionFontId)} className="block min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm">{CLIP_CAPTION_FONTS.map(face=><option key={face.id} value={face.id} style={{fontFamily:face.cssFamily,fontWeight:face.previewWeight}}>{face.label}</option>)}</select></label>
    <label className="flex items-center justify-between gap-3 text-xs font-medium">Text color<input aria-label="Caption text color" type="color" value={color} onChange={event=>onColor(event.target.value)} className="h-11 w-16 rounded-lg border border-input bg-background"/></label>
  </fieldset>;
}
