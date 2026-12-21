import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectorExecutionObserver} from './directorExecutionObserver';

const request={projectId:'project',requestId:'request',action:'develop'};
function harness(read:(signal:AbortSignal)=>Promise<{status:string;requiresReview?:boolean;result?:unknown;execution?:{phase:string}}>){
 const tasks:Array<{callback:()=>void;delay:number;cancelled:boolean}>=[];
 let hidden=false,calls=0;
 const observe=createDirectorExecutionObserver({read:(_request,signal)=>{calls++;return read(signal);},schedule:(callback,delay)=>{const task={callback,delay,cancelled:false};tasks.push(task);return()=>{task.cancelled=true;};},hidden:()=>hidden});
 return {observe,tasks,get calls(){return calls;},set hidden(value:boolean){hidden=value;},async tick(){const task=tasks.find(value=>!value.cancelled);assert.ok(task);task.cancelled=true;task.callback();await new Promise<void>(resolve=>setImmediate(resolve));},pending:()=>tasks.filter(value=>!value.cancelled)};
}

test('observation stops on completed results without another status read',async()=>{
 let index=0;const labels:string[]=[];
 const runtime=harness(async()=>index++?{status:'completed',result:{documents:[]}}:{status:'processing',execution:{phase:'validating'}});
 runtime.observe(request,label=>labels.push(label));assert.equal(runtime.pending()[0].delay,5000);
 await runtime.tick();assert.deepEqual(labels,['Validating story structure']);assert.equal(runtime.pending().length,1);
 await runtime.tick();assert.equal(runtime.calls,2);assert.equal(runtime.pending().length,0);
});

test('429 pauses observation for a full throttle window and transient failures back off',async()=>{
 let index=0;const runtime=harness(async()=>{throw {statusCode:index++?503:429};});
 const stop=runtime.observe(request,()=>{});
 await runtime.tick();assert.equal(runtime.pending()[0].delay,60000);
 await runtime.tick();assert.equal(runtime.pending()[0].delay,20000);
 await runtime.tick();assert.equal(runtime.pending()[0].delay,40000);
 stop();assert.equal(runtime.pending().length,0);
});

test('same request shares one observer and final unsubscribe aborts in-flight status',async()=>{
 let signal:AbortSignal|undefined;
 const runtime=harness(current=>{signal=current;return new Promise(()=>{});});
 const first=runtime.observe(request,()=>{}),second=runtime.observe(request,()=>{});
 assert.equal(runtime.pending().length,1);await runtime.tick();assert.equal(runtime.calls,1);assert.equal(runtime.pending().length,0);
 first();assert.equal(signal?.aborted,false);second();assert.equal(signal?.aborted,true);
});

test('hidden pages do not poll and terminal failures or review outcomes stop observation',async()=>{
 for(const result of [{status:'failed'},{status:'processing',requiresReview:true},{status:'not-submitted'}]){
  const runtime=harness(async()=>result);runtime.hidden=true;runtime.observe(request,()=>{});
  await runtime.tick();assert.equal(runtime.calls,0);assert.equal(runtime.pending()[0].delay,10000);
  runtime.hidden=false;await runtime.tick();assert.equal(runtime.calls,1);assert.equal(runtime.pending().length,0);
 }
});

test('stopping an old terminal subscription cannot cancel a newer observer',async()=>{
 const runtime=harness(async()=>({status:'completed'}));const oldStop=runtime.observe(request,()=>{});
 await runtime.tick();runtime.observe(request,()=>{});oldStop();assert.equal(runtime.pending().length,1);
});

test('direction observers expose actual backend checkpoints for workflow progress',async()=>{
 const runtime=harness(async()=>({status:'processing',execution:{phase:'validating'}})),phases:Array<string|undefined>=[];
 runtime.observe({...request,action:'directions'},(_label,phase)=>phases.push(phase));await runtime.tick();assert.deepEqual(phases,['validating']);
});
