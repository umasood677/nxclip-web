import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paidVideoRequest } from './videoGenerationRequest';

const source={sourceId:'owned-image',sourceVersion:'2026-11-19T10:00:00.000Z',prompt:'Slow cinematic motion',durationSec:6};
test('paid video retries reuse the exact request identity and source version',()=>{
  const first=paidVideoRequest(source,null,()=> 'request-1');
  const retry=paidVideoRequest({...source,prompt:' Slow cinematic motion '},first.identity,()=>{throw new Error('Must reuse intent');});
  assert.deepEqual(retry.authorization,{allowPaidProvider:true,requestId:'request-1',expectedSourceVersion:source.sourceVersion});
});
test('a changed source or instruction produces a separate explicit request',()=>{
  const first=paidVideoRequest(source,null,()=> 'request-1');
  for(const change of [{sourceVersion:'2026-11-19T10:01:00.000Z'},{prompt:'Camera drift'},{durationSec:8},{sourceId:'other-image'}]) {
    assert.equal(paidVideoRequest({...source,...change},first.identity,()=> 'request-2').authorization.requestId,'request-2');
  }
});
test('a missing or invalid saved source version cannot authorize video',()=>{
  assert.throws(()=>paidVideoRequest({...source,sourceVersion:''},null),/saved version/);
  assert.throws(()=>paidVideoRequest({...source,sourceVersion:'unsaved'},null),/saved version/);
});
test('provider or model changes require a separate confirmed intent, while legacy requests retain their identity',()=>{
  const first=paidVideoRequest({...source,providerId:'vertex',modelId:'approved-model'},null,()=> 'request-1');
  const retry=paidVideoRequest({...source,providerId:'vertex',modelId:'approved-model'},first.identity,()=>{throw new Error('Must recover the same intent');});
  assert.equal(retry.authorization.requestId,'request-1');
  assert.equal(paidVideoRequest({...source,providerId:'vertex',modelId:'changed-model'},first.identity,()=> 'request-2').authorization.requestId,'request-2');
});
