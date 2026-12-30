import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {queueAnimationDecision} from './animationDecision';

function fixture(){
 const reviewed={id:'story',version:7,shots:['a','b'].map(shotId=>({directionId:'dir',shotId,animation:{id:shotId}}))} as unknown as StoryProductionWorkspace;
 let current=reviewed;
 const writes={current:Promise.resolve()},locks=new Map<string,'approve'|'unapprove'>(),requests:string[]=[];
 const submit=(id:string,fail=false)=>queueAnimationDecision(writes,locks,()=>{},reviewed,()=>current,'dir',id,'approve',async version=>{
  requests.push(id+version);
  if(fail)throw Error('offline');
  return {...current,version:version+1};
 },next=>{current=next;});
 return {submit,requests,locks,replace(){current={...reviewed,shots:reviewed.shots.slice(1)};}};
}

test('two rapid approvals use successive versions, ignore double clicks and release each lock',async()=>{
 const {submit,requests,locks}=fixture();
 const first=submit('a'),duplicate=submit('a'),second=submit('b');
 assert.equal(locks.size,2);
 assert.deepEqual(await Promise.all([first,duplicate,second]),[true,false,true]);
 assert.deepEqual(requests,['a7','b8']);
 assert.equal(locks.size,0);
});
test('failed approval releases its lock without consuming the next version',async()=>{
 const {submit,requests,locks}=fixture();
 await assert.rejects(submit('a',true),/offline/);
 assert.equal(locks.size,0);
 await submit('b');
 assert.deepEqual(requests,['a7','b7']);
});
test('do not approve a shot removed after review',async()=>{
 const {submit,requests,replace}=fixture();
 const request=submit('a');
 replace();
 await assert.rejects(request,/changed/);
 assert.deepEqual(requests,[]);
});
