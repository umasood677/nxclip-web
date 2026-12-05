import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withinApprovedImageBudget,canRetryDeniedImage,approvedPreviewRecoveryAction} from './directionArtworkApproval';
const budget={provider:'vertex',modelId:'approved-model',estimatedCostUsd:.04};
test('combined image approval cannot be reused for a more costly or different provider/model',()=>{
 assert.equal(withinApprovedImageBudget(budget,{...budget}),true);
 assert.equal(withinApprovedImageBudget(budget,{...budget,estimatedCostUsd:.03}),true);
 for(const change of [{provider:'other'},{modelId:'another'},{estimatedCostUsd:.05},{estimatedCostUsd:NaN},{estimatedCostUsd:Infinity},{estimatedCostUsd:0},{estimatedCostUsd:-1}])assert.equal(withinApprovedImageBudget(budget,{...budget,...change}),false);
 assert.equal(withinApprovedImageBudget({...budget,estimatedCostUsd:NaN},budget),false);
});
test('only explicit Retry of a confirmed access-denied request permits another attempt within the original approval',()=>{
 assert.equal(canRetryDeniedImage('failed','PROVIDER_ACCESS_DENIED',true),true);
 assert.equal(canRetryDeniedImage('failed','PROVIDER_ACCESS_DENIED',false),false);
 for(const status of ['processing','completed','unavailable','pending'])assert.equal(canRetryDeniedImage(status,'PROVIDER_ACCESS_DENIED',true),false);
 for(const failure of [undefined,'IMAGE_REQUEST_FAILED','TIMEOUT'])assert.equal(canRetryDeniedImage('failed',failure,true),false);
});

test('resume reconciles server admission without buying another image or overwriting a different request',()=>{
 assert.equal(approvedPreviewRecoveryAction('approved-id',undefined,false),'submit');
 assert.equal(approvedPreviewRecoveryAction('approved-id','approved-id',false),'recover');
 assert.equal(approvedPreviewRecoveryAction('approved-id','other-id',false),'blocked');
 assert.equal(approvedPreviewRecoveryAction('approved-id','approved-id',true),'complete');
 assert.equal(approvedPreviewRecoveryAction('approved-id','other-id',true),'complete');
});
