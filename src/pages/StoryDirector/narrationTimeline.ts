import {voiceReviewState} from './voiceReviewState';
import {storySpokenLines} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyboardStripPosition} from './storyboardStripGeometry';

export type NarrationTimelineFocus={lineId:string;scope:'story'|'scene'|'shot';sequence:number};
export function narrationTimelineSegments(direction:MasterStoryDraft,workspace:StoryProductionWorkspace){
 const items=direction.timeline.tracks[0].items;
 return storySpokenLines(direction).map(line=>{
  const saved=workspace.voiceTracks?.find(track=>track.directionId===direction.id&&track.lineId===line.lineId);
  const scenePassage=direction.scenes.flatMap(scene=>(scene.audioPlan?.narration??[]).map(segment=>({scene,segment}))).find(({scene,segment})=>`scene:${scene.id}:${segment.id}`===line.lineId);
  const scope=scenePassage?.segment.scope==='story'?'story':scenePassage?'scene':'shot';
  const start=saved?.status==='completed'&&saved.audio?saved.startFrame:line.startFrame,end=saved?.status==='completed'&&saved.audio?saved.endFrame:line.endFrame;
  const left=storyboardStripPosition(start,items),right=storyboardStripPosition(end,items);
  const shotId=items.find(item=>item.startFrame<=line.startFrame&&item.startFrame+item.durationFrames>line.startFrame)?.binding.shot.id??line.shotIds[0];
  const review=voiceReviewState(saved),status=review.label;
  return {...line,startFrame:start,endFrame:end,left,width:Math.max(0,right-left),scope:scope as NarrationTimelineFocus['scope'],shotId,status,reviewMessage:review.explanation,speaker:line.speakerId==='narrator'?'Narrator':direction.bible.characters.find(character=>character.id===line.speakerId)?.name??'Speaker',muted:!!saved?.muted,audio:saved?.status==='completed'?saved.audio:undefined};
 }).filter(line=>line.width>0).sort((a,b)=>a.startFrame-b.startFrame||a.lineId.localeCompare(b.lineId));
}
export type NarrationTimelineSegment=ReturnType<typeof narrationTimelineSegments>[number];
/** Collision rows affect only the audio lane, never the existing shot geometry. */
export function speechLaneRows(segments:NarrationTimelineSegment[]){
 const rows:NarrationTimelineSegment[][]=[];
 for(const segment of segments){const row=rows.find(row=>row[row.length-1].left+row[row.length-1].width<=segment.left+.00001);if(row)row.push(segment);else rows.push([segment]);}
 return rows;
}
/** Map measured source peaks through equal-width shots; never stretch timing linearly over the whole story. */
export function narrationWaveformPath(peaks:number[],durationMs:number,segment:Pick<NarrationTimelineSegment,'left'|'width'|'startFrame'|'endFrame'>,direction:MasterStoryDraft){
 if(!peaks.length||durationMs<=0||segment.width<=0)return '';
 const fps=direction.timeline.output.frameRate.numerator/direction.timeline.output.frameRate.denominator,max=Math.max(...peaks),gain=max>0&&max<.2?.8/max:1;
 return peaks.flatMap((peak,index)=>{const frame=segment.startFrame+(index+.5)/peaks.length*durationMs/1000*fps;if(frame>=segment.endFrame)return [];const x=(storyboardStripPosition(frame,direction.timeline.tracks[0].items)-segment.left)/segment.width*1000,amplitude=Math.min(1,peak*gain)*17;return [`M${x.toFixed(2)} ${(20-amplitude).toFixed(2)}V${(20+amplitude).toFixed(2)}`];}).join(' ');
}
