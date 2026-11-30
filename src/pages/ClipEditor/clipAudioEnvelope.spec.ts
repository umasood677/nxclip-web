import {test} from 'node:test';import assert from 'node:assert/strict';
import {clipAudioEnvelope} from './clipAudioEnvelope';
test('SFX preview fade timing matches the shared export envelope and commentary keeps its decoded tail',()=>{
  const cue={id:'sfx',type:'foley' as const,startMs:1000,endMs:2000,fadeInMs:200,fadeOutMs:200};
  assert.equal(clipAudioEnvelope(cue,900),0);assert.equal(clipAudioEnvelope(cue,1000),0);assert.equal(clipAudioEnvelope(cue,1100),.5);assert.equal(clipAudioEnvelope(cue,1500),1);assert.equal(clipAudioEnvelope(cue,1900),.5);assert.equal(clipAudioEnvelope(cue,2000),0);
  assert.equal(clipAudioEnvelope({...cue,type:'voice'},2500,2),1);
});
