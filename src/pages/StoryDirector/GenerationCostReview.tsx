import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {AICostSummary} from '@/components/ai/AIProcessing';
import {AnimationMethodReview,type AnimationMethod} from './AnimationMethodReview';

export type GenerationAuthorization={animation?:{method:AnimationMethod;shotMethods?:Record<string,AnimationMethod>;shotIds:string[];replaceApproved:boolean;status:'ready'|'loading'|'error';error?:string;plannedDuration?:string;restrictions?:string[]};label:string;cost:number;note?:string;directionTitle?:string;style?:string;items?:Array<{title:string;cost:number}>;background?:boolean;run:()=>Promise<void>};

export function claimGenerationAuthorization(lock:{current:boolean},value:GenerationAuthorization|null):GenerationAuthorization|undefined{
 if(lock.current||!value||value.animation&&value.animation.status!=='ready')return;
 lock.current=true;return value;
}

export function GenerationCostReview({authorization,busy,primaryClassName,onClose,onMethod,onAuthorize}:{authorization:GenerationAuthorization|null;busy:boolean;primaryClassName?:string;onClose:()=>void;onMethod:(method:AnimationMethod)=>void;onAuthorize:()=>void}){
 // Unmount with the consumed quote: the dialog must never render a fallback $0 authorization.
 if(!authorization)return null;
 const quote=authorization,animation=quote.animation,refreshing=animation?.status==='loading',failed=animation?.status==='error';
 return <Dialog open disablePointerDismissal onOpenChange={(open,event)=>{if(!open&&busy)event.cancel();else if(!open)onClose();}}><DialogContent className="sd-direction-consent"><DialogTitle>Review generation cost</DialogTitle><DialogDescription>Only the selected visuals or animations will be generated. No unrelated shots or automatic retries are included.</DialogDescription>
  {animation&&<><div className="pw-cost-scope"><strong>{animation.replaceApproved?'Regenerate':'Generate'} {animation.shotIds.length} {animation.shotIds.length===1?'shot':'shots'}</strong>{animation.plannedDuration&&<span>Planned duration: {animation.plannedDuration}</span>}</div><AnimationMethodReview value={animation.method} disabled={busy||refreshing} onChange={onMethod}/>{animation.shotMethods&&new Set(Object.values(animation.shotMethods)).size>1&&<small>Each shot keeps its selected method, shown in the estimate. Choosing a method above applies it to this entire selection.</small>}{!!animation.restrictions?.length&&<details className="pw-cost-restrictions"><summary>Production restrictions</summary><ul>{animation.restrictions.map(text=><li key={text}>{text}</li>)}</ul></details>}</>}
  {quote.note&&!animation&&<p className="text-sm text-muted-foreground">{quote.note}</p>}
  {animation&&<p role={failed?'alert':'status'} className="pw-cost-estimate-state" data-state={refreshing?'loading':failed?'error':'ready'}>{refreshing?'Refreshing estimate · the previous amount cannot be authorized yet':failed?animation.error:' '}</p>}
  <div className={animation&&animation.status!=='ready'?'pw-cost-summary is-refreshing':'pw-cost-summary'} aria-busy={refreshing}><AICostSummary title={quote.label} direction={quote.directionTitle} style={quote.style} items={quote.items} total={quote.cost}/></div>
  <Button className={primaryClassName} disabled={busy||!!animation&&animation.status!=='ready'} onClick={onAuthorize}>{animation?(refreshing?'Updating estimate…':animation.replaceApproved?'Approve & Regenerate':'Approve & Generate'):quote.background?'Approve & Generate':quote.cost?'Authorize generation':'Generate animation'}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
 </DialogContent></Dialog>;
}
