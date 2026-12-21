import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {visualProviderFailure,VISUAL_PROVIDER_ACCESS_DENIED,VISUAL_BILLING_ELIGIBILITY,visualBatchRecoveryMessage,VISUAL_BATCH_INTERRUPTED} from './visualProviderFailure';
test('reports access denial for the affected latest batch without blaming another direction',()=>{
 const board={visualBatches:[{directionId:'one',entries:[{state:'failed',failureCode:'PROVIDER_ACCESS_DENIED'},{state:'failed',failureCode:'BLOCKED_PROVIDER_ACCESS'}]}]} as StoryProductionWorkspace;
 assert.equal(visualProviderFailure(board,'one'),VISUAL_PROVIDER_ACCESS_DENIED);assert.equal(visualProviderFailure(board,'other'),undefined);assert.equal(visualProviderFailure(undefined),undefined);
 board.visualBatches!.push({...board.visualBatches![0],entries:[{...board.visualBatches![0].entries[0],state:'completed',failureCode:undefined}]});assert.equal(visualProviderFailure(board,'one'),undefined);
});
test('shows the retained Google eligibility reason without claiming the account is inactive',()=>{
 const board={visualBatches:[{id:'batch',directionId:'one',entries:[{state:'failed',failureCode:'PROVIDER_ACCESS_DENIED',denialReason:'BILLING_ELIGIBILITY'}]}]} as StoryProductionWorkspace;
 assert.equal(visualProviderFailure(board,'one'),VISUAL_BILLING_ELIGIBILITY);assert.equal(visualBatchRecoveryMessage(board,'batch','one'),VISUAL_BILLING_ELIGIBILITY);
 assert.doesNotMatch(VISUAL_BILLING_ELIGIBILITY,/account is inactive/);
});
test('interrupted batch notices follow the saved outcome and disappear on completion',()=>{
 const board={visualBatches:[{id:'batch',directionId:'one',entries:[{state:'reconciling'},{state:'queued'}]}]} as StoryProductionWorkspace;
 assert.match(visualBatchRecoveryMessage(board,'batch','one'),/Checking saved/);
 board.visualBatches![0].entries[0].state='completed';assert.match(visualBatchRecoveryMessage(board,'batch','one'),/Resume authorized batch/);
 board.visualBatches![0].entries[1].state='failed';assert.match(visualBatchRecoveryMessage(board,'batch','one'),/Some visuals could not finish/);
 board.visualBatches![0].entries[1].state='completed';assert.equal(visualBatchRecoveryMessage(board,'batch','one'),'');
 assert.equal(visualBatchRecoveryMessage(board,'batch','other'),'');
 assert.equal(visualBatchRecoveryMessage(undefined,'batch','one'),VISUAL_BATCH_INTERRUPTED);
});
