import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approveSavedMotionVersion } from './motionApproval';
test('motion reapproval sends only exact version/status and never rewrites the motion graph',async()=>{
  const calls:unknown[]=[];
  const api={getAnimated:async()=>({currentVersion:3,status:'draft'}),updateAnimated:async(id:string,body:{expectedVersion:number;status:'ready'})=>{calls.push({id,body});return {currentVersion:3,status:'ready'};}};
  assert.equal((await approveSavedMotionVersion(api,'owned-motion',3)).status,'ready');
  assert.deepEqual(calls,[{id:'owned-motion',body:{expectedVersion:3,status:'ready'}}]);
});
test('a stale motion preview cannot approve a newer saved version',async()=>{
  let updates=0;
  const api={getAnimated:async()=>({currentVersion:4,status:'draft'}),updateAnimated:async()=>{updates++;return {currentVersion:4,status:'ready'};}};
  await assert.rejects(()=>approveSavedMotionVersion(api,'owned-motion',3),/Reload and review/);assert.equal(updates,0);
});
