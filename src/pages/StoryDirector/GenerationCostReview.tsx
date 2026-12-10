import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {AICostSummary} from '@/components/ai/AIProcessing';
import {AnimationMethodReview,animationMethodLabel,type AnimationMethod} from './AnimationMethodReview';

export type GenerationAuthorization={animation?:{method:AnimationMethod;shotIds:string[];replaceApproved:boolean;status:'ready'|'loading'|'error';error?:string};label:string;cost:number;note?:string;directionTitle?:string;style?:string;items?:Array<{title:string;cost:number}>;background?:boolean;run:()=>Promise<void>};

export function claimGenerationAuthorization(lock:{current:boolean},value:GenerationAuthorization|null):GenerationAuthorization|undefined{
 if(lock.current||!value||value.animation&&value.animation.status!=='ready')return;
 lock.current=true;return value;
}

export function GenerationCostReview({authorization,busy,primaryClassName,onClose,onMethod,onAuthorize}:{authorization:GenerationAuthorization|null;busy:boolean;primaryClassName?:string;onClose:()=>void;onMethod:(method:AnimationMethod)=>void;onAuthorize:()=>void}){
 // Unmount with the consumed quote: the dialog must never render a fallback $0 authorization.
 if(!authorization)return null;
 const quote=authorization,animation=quote.animation,refreshing=animation?.status==='loading',failed=animation?.status==='error';
 return <Dialog open disablePointerDismissal onOpenChange={(open,event)=>{if(!open&&busy)event.cancel();else if(!open)onClose();}}><DialogContent className="sd-direction-consent"><DialogTitle>Review generation cost</DialogTitle><DialogDescription>Only the selected visuals or animations will be generated. No unrelated shots or automatic retries are included.</DialogDescription>
  {animation&&<AnimationMethodReview value={animation.method} disabled={busy} onChange={onMethod}/>}
  {refreshing?<p role="status" className="pw-cost-estimate-state">Updating animation estimate…</p>:failed?<p role="alert" className="pw-cost-estimate-state">{animation.error}</p>:<>{quote.note&&!animation&&<p className="text-sm text-muted-foreground">{quote.note}</p>}<AICostSummary title={quote.label} direction={quote.directionTitle} style={quote.style} items={quote.items} total={quote.cost}/></>}
  <Button className={primaryClassName} disabled={busy||!!animation&&animation.status!=='ready'} onClick={onAuthorize}>{animation?(refreshing?'Updating estimate…':(quote.cost?'Authorize ':'Generate ')+animationMethodLabel(animation.method)):quote.background?'Approve & Generate':quote.cost?'Authorize generation':'Generate animation'}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
 </DialogContent></Dialog>;
}
