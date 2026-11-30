import {clipOutputDimensions} from '@/lib/storyCore/contracts/clip-video';
export interface OriginalMediaGeometry {src:string;width:number;height:number}
/** Original uses decoded source geometry; edited/rendered views retain project output. */
export function clipPreviewGeometry(aspect:string,original:boolean,source:OriginalMediaGeometry|null,sourceUrl:string|null) {
  const measured=original&&source?.src===sourceUrl&&source.width>0&&source.height>0&&Number.isFinite(source.width)&&Number.isFinite(source.height)?source:null;
  const {width,height}=measured??clipOutputDimensions(aspect);
  return {width,height,ratio:width/height};
}
