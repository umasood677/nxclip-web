import {test} from 'node:test';
import assert from 'node:assert/strict';
import {foundationEstimate,waitForFoundationEstimate} from './foundationEstimate';
import {createFoundationRecoveryGate} from './foundationRecovery';

test('a hanging quote times out, aborts transport and is never resubmitted',async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(foundationEstimate(async signal=>{calls++;assert.equal(signal,controller.signal);return new Promise(()=>{});},controller,5),/took too long/);
 assert.equal(controller.signal.aborted,true);assert.equal(calls,1);
});
test('cancelling a cost estimate releases the waiting UI without another call',async()=>{
 const controller=new AbortController();let calls=0;
 const request=foundationEstimate(async()=>{calls++;return new Promise(()=>{});},controller);controller.abort();
 await assert.rejects(request,/cancelled/);assert.equal(calls,1);
 await assert.rejects(foundationEstimate(async()=>{calls++;return 1;},controller),/cancelled/);assert.equal(calls,1);
});
test('a successful estimate preserves its server cost and errors preserve their precise conflict',async()=>{
 const cost={quoteHash:'approved-scope',estimatedCostUsd:.04};assert.equal(await foundationEstimate(async()=>cost,new AbortController()),cost);
 const conflict={statusCode:409,message:'Confirm facial identity before generation.'};
 await assert.rejects(foundationEstimate(async()=>{throw conflict;},new AbortController()),error=>error===conflict);
});
test('an explicit appearance estimate is not swallowed by a successful observation cooldown',async()=>{
 const gate=createFoundationRecoveryGate(()=>0);await gate.run('story',async()=>0);let calls=0;
 const result=await waitForFoundationEstimate('story',async()=>{calls++;return 'quote';},new AbortController().signal,()=>assert.fail('successful cooldown must not block an owner estimate'),gate);
 assert.equal(result,'quote');assert.equal(calls,1);
});
test('an appearance click waits visibly for an in-flight check, then submits exactly one estimate',async()=>{
 let now=0,release=()=>{},calls=0,waits=0;const gate=createFoundationRecoveryGate(()=>now);
 const running=gate.run('story',()=>new Promise<void>(resolve=>{release=resolve;}));
 const result=await waitForFoundationEstimate('story',async()=>{calls++;return .04;},new AbortController().signal,()=>{waits++;assert.equal(calls,0);},gate,async delay=>{release();await running;now+=delay;});
 assert.equal(result,.04);assert.equal(calls,1);assert.equal(waits,1);
});
test('an explicit estimate respects 429 cooldown and cancellation prevents its submission',async()=>{
 let now=0,calls=0,waits=0;const gate=createFoundationRecoveryGate(()=>now);
 await assert.rejects(gate.run('story',async()=>{throw {statusCode:429};}));
 const controller=new AbortController();
 await assert.rejects(waitForFoundationEstimate('story',async()=>{calls++;return 1;},controller.signal,delay=>{waits++;assert.equal(delay,60000);},gate,async delay=>{now+=delay;controller.abort();}),/cancelled/);
 assert.equal(calls,0);assert.equal(waits,1);
});
test('a failed owner quote is shown once and is not automatically submitted again',async()=>{
 let calls=0;const conflict={statusCode:409,message:'Review the required facial reference.'};
 await assert.rejects(waitForFoundationEstimate('story',async()=>{calls++;throw conflict;},new AbortController().signal,()=>{},createFoundationRecoveryGate()),error=>error===conflict);
 assert.equal(calls,1);
});
