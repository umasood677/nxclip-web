import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {latestFoundationRequest,failedFoundationRequests} from './foundationRequestPresentation';
test('an older split wardrobe request never overrides a later selected face',()=>{
 const board={visualAuthorities:[{id:'old-split',directionId:'direction',subjectId:'lead',purpose:'wardrobe_only',request:{id:'old-request',status:'review-required'}},{id:'selected-face',directionId:'direction',subjectId:'lead',purpose:'facial_identity',visual:{id:'chosen-image'},approval:{approvalId:'reviewed'}}],foundationBatches:[{directionId:'direction',entries:[{authorityId:'original-id',requestId:'old-request',state:'failed'}]},{directionId:'other',entries:[{requestId:'other-request',state:'failed'}]}]} as unknown as StoryProductionWorkspace;
 assert.equal(latestFoundationRequest(board,'direction','lead'),undefined);assert(failedFoundationRequests(board,'direction').has('old-request'));assert(!failedFoundationRequests(board,'direction').has('other-request'));
});
test('a genuinely new request is still observed and completed requests are not treated as active',()=>{
 const board={visualAuthorities:[{id:'selected-face',directionId:'direction',subjectId:'lead'},{id:'new-look',directionId:'direction',subjectId:'lead',request:{id:'new-request',status:'pending'}}]} as unknown as StoryProductionWorkspace;
 assert.equal(latestFoundationRequest(board,'direction','lead')?.id,'new-look');board.visualAuthorities![1].request!.status='completed';assert.equal(latestFoundationRequest(board,'direction','lead'),undefined);
});
