import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {continueVisualBatch} from './continueVisualBatch';
import {bypassProductionCircuitBreaker} from '@/services/storyProductionTransport';
const workspace=(states:string[])=>({version:1,shots:[],visualBatches:[{id:'approved',directionId:'direction',entries:states.map((state,index)=>({shotId:'shot-'+index,requestId:'retained-'+index,state}))}]} as StoryProductionWorkspace);
test('continues an authorized batch while saved entries advance, retaining its exact identity',async()=>{
 const pending=workspace(['queued','queued','queued']),snapshots=[workspace(['completed','queued','queued']),workspace(['completed','completed','queued']),workspace(['completed','completed','completed'])];
 const calls:string[]=[],accepted:number[]=[];
 const result=await continueVisualBatch(pending,'approved',async id=>{calls.push(id);return snapshots[calls.length-1];},board=>accepted.push(board.visualBatches![0].entries.filter(e=>e.state==='completed').length));
 assert.deepEqual(calls,['approved','approved','approved']);assert.deepEqual(accepted,[1,2,3]);assert.equal(result,snapshots[2]);
});
test('does not spin on a blocked queue or retry a transport failure',async()=>{
 const board=workspace(['queued']);let calls=0;
 await continueVisualBatch(board,'approved',async()=>{calls++;return board;},()=>{});assert.equal(calls,1);
 calls=0;await assert.rejects(continueVisualBatch(board,'approved',async()=>{calls++;throw Error('disconnected');},()=>{}),/disconnected/);assert.equal(calls,1);
});
test('does not submit completed, failed, missing or provider-blocked batches',async()=>{
 let calls=0;const resume=async()=>{calls++;throw Error('must not submit');};
 for(const states of [['completed'],['failed']])await continueVisualBatch(workspace(states),'approved',resume,()=>{});
 await continueVisualBatch(workspace(['queued']),'unknown',resume,()=>{});
 const denied=workspace(['failed','queued']);denied.visualBatches![0].entries[0].failureCode='PROVIDER_ACCESS_DENIED';await continueVisualBatch(denied,'approved',resume,()=>{});
 assert.equal(calls,0);
});
test('only exact retained recovery operations bypass the unrelated content circuit breaker',()=>{
 for(const action of ['visual/batch/resume','visual/recover','visual/request-status','animation/recover'])assert.equal(bypassProductionCircuitBreaker(action),true);
 for(const action of ['visual/quote','visual/execute','visual/batch/authorize','foundation/batch/authorize','voice/execute'])assert.equal(bypassProductionCircuitBreaker(action),false);
});
