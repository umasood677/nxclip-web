export interface SavedAnimationVideo{
 currentTime:number;duration:number;readyState:number;ended:boolean;paused:boolean;
 play:()=>Promise<void>;pause:()=>void;
}
export function savedAnimationFrame(video:SavedAnimationVideo,startFrame:number,durationFrames:number,fps:number):number{
 return startFrame+Math.min(durationFrames-1,Math.max(0,Math.round(video.currentTime*fps)));
}
/** The saved decoder drives the clock; a paused or buffering video never advances on a timer. */
export async function playSavedAnimation(video:SavedAnimationVideo,durationFrames:number,fps:number):Promise<void>{
 if(video.ended||video.currentTime>=durationFrames/fps-1/fps)video.currentTime=0;
 await video.play();
}
