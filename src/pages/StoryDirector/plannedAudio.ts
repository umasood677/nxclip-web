import {resolvedAudioIdentity,storyAudioProfiles,storySpokenLines,type StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {suggestCommentaryVoice} from '@/lib/storyCore/contracts/voice-catalog';

export type VoiceGenerationLine={lineId:string;voiceId:string;quality?:'standard'|'premium';replaceUncertain?:boolean};
export type PlannedAudioReview={scope:StoryAudioScope;label:string;reused:number;blocked:number;shared:number};
export type GenerateStoryVoice=(lines:VoiceGenerationLine[],review?:PlannedAudioReview)=>void;

/** Scope speech by canonical associations, never by animation selection or embedded sound. */
export function plannedAudioSelection(direction:MasterStoryDraft,board:StoryProductionWorkspace,scope:StoryAudioScope,choices:Record<string,string>={}){
 const shots=direction.shots.filter(shot=>scope.kind==='story'?scope.id===direction.id:scope.kind==='scene'?shot.sceneId===scope.id:shot.id===scope.id);
 if(!shots.length)throw Error('Choose an existing shot, scene or full story.');
 const ids=new Set(shots.map(shot=>shot.id)),profiles=storyAudioProfiles(direction).profiles;
 const lines=[...new Map(storySpokenLines(direction).filter(line=>line.shotIds.some(id=>ids.has(id))).map(line=>[line.lineId,line])).values()];
 let reused=0,blocked=0;
 const pending:VoiceGenerationLine[]=[],reviewLineIds:string[]=[];
 for(const line of lines){
  const prior=board.voiceTracks?.find(track=>track.directionId===direction.id&&track.lineId===line.lineId);
  if(prior?.status==='completed'&&prior.audio&&!prior.reviewReason&&!prior.candidate&&!prior.replacementRequest){reused++;continue;}
  // Failed, uncertain, pending or stale recordings must be recovered/reviewed individually, never silently replaced.
  if(prior){blocked++;reviewLineIds.push(line.lineId);continue;}
  const identity=resolvedAudioIdentity(direction,board,line.speakerId);
  if(identity.needsReview){blocked++;reviewLineIds.push(line.lineId);continue;}
  pending.push({lineId:line.lineId,voiceId:choices[line.speakerId]??identity.identity?.voiceId??suggestCommentaryVoice(profiles.find(profile=>profile.speakerId===line.speakerId)?.characteristics??''),quality:identity.identity?.quality??'standard'});
 }
 return {pending,reused,blocked,reviewLineIds,total:lines.length,shared:lines.filter(line=>line.shotIds.some(id=>!ids.has(id))).length};
}
