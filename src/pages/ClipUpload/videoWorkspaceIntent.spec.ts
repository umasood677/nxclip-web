import {test} from 'node:test';import assert from 'node:assert/strict';
import {validVideoWorkspaceIntent,videoWorkspaceRequestId} from './videoWorkspaceIntent';
const intent='c44ce8a0-6c55-43b0-9e72-07733f639110';
test('workspace requests survive refresh and storage loss and explicit new workspace intents stay distinct',()=>{
  const first=videoWorkspaceRequestId(intent);assert.ok(validVideoWorkspaceIntent(first));assert.equal(videoWorkspaceRequestId(intent),first);
  assert.notEqual(videoWorkspaceRequestId('d44ce8a0-6c55-43b0-9e72-07733f639110'),first);
  assert.throws(()=>videoWorkspaceRequestId('not-an-intent'));
});
