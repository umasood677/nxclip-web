import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFoundationRecoveryGate,foundationRecoveryMessage,canAutomaticallyRecoverFoundation,foundationObservationWarning} from './foundationRecovery';

test('overlapping mounted inspectors share a single in-flight recovery and a cooldown',async()=>{
 let now=0,calls=0,complete=()=>{};const gate=createFoundationRecoveryGate(()=>now);
 const first=gate.run('story',()=>{calls++;return new Promise<void>(resolve=>{complete=resolve;});});
 assert('wait' in await gate.run('story',async()=>{calls++;}));complete();await first;
 assert('wait' in await gate.run('story',async()=>{calls++;}));assert.equal(calls,1);
 now=5000;assert('value' in await gate.run('story',async()=>{calls++;}));assert.equal(calls,2);
});
test('429 suspends all recovery on that story for a minute, including another inspector',async()=>{
 let now=0,calls=0;const gate=createFoundationRecoveryGate(()=>now);
 await assert.rejects(gate.run('story',async()=>{calls++;throw {statusCode:429};}));
 now=59000;assert('wait' in await gate.run('story',async()=>{calls++;}));assert.equal(calls,1);
 now=60000;assert('value' in await gate.run('story',async()=>{calls++;}));assert.equal(calls,2);
});
test('transient failures back off and errors retain actionable server conflict messages',async()=>{
 let now=0;const gate=createFoundationRecoveryGate(()=>now);
 await assert.rejects(gate.run('story',async()=>{throw Error('offline');}));
 now=9999;assert('wait' in await gate.run('story',async()=>0));now=10000;
 await assert.rejects(gate.run('story',async()=>{throw Error('offline');}));now=29999;
 assert('wait' in await gate.run('story',async()=>0));
 assert.equal(foundationRecoveryMessage({statusCode:409,message:'Choose a facial reference first.'}),'Choose a facial reference first.');
});
test('completed and exhausted requests stop automatic recovery instead of polling forever',()=>{
 assert.equal(canAutomaticallyRecoverFoundation('completed',0),false);
 assert.equal(canAutomaticallyRecoverFoundation('review-required',3),true);
 assert.equal(canAutomaticallyRecoverFoundation('review-required',4),false);
 assert.equal(canAutomaticallyRecoverFoundation('pending',11),true);
 assert.equal(canAutomaticallyRecoverFoundation('pending',12),false);
});

test('background warning needs repeated failures and an active request, and clears after success',()=>{
 assert.equal(foundationObservationWarning(500,1,true),'');assert.equal(foundationObservationWarning(500,4,false),'');assert.equal(foundationObservationWarning(429,0,true),'');
 assert.match(foundationObservationWarning(500,2,true),/active reference/);assert.match(foundationObservationWarning(429,2,true),/temporarily paused/);assert.equal(foundationObservationWarning(200,0,true),'');
});
