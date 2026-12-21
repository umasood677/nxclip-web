import {resolvedAudioIdentity,storyAudioProfiles,storySpokenLines} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {suggestCommentaryVoice,resolveCommentaryVoicePersona} from '@/lib/storyCore/contracts/voice-catalog';

/** Each scene-spanning line is quoted once. Existing ready speech is reused, never regenerated implicitly. */
export function animationSpeechPlan(direction:MasterStoryDraft,board:StoryProductionWorkspace,shotIds:string[]){
 const profiles=storyAudioProfiles(direction).profiles;
 const lines=storySpokenLines(direction).filter(line=>line.shotIds.some(id=>shotIds.includes(id)));
 let reused=0;
 const pending=lines.flatMap(line=>{
  const prior=board.voiceTracks?.find(track=>track.directionId===direction.id&&track.lineId===line.lineId);
  if(prior?.status==='completed'&&prior.audio&&!prior.reviewReason){reused++;return [];}
  if(prior)throw Error('A planned voice line needs review. Check its saved request in Audio before including it in a new estimate.');
  const resolved=resolvedAudioIdentity(direction,board,line.speakerId);
  if(resolved.needsReview)throw Error('Choose a persistent voice for this speaker in Audio before including narration.');
  const voiceId=resolved.identity?.voiceId??suggestCommentaryVoice(profiles.find(profile=>profile.speakerId===line.speakerId)?.characteristics??'');
  return [{lineId:line.lineId,voiceId,quality:resolved.identity?.quality??'standard' as const,voiceLabel:resolveCommentaryVoicePersona(voiceId).label,text:line.text}];
 });
 return {pending,reused,total:lines.length};
}

/** Audio starts only after the entire selected animation scope has completed. No automatic retries. */
export async function runAnimationThenSpeech<T>(animations:Array<()=>Promise<void>>,voices:T[],generate:(entry:T)=>Promise<void>){
 for(const animate of animations)await animate();
 for(let index=0;index<voices.length;index++){
  try{await generate(voices[index]);}
  catch(error){return {completed:index,failed:voices[index],error};}
 }
 return {completed:voices.length};
}
