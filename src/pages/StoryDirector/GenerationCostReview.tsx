import {AnimationAudioReview} from './AnimationAudioReview';
import type {StoryAnimationAudioMode,StoryCreativeAudioMode} from '@/lib/storyCore/contracts/audio-hierarchy';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {AICostSummary} from '@/components/ai/AIProcessing';
import {AnimationMethodReview,type AnimationMethod} from './AnimationMethodReview';
import {LoaderCircle} from 'lucide-react';
import './generationCostReview.css';

export type GenerationAuthorization={kind?:'storyboard-visual'|'planned-audio';audio?:{status:'loading'|'ready';scope:string;reused:number;blocked:number;shared:number};animation?:{creativeAudio?:StoryCreativeAudioMode;audioMode?:StoryAnimationAudioMode;audioSummary?:string;method:AnimationMethod;shotMethods?:Record<string,AnimationMethod>;shotIds:string[];replaceApproved:boolean;status:'ready'|'loading'|'error';error?:string;plannedDuration?:string;restrictions?:string[]};label:string;cost:number;note?:string;directionTitle?:string;style?:string;items?:Array<{title:string;cost:number}>;background?:boolean;run:()=>Promise<void>};

export function claimGenerationAuthorization(lock:{current:boolean},value:GenerationAuthorization|null):GenerationAuthorization|undefined{
 if(lock.current||!value||value.audio&&value.audio.status!=='ready'||value.animation&&value.animation.status!=='ready')return;
 lock.current=true;return value;
}

