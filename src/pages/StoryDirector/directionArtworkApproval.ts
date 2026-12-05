export type ApprovedImageBudget={provider:string;modelId:string;estimatedCostUsd:number};
// Reuse only the originally approved medium/model and a bounded single-image cost.
export function withinApprovedImageBudget(approved:ApprovedImageBudget,current:ApprovedImageBudget):boolean{
 return Number.isFinite(approved.estimatedCostUsd)&&approved.estimatedCostUsd>0&&Number.isFinite(current.estimatedCostUsd)&&current.estimatedCostUsd>0&&current.estimatedCostUsd<=approved.estimatedCostUsd&&current.provider===approved.provider&&current.modelId===approved.modelId;
}
export function canRetryDeniedImage(status:string,failureCode:string|undefined,explicitRetry:boolean):boolean{
 return explicitRetry&&status==='failed'&&failureCode==='PROVIDER_ACCESS_DENIED';
}

/** Reconcile local transport markers against freshly loaded durable server state. */
export function approvedPreviewRecoveryAction(approvedRequestId:string,savedRequestId:string|undefined,currentArtwork:boolean):'complete'|'submit'|'recover'|'blocked'{
 if(currentArtwork)return 'complete';
 if(!savedRequestId)return 'submit';
 return savedRequestId===approvedRequestId?'recover':'blocked';
}
