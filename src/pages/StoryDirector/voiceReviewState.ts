import type {StoryVoiceTrack} from '@/lib/storyCore/contracts/production';
type ReviewTrack=Pick<StoryVoiceTrack,'status'|'reviewReason'|'candidate'|'replacementRequest'>&{approval?:unknown;audio?:{id:string}};
/** Approval is valid only for the current recording and its reviewed plan. */
export function voiceReviewState(track?:ReviewTrack){
 const reason=track?.reviewReason;
 const explanation=reason==='voice-changed'?'Voice settings changed. This recording is excluded from story playback. Regenerate to apply the current voice.':reason==='performance-changed'?'Performance changed. This recording is excluded from story playback. Regenerate to apply current settings.':reason==='script-changed'?'Wording changed. This recording is excluded from story playback. Regenerate to use the current text.':reason==='timing-changed'?'Timing changed. This recording is excluded from story playback. Review timing before generation.':'';
 const blocked=!!reason||!!track?.candidate||!!track?.replacementRequest||track?.status!=='completed'||!track.audio;
 const approved=!blocked&&!!track?.approval;
 const label=reason==='voice-changed'?'Voice changed':reason==='performance-changed'?'Performance changed':reason==='script-changed'?'Wording changed':reason==='timing-changed'?'Timing changed':track?.candidate?'Review saved voice':track?.replacementRequest?.status==='pending'?'Replacing voice':track?.replacementRequest?'Check replacement':track?.status==='pending'?'Processing':track?.status==='review-required'?'Needs review':approved?'Approved':track?.audio&&track.status==='completed'?'Voice ready':'Not generated';
 return {label,explanation,approved,blocked};
}
