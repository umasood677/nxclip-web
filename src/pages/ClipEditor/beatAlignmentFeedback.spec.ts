import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assessBeatAlignment,measuredSourceBound,musicEvidenceKey} from './beatAlignmentFeedback';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import type {ManualTimeline} from './manualTimeline';
const state:ManualTimeline={sources:[{instanceId:'a',contentId:'one',order:0,inMs:0,outMs:3000},{instanceId:'b',contentId:'two',order:1,inMs:500,outMs:3500}],transitions:[{afterIndex:0,type:'crossfade',durationMs:400,preserveDuration:true}]};
test('alignment distinguishes available edits, already aligned joins and insufficient source footage',()=>{
 const before=structuredClone(state);
 assert.equal(assessBeatAlignment(state,0,3000,{one:5000,two:5000}).status,'already');
 const blocked=assessBeatAlignment(state,0,3200,{one:3000,two:5000});
 assert.equal(blocked.status,'blocked');assert.match(blocked.message,/more footage/);
 const available=assessBeatAlignment(state,0,3200,{one:5000,two:5000});
 assert.equal(available.status,'ready');
 if(available.status==='ready')assert.equal(clipTransitionPlan(available.next.sources,available.next.transitions).durationFrames,180);
 assert.deepEqual(state,before);
});
test('measured duration restores trimmed source handles, including silent media',()=>{
 assert.equal(measuredSourceBound(3000,3000,5000),5000);
 assert.equal(measuredSourceBound(5000,3000,undefined),5000);
 assert.equal(measuredSourceBound(undefined,3000,NaN),3000);
});
test('paired trim edits retain music evidence while music, speed or total duration changes invalidate it',()=>{
 const next=assessBeatAlignment(state,0,3200,{one:5000,two:5000});
 assert.equal(next.status,'ready');if(next.status!=='ready')return;
 const timing={startMs:0,endMs:6000};
 const key=musicEvidenceKey('/music?trackId=11',timing,1,180);
 assert.equal(musicEvidenceKey('/music?trackId=11',timing,1,clipTransitionPlan(next.next.sources,next.next.transitions).durationFrames),key);
 assert.notEqual(musicEvidenceKey('/music?trackId=12',timing,1,180),key);
 assert.notEqual(musicEvidenceKey('/music?trackId=11',timing,2,180),key);
 assert.notEqual(musicEvidenceKey('/music?trackId=11',timing,1,181),key);
});
