import {rebaseAudioAutomation} from './audioAutomation';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {clipAudioEnvelope,clipDuckingWindows} from './clipAudioEnvelope';
test('SFX preview fade timing matches the shared export envelope and commentary keeps its decoded tail',()=>{
  const cue={id:'sfx',type:'foley' as const,startMs:1000,endMs:2000,fadeInMs:200,fadeOutMs:200};
  assert.equal(clipAudioEnvelope(cue,900),0);assert.equal(clipAudioEnvelope(cue,1000),0);assert.equal(clipAudioEnvelope(cue,1100),.5);assert.equal(clipAudioEnvelope(cue,1500),1);assert.equal(clipAudioEnvelope(cue,1900),.5);assert.equal(clipAudioEnvelope(cue,2000),0);
  assert.equal(clipAudioEnvelope({...cue,type:'voice'},2500,2),1);
});

test('inherited music uses saved ducking gain and smooth attack/release after a source trim',()=>{
 const windows=clipDuckingWindows([{type:'voice',startMs:1000,endMs:2000,enabled:true,volume:1}],'music',[{trigger:'commentary',targets:['music'],gainDb:-6,attackMs:100,releaseMs:200}]);
 const cue={id:'bed',type:'music' as const,startMs:0,endMs:3000,sourceInMs:500,gainEnvelope:[{startMs:0,endMs:500,gain:0}],duckWindows:windows};
 assert.equal(clipAudioEnvelope(cue,200),0);assert.equal(clipAudioEnvelope(cue,800),1);assert.ok(Math.abs(clipAudioEnvelope(cue,950)-.75059)<.001);assert.ok(Math.abs(clipAudioEnvelope(cue,1500)-.50119)<.001);assert.ok(Math.abs(clipAudioEnvelope(cue,2100)-.75059)<.001);assert.equal(clipAudioEnvelope(cue,2300),1);
 assert.deepEqual(clipDuckingWindows([{type:'voice',startMs:0,endMs:100,volume:0}],'music',[{trigger:'commentary',targets:['music'],gainDb:-6}]),[]);
});

test('moving an inherited audio note retains source offset and rebases its silence automation on save and reopen',()=>{
 const cue={id:'score',type:'music' as const,startMs:1000,endMs:3000,sourceInMs:450,gainDb:-6,enabled:true,gainEnvelope:[{startMs:1000,endMs:2000,gain:0},{startMs:2000,endMs:3000,gain:1}]};
 const moved=rebaseAudioAutomation([cue],[{...cue,startMs:2000,endMs:4000}]);const restored=JSON.parse(JSON.stringify(moved));assert.equal(restored[0].sourceInMs,450);assert.deepEqual(restored[0].gainEnvelope,[{startMs:2000,endMs:3000,gain:0},{startMs:3000,endMs:4000,gain:1}]);assert.equal(restored[0].gainDb,-6);
});
