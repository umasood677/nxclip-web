import {storyAudioLevel,storySpokenLines} from '@/lib/storyCore/contracts/audio-hierarchy';
import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {overlappingVoiceLineIds} from '@/lib/storyCore/contracts/audio';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
export function shotVoiceNeedsTiming(tracks:StoryProductionWorkspace['voiceTracks'],directionId:string,shotId:string,fps:number){
 const saved=(tracks??[]).filter(t=>t.directionId===directionId&&t.status==='completed'&&t.audio),conflicts=overlappingVoiceLineIds(saved,fps);
 return saved.some(t=>t.shotIds.includes(shotId)&&(!!t.reviewReason||conflicts.has(t.lineId)));
}

/** Only current generated narration intersecting this shot may mark its thumbnail. */
export function shotNarrationIndicator(direction:MasterStoryDraft,board:StoryProductionWorkspace,shotId:string){
 const item=direction.timeline.tracks[0].items.find(item=>item.binding.shot.id===shotId);if(!item)return undefined;
 const lines=storySpokenLines(direction).filter(line=>line.kind==='narration');
 const tracks=(board.voiceTracks??[]).filter(track=>track.directionId===direction.id&&track.status==='completed'&&track.audio&&!track.reviewReason&&track.startFrame<item.startFrame+item.durationFrames&&track.endFrame>item.startFrame&&lines.some(line=>line.lineId===track.lineId&&storyFingerprint(line.text)===track.textHash));
 if(!tracks.length)return undefined;
 const audible=tracks.some(track=>{if(track.muted)return false;for(let frame=Math.max(item.startFrame,track.startFrame);frame<Math.min(item.startFrame+item.durationFrames,track.endFrame);frame++){const level=storyAudioLevel(direction,board,'narration',frame);if(!level.muted&&level.volume>0)return true;}return false;});
 return {muted:!audible};
}
