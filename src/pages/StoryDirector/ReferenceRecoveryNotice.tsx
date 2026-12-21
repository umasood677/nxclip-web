import {ArrowLeft,ArrowRight,RefreshCw,TriangleAlert} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {ReferenceRecovery} from './referenceRecovery';
import './referenceRecovery.css';

export function ReferenceRecoveryNotice({issue,busy,onReview,onReturn,onEstimate}:{issue:ReferenceRecovery;busy:boolean;onReview:()=>void;onReturn:()=>void;onEstimate:()=>void}){
 return <section className="sr-reference-recovery" role="alert" aria-label="Reference review required"><div><TriangleAlert size={16} aria-hidden="true"/><div><strong>{issue.referenceLabel}</strong><p>{issue.message} Affected: {issue.shotLabel}.</p><small>Review or choose a replacement in Visual Foundation, then request a fresh estimate. Saved artwork and approvals are retained; nothing is retried automatically.</small></div></div><footer><Button size="sm" variant="outline" disabled={busy} onClick={onReview}>Review reference<ArrowRight size={13}/></Button><Button size="sm" variant="ghost" disabled={busy} onClick={onReturn}><ArrowLeft size={13}/>Return to shot</Button><Button size="sm" variant="ghost" disabled={busy} onClick={onEstimate}><RefreshCw size={13}/>Review fresh estimate</Button></footer></section>;
}
