import {LoaderCircle,Mic} from 'lucide-react';
import type {plannedAudioSelection} from './plannedAudio';
import {StoryEngineNotice} from './StoryEngineNotice';

export function PlannedAudioAction({scope,selection,busy,disabled=false,onGenerate,onReview}:{scope:'shot'|'scene'|'story';selection:Omit<ReturnType<typeof plannedAudioSelection>,'reviewLineIds'>&{reviewLineIds?:string[]};busy:boolean;disabled?:boolean;onGenerate:()=>void;onReview?:()=>void}){
 const name=scope==='story'?'full story':scope,missing=selection.pending.length;
 const message=!selection.total?'Add narration to generate speech.':selection.blocked?`${selection.blocked===1?'A saved recording needs':`${selection.blocked} saved recordings need`} review.`:!missing?'Planned speech is ready.':`${missing} ${missing===1?'line':'lines'} ready. Review cost before generation.`;
 const tone=selection.blocked?'warning':selection.total&&!missing?'success':'info';
 return <div className="sa-planned-audio-action"><button type="button" className="sa-generate-voice" aria-label={`Generate Planned Audio for ${name}`} title={busy?'Audio is processing.':disabled?'Another action is in progress.':!selection.total?'Add narration first.':!missing?selection.blocked?'Review the saved recording before generating again.':'All planned speech is already generated.':'Review the cost of the missing spoken lines.'} disabled={disabled||busy||!missing} aria-busy={busy} onClick={onGenerate}>{busy?<LoaderCircle size={13} className="animate-spin motion-reduce:animate-none"/>:<Mic size={13}/>}<span>{busy?'Processing audio…':'Generate Planned Audio'}</span></button><StoryEngineNotice tone={tone}>{message}{selection.blocked>0&&onReview&&<button type="button" className="sa-planned-review" disabled={disabled||busy} aria-label="Review saved narration" onClick={onReview}>Review</button>}</StoryEngineNotice></div>;
}
