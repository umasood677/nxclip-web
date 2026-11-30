import {timelineSourceSeekMs,timelineSourceFrameRange} from './timelinePlayhead';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import {timelinePlaybackFrame} from './timelinePlayhead';
const sources=[{instanceId:'left',contentId:'clip',order:0,inMs:0,outMs:5000},{instanceId:'right',contentId:'clip',order:1,inMs:5000,outMs:10000}];
const plan=clipTransitionPlan(sources,[{afterIndex:0,type:'flash',durationMs:800}]);
test('split-source playback resets at loop start even when the second clip was selected',()=>{
 assert.equal(timelinePlaybackFrame(plan,'clip',9900),273);
 assert.equal(timelinePlaybackFrame(plan,'clip',0,273),0);
 assert.equal(timelinePlaybackFrame(plan,'clip',1000,273),30);
 assert.equal(timelinePlaybackFrame(plan,'clip',5000),126);
});
test('playhead follows the actual source rather than an unrelated selected clip',()=>{
 const mixed=clipTransitionPlan([sources[0],{...sources[1],contentId:'other',inMs:0,outMs:5000}],[]);
 assert.equal(timelinePlaybackFrame(mixed,'other',1000),180);
 assert.equal(timelinePlaybackFrame(mixed,'clip',0,180),0);
 assert.equal(timelinePlaybackFrame(mixed,'unknown',1000),null);
});

test('rendered scrubbing accounts for both transition overlaps and source instances',()=>{
 const sources=[{contentId:'same',instanceId:'one',order:0,inMs:0,outMs:5000},{contentId:'same',instanceId:'two',order:1,inMs:5000,outMs:8000},{contentId:'same',instanceId:'three',order:2,inMs:8000,outMs:10000}];
 const plan=clipTransitionPlan(sources,[{afterIndex:0,type:'flash',durationMs:800},{afterIndex:1,type:'wipe',durationMs:400}]);
 assert.equal(timelineSourceSeekMs(plan,sources[1],5000),4200);
 assert.equal(timelineSourceSeekMs(plan,sources[2],8000),6800);
 assert.equal(timelineSourceSeekMs(plan,sources[2],8000,2),3400);
});


test('preserved joins stay on the 5.2s and 10.4s junctions and the last tile reaches 15.6s',()=>{
 const clips=[0,1,2].map(order=>({contentId:String(order),instanceId:String(order),order,inMs:0,outMs:5200}));
 const plan=clipTransitionPlan(clips,[{afterIndex:0,type:'flash',durationMs:400,preserveDuration:true},{afterIndex:1,type:'slide',durationMs:400,preserveDuration:true}]);
 const ranges=clips.map((_,index)=>timelineSourceFrameRange(plan,index));
 assert.deepEqual(ranges.map(r=>[r.start,r.end]),[[0,156],[156,312],[312,468]]);
 for(let i=0;i<plan.joins.length;i++){
  assert.equal(plan.joins[i].offsetFrame,ranges[i].end);
  assert.equal(plan.joins[i].offsetFrame,ranges[i+1].start);
  assert.equal(timelineSourceSeekMs(plan,clips[i+1],0),ranges[i+1].start*1000/30);
 }
 assert.equal(ranges.at(-1)!.end,plan.durationFrames);
 for(const speed of [.5,1,2])assert.equal(ranges.at(-1)!.end/30/speed,15.6/speed);
});

test('mixed legacy overlaps and preserved joins use the same geometry without cumulative drift',()=>{
 const clips=[0,1,2,3].map(order=>({order,inMs:0,outMs:3000}));
 const plan=clipTransitionPlan(clips,[{afterIndex:0,type:'crossfade',durationMs:400},{afterIndex:1,type:'wipe',durationMs:600,preserveDuration:true},{afterIndex:2,type:'cut'}]);
 const ranges=clips.map((_,index)=>timelineSourceFrameRange(plan,index));
 assert.equal(ranges[1].start,ranges[0].end-12);
 assert.equal(ranges[2].start,ranges[1].end);
 assert.equal(ranges[3].start,ranges[2].end);
 assert.equal(ranges[3].end,plan.durationFrames);
 assert.throws(()=>timelineSourceFrameRange(plan,-1));
});
