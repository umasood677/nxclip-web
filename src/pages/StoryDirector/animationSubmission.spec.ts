import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {submitAnimationOnce,retainedAnimationResult} from './animationSubmission';

const request={directionId:'direction',shotId:'shot',requestId:'request'};
function board(status:'pending'|'completed'|'review-required',id='request'){
 return {shots:[{directionId:'direction',shotId:'shot',animationRequest:{id,status},...(status==='completed'?{animation:{id:'saved-clip'}}:{})}]} as StoryProductionWorkspace;
}
test('a disconnected execute recovers its saved result without executing twice',async()=>{
 let executions=0,reads=0,interruptions=0;const saved=board('completed');
 const result=await submitAnimationOnce(request,async()=>{executions++;throw Error('socket hang up');},async()=>{reads++;return saved;},()=>{interruptions++;});
 assert.equal(result,saved);assert.equal(executions,1);assert.equal(reads,1);assert.equal(interruptions,1);
});
test('an admitted pending request remains available for reconciliation after transport failure',async()=>{
 const saved=board('pending');const result=await submitAnimationOnce(request,async()=>{throw Error('timeout');},async()=>saved);
 assert.deepEqual(result,{status:'pending',board:saved});
});
test('unverified or different requests never become successful or trigger an execute retry',async()=>{
 let calls=0;const error=Error('lost connection');
 await assert.rejects(submitAnimationOnce(request,async()=>{calls++;throw error;},async()=>board('pending','another-request')),error);
 assert.equal(calls,1);assert.equal(retainedAnimationResult(null,request),undefined);
});
test('a serial two-shot batch advances after confirmed completion without replaying its first execute',async()=>{
 const submitted:string[]=[];const first=await submitAnimationOnce(request,async()=>{submitted.push('shot');throw Error('connection ended');},async()=>board('completed'));
 assert(!('status' in first));
 await submitAnimationOnce({...request,shotId:'second',requestId:'second-request'},async()=>{submitted.push('second');return board('completed');},async()=>{throw Error('Successful execute must not load recovery');});
 assert.deepEqual(submitted,['shot','second']);
});
test('failed retained requests remain failed so the batch cannot silently continue',async()=>{
 const result=await submitAnimationOnce(request,async()=>{throw Error('disconnect');},async()=>board('review-required'));
 assert('status' in result);assert.equal(result.status,'review-required');
});
test('ten sequential shots tolerate lost responses while submitting each authorized request exactly once',async()=>{
 const calls:string[]=[],recovered:string[]=[];
 for(let index=0;index<10;index++){
  const command={directionId:'direction',shotId:'shot-'+index,requestId:'request-'+index};
  const saved=board('completed',command.requestId);saved.shots[0].shotId=command.shotId;
  const result=await submitAnimationOnce(command,async()=>{calls.push(command.requestId);if(index%3===0)throw Error('lost response');return saved;},async()=>{recovered.push(command.requestId);return saved;});
  assert(!('status' in result));
 }
 assert.equal(calls.length,10);assert.equal(new Set(calls).size,10);assert.equal(recovered.length,4);
});
