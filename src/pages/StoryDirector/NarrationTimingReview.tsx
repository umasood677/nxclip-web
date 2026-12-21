import {StoryEngineNotice} from './StoryEngineNotice';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import type {NarrationTimingResolution} from '@/lib/storyCore/contracts/audio';
import './narrationTimingReview.css';
export type VoiceTimingReview=NarrationTimingResolution&{resolutionHash:string;candidateRequestId?:string;quality?:'standard'|'premium';voiceId?:string;needsTimingChange?:boolean;measuredSpeechMs?:number;frameRate:{numerator:number;denominator:number}};
type Props={review:VoiceTimingReview;busy:boolean;error?:string;onApply:()=>void;onRefine:()=>void;onCancel:()=>void};
export function NarrationTimingCard({review:r,busy,error,onApply,onRefine,onCancel}:Props){
 const seconds=(frames:number)=>(frames*r.frameRate.denominator/r.frameRate.numerator).toFixed(2)+'s';
 return <section className="nt-review" aria-label="Narration timing resolution">
  <div className="nt-copy"><span className="nt-eyebrow">Narration to review</span><blockquote>“{r.text}”</blockquote></div>
  <dl className="nt-comparison"><div><dt>Current speaking window</dt><dd>{(r.assignedMs/1000).toFixed(2)}<small>sec</small></dd></div><div><dt>{r.measuredSpeechMs?'Saved voice length':'Estimated speech length'}</dt><dd>{((r.measuredSpeechMs??r.estimatedSpeechMs)/1000).toFixed(2)}<small>sec</small></dd></div></dl>
  <div className="nt-options"><span className="nt-eyebrow">Choose how to resolve it</span>
   {r.recommendation?<article className="nt-option nt-option-recommended"><header><strong>Keep the complete wording</strong><span>Recommended</span></header><div className="nt-option-metrics"><b>{seconds(r.recommendation.endFrame-r.recommendation.startFrame)}</b><span>{r.recommendation.shotIds.length} {r.recommendation.shotIds.length===1?'shot':'shots'}</span><span>{r.recommendation.speakingRate.toFixed(2)}× voice rate</span></div><p>{r.needsTimingChange===false?(r.candidateRequestId?'Use the complete saved recording within the existing window.':'Use the reviewed voice settings within the existing speaking window.'):'Use available scene time. Other speech and planned pauses stay protected.'}</p></article>:<StoryEngineNotice className="nt-conflict" tone="warning">{r.reason}</StoryEngineNotice>}
   <button type="button" className="nt-option nt-rewrite" disabled={busy} onClick={onRefine}><strong>Shorten the narration</strong><span>Ask the Director for a shorter alternative that fits this window. Review the cost and wording before applying.</span><b>Refine narration wording →</b></button>
  </div>
  <p className="nt-impact">Video timing, artwork and animations stay as saved. Timing review has no provider charge.</p>
  {error&&<StoryEngineNotice className="nt-error" tone="warning">{error}</StoryEngineNotice>}
  <footer><Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>{r.recommendation&&<Button size="sm" className="nt-apply" disabled={busy} onClick={onApply}>{busy?(r.needsTimingChange===false?'Preparing…':'Applying timing…'):r.candidateRequestId?(r.needsTimingChange===false?'Use saved voice':'Apply timing & use saved voice'):r.needsTimingChange===false?'Review voice generation cost':'Apply recommended timing'}</Button>}</footer>
 </section>;
}
export function NarrationTimingReview(p:Omit<Props,'review'>&{review:VoiceTimingReview|null}){return <Dialog open={!!p.review} onOpenChange={open=>{if(!open&&!p.busy)p.onCancel();}}><DialogContent className="nt-dialog"><DialogTitle>Review narration timing</DialogTitle><DialogDescription>Fit the complete voice naturally before generating audio.</DialogDescription>{p.review&&<NarrationTimingCard {...p} review={p.review}/>}</DialogContent></Dialog>;}
