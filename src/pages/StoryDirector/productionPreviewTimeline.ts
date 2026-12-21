import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import type {TimelineIR} from '@/lib/storyCore/contracts/model';
import {appendStoryAudioTimeline} from '@/lib/storyCore/contracts/audio-hierarchy';
import {transitionOptions} from '@/lib/storyCore/contracts/transition-catalog';

/** Read-only projection. Previewing unapproved artwork never creates an assembly or approval. */
export function productionPreviewTimeline(direction:MasterStoryDraft,board:StoryProductionWorkspace):TimelineIR {
 const timeline:TimelineIR={schemaVersion:'1.0',type:'timeline',id:'preview-'+direction.id,projectId:direction.projectId,version:direction.version,origin:'user',upstream:[],approvals:[],output:{...direction.timeline.output},assets:[],tracks:[{id:'pictures',kind:'video',items:[]}],transitions:[]};
 const items=direction.timeline.tracks[0].items;
 for(const item of items){
  const row=board.shots.find(value=>value.directionId===direction.id&&value.shotId===item.binding.shot.id);
  // Retained artwork remains usable while a replacement is being reconciled.
  const source=row?.animation??row?.visual;
  if(!source)throw Error(`Preview media is missing for ${direction.shots.find(value=>value.id===item.binding.shot.id)?.title??'a shot'}.`);
  const assetId='picture-'+item.id,video=!!row?.animation;
  const sourceInFrame=item.sourceInFrame??0,sourceDurationFrames=item.sourceDurationFrames??item.durationFrames;
  timeline.assets.push({id:assetId,source,mediaType:video?'video':'image',...(video?{durationFrames:sourceInFrame+sourceDurationFrames,frameRate:{...timeline.output.frameRate}}:{})});
  const {binding,...picture}=structuredClone(item);
  if(!binding.shot.id)throw Error('Preview shot binding is missing.');
  if(!video){delete picture.sourceInFrame;delete picture.sourceDurationFrames;}
  timeline.tracks[0].items.push({...picture,assetId,...(video?{sourceInFrame,sourceDurationFrames}:{})});
 }
 const overridden=new Set((board.joins??[]).filter(join=>join.directionId===direction.id).map(join=>join.afterShotId));
 timeline.transitions=structuredClone(direction.timeline.transitions.filter(join=>!items.some(item=>item.id===join.fromItemId&&overridden.has(item.binding.shot.id))));
 for(const join of board.joins??[]){
  if(join.directionId!==direction.id)continue;
  const index=items.findIndex(item=>item.binding.shot.id===join.afterShotId);
  if(index<0||index===items.length-1)continue;
  timeline.transitions.push({...transitionOptions(join),id:'join-'+items[index].id,type:join.type,fromItemId:items[index].id,toItemId:items[index+1].id,atFrame:items[index+1].startFrame,durationFrames:join.durationFrames,preserveDuration:true});
 }
 appendStoryAudioTimeline(direction,board,timeline);
 return timeline;
}