export function GenerationCostReview({authorization,busy,primaryClassName,onClose,onMethod,onAudioMode,onCreativeAudio,onAuthorize}:{authorization:GenerationAuthorization|null;busy:boolean;primaryClassName?:string;onClose:()=>void;onMethod:(method:AnimationMethod)=>void;onAudioMode?:(mode:StoryAnimationAudioMode)=>void;onCreativeAudio?:(mode:StoryCreativeAudioMode)=>void;onAuthorize:()=>void}){
 // Unmount with the consumed quote: the dialog must never render a fallback $0 authorization.
 if(!authorization)return null;
 const quote=authorization,animation=quote.animation,refreshing=animation?.status==='loading',failed=animation?.status==='error';
 if(quote.kind==='planned-audio')return <Dialog open disablePointerDismissal onOpenChange={(open,event)=>{if(!open&&busy)event.cancel();else if(!open)onClose();}}><DialogContent className="sb-shot-cost-review" aria-busy={busy||quote.audio?.status==='loading'}>
  <DialogTitle>Generate Planned Audio</DialogTitle><DialogDescription>{quote.audio?.scope}</DialogDescription>
  {quote.audio?.status==='loading'?<div className="sa-audio-estimate-loading" role="status"><LoaderCircle size={15} className="animate-spin motion-reduce:animate-none"/>Preparing audio estimate…</div>:<>
   <p>{quote.items?.length??0} missing {(quote.items?.length??0)===1?'line':'lines'} · {quote.audio?.reused??0} reused{quote.audio?.blocked?` · ${quote.audio.blocked} need review`:''}</p>
   <ul className="sb-shot-cost-items" aria-label="Planned audio estimates">{quote.items?.map((item,index)=><li key={index}><span>{item.title}</span><strong>${item.cost.toFixed(4)}</strong></li>)}</ul>
   <div className="sb-shot-cost-total"><span>Total audio estimate</span><strong>${quote.cost.toFixed(4)}</strong></div>
   <small>{quote.note}{quote.audio?.shared?' Shared scene narration is generated once at its full planned timing.':''} No animation generation is included.</small>
  </>}
  <div className="sb-shot-cost-actions"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button className={primaryClassName} disabled={busy||quote.audio?.status!=='ready'} onClick={onAuthorize}>{busy||quote.audio?.status==='loading'?<><LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>Preparing…</>:'Approve & Generate Audio'}</Button></div>
 </DialogContent></Dialog>;
 if(quote.kind==='storyboard-visual')return <Dialog open disablePointerDismissal onOpenChange={(open,event)=>{if(!open&&busy)event.cancel();else if(!open)onClose();}}><DialogContent className="sb-shot-cost-review" aria-busy={busy}>
  <DialogTitle>Generate storyboard visuals</DialogTitle>
  <DialogDescription>{quote.style}{quote.style?' · ':''}{quote.items?.length??1} {(quote.items?.length??1)===1?'shot':'shots'}</DialogDescription>
  {quote.directionTitle&&<p className="sb-shot-cost-direction">{quote.directionTitle}</p>}
  <ul className="sb-shot-cost-items" aria-label="Selected shot estimates">{quote.items?.map((item,index)=><li key={index}><span>{item.title}</span><strong>${item.cost.toFixed(4)}</strong></li>)}</ul>
  <div className="sb-shot-cost-total"><span>Total estimate</span><strong>${quote.cost.toFixed(4)}</strong></div>
  <div className="sb-shot-cost-actions"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button className={primaryClassName} disabled={busy} onClick={onAuthorize}>{busy?<><LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>Starting…</>:<>Approve &amp; generate</>}</Button></div>
  <small>Generated artwork needs your approval before use.</small>
 </DialogContent></Dialog>;
 return <Dialog open disablePointerDismissal onOpenChange={(open,event)=>{if(!open&&busy)event.cancel();else if(!open)onClose();}}><DialogContent className="sd-direction-consent"><DialogTitle>Review generation cost</DialogTitle><DialogDescription>{animation?'Review animation and audio costs before starting.':'Only the selected visuals will be generated.'}</DialogDescription>
  {animation&&<><div className="pw-cost-scope"><strong>{animation.replaceApproved?'Regenerate':'Generate'} {animation.shotIds.length} {animation.shotIds.length===1?'shot':'shots'}</strong>{animation.plannedDuration&&<span>Planned duration: {animation.plannedDuration}</span>}</div><AnimationMethodReview value={animation.method} disabled={busy||refreshing} onChange={onMethod}/><AnimationAudioReview creativeAudio={animation.creativeAudio} onCreativeAudioChange={onCreativeAudio} value={animation.audioMode??'ai-creative'} disabled={busy||refreshing} aiAvailable={animation.shotIds.every(id=>(animation.shotMethods?.[id]??animation.method)==='i2v')} onChange={mode=>onAudioMode?.(mode)}/>{animation.audioSummary&&<p className="pw-cost-audio-summary">{animation.audioSummary}</p>}{animation.shotMethods&&new Set(Object.values(animation.shotMethods)).size>1&&<small>Each shot keeps its selected method, shown in the estimate. Choosing a method above applies it to this entire selection.</small>}{!!animation.restrictions?.length&&<details className="pw-cost-restrictions"><summary>Production restrictions</summary><ul>{animation.restrictions.map(text=><li key={text}>{text}</li>)}</ul></details>}</>}
  {quote.note&&!animation&&<p className="text-sm text-muted-foreground">{quote.note}</p>}
  {animation&&<p role={failed?'alert':'status'} className="pw-cost-estimate-state" data-state={refreshing?'loading':failed?'error':'ready'}>{refreshing?'Refreshing estimate · the previous amount cannot be authorized yet':failed?animation.error:' '}</p>}
  <div className="pw-cost-summary" aria-busy={refreshing}>{animation&&animation.status!=='ready'?<p className="pw-cost-audio-summary">{refreshing?<><LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/> Preparing estimate…</>:'Review a fresh estimate before approval.'}</p>:<AICostSummary title={quote.label} direction={quote.directionTitle} style={quote.style} items={quote.items} total={quote.cost}/>}</div>
  <Button className={primaryClassName} disabled={busy||!!animation&&animation.status!=='ready'} onClick={onAuthorize}>{animation?(refreshing?'Updating estimate…':animation.replaceApproved?'Approve & Regenerate':'Approve & Generate'):quote.background?'Approve & Generate':quote.cost?'Authorize generation':'Generate animation'}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
 </DialogContent></Dialog>;
}
