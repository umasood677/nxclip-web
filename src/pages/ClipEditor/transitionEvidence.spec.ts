import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detectAudioBeats,splitAtMeasuredBeat,alignJunctionToBeat,matchFrameScore,motionMatchScore,trackRegion,type FrameEvidence} from './transitionEvidence';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import type {ManualTimeline} from './manualTimeline';
test('measured impulses produce beat candidates while silence produces no invented beat grid',()=>{
 const sr=16000,samples=new Float32Array(sr*3);for(const at of [.5,1,1.5,2,2.5])for(let n=0;n<320;n++)samples[Math.round(at*sr)+n]=Math.sin(n*.5)*.8;
 const beats=detectAudioBeats(samples,sr);assert.ok(beats.length>=4);assert.ok(beats.every(b=>b.strength>0&&b.timeMs>=400));assert.deepEqual(detectAudioBeats(new Float32Array(sr),sr),[]);
});
test('explicit beat alignment preserves duration, order and source identity or rejects unavailable handles',()=>{
 const state={sources:[{instanceId:'a',contentId:'one',order:0,inMs:0,outMs:3000},{instanceId:'b',contentId:'two',order:1,inMs:500,outMs:3500}],transitions:[{afterIndex:0,type:'crossfade' as const,durationMs:400,preserveDuration:true}]};
 const next=alignJunctionToBeat(state,0,3200,{one:5000,two:5000});assert.equal(next.sources[0].outMs,3200);assert.equal(next.sources[1].inMs,700);assert.equal(clipTransitionPlan(next.sources,next.transitions).durationFrames,180);assert.deepEqual(state.sources.map(s=>s.instanceId),next.sources.map(s=>s.instanceId));assert.equal(state.sources[0].outMs,3000);assert.throws(()=>alignJunctionToBeat(state,0,100,{one:5000,two:5000}));
});
function frame(offset=0):FrameEvidence{const pixels=new Uint8ClampedArray(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4;const value=x>=16+offset&&x<40+offset&&y>=16&&y<40?((x-offset)*17+y*23)%255:0;pixels[i]=value;pixels[i+1]=value;pixels[i+2]=value;pixels[i+3]=255;}return {width:64,height:64,pixels};}
test('match evidence scores identical frames and consistent movement above mismatched composition',()=>{
 const a=frame(),b=frame(3);assert.equal(matchFrameScore(a,a).score,100);assert.ok(matchFrameScore(a,b).score<100);assert.equal(motionMatchScore(a,b,a,b),1);
});
test('tracking follows a textured selected region and refuses uncertain empty footage',()=>{
 const tracked=trackRegion([frame(),frame(1),frame(2),frame(3)],{x:.43,y:.43,size:.5});assert.equal(tracked.length,4);assert.equal(tracked[0].at,0);assert.equal(tracked[3].at,1);assert.ok(tracked[3].points[0].x>tracked[0].points[0].x);const blank={width:64,height:64,pixels:new Uint8ClampedArray(64*64*4)};assert.throws(()=>trackRegion([blank,blank],{x:.5,y:.5,size:.5}),/uncertain/);
});

test('adding a cut on a measured beat preserves the original clip range and full duration',()=>{
 const state={sources:[{instanceId:'one',contentId:'owned',order:0,inMs:1000,outMs:5000}],transitions:[]};
 const next=splitAtMeasuredBeat(state,1500,'two');assert.equal(next.sources.length,2);assert.equal(next.sources[0].outMs,2500);assert.equal(next.sources[1].inMs,2500);assert.equal(next.sources[1].outMs,5000);assert.equal(clipTransitionPlan(next.sources,next.transitions).durationFrames,120);assert.equal(state.sources.length,1);
});

test('beat cuts preserve incoming, outgoing and later transitions with all their settings',()=>{
 const state:ManualTimeline={sources:['a','b','c','d'].map((id,order)=>({instanceId:id,contentId:`media-${id}`,order,inMs:0,outMs:5000})),transitions:[
  {afterIndex:0,type:'slide',durationMs:400,preserveDuration:true,direction:'right'},
  {afterIndex:1,type:'crossfade',durationMs:500,preserveDuration:true,intensity:.65},
  {afterIndex:2,type:'flash',durationMs:300,preserveDuration:true},
 ]};
 const next=splitAtMeasuredBeat(state,7500,'b-second');
 assert.deepEqual(next.sources.map(source=>source.instanceId),['a','b','b-second','c','d']);
 assert.equal(next.sources[1].contentId,next.sources[2].contentId);
 assert.deepEqual(next.transitions,[state.transitions[0],{afterIndex:1,type:'cut'}, {...state.transitions[1],afterIndex:2},{...state.transitions[2],afterIndex:3}]);
 assert.equal(clipTransitionPlan(next.sources,next.transitions).durationFrames,600);
 const reopened=JSON.parse(JSON.stringify(next)) as ManualTimeline;
 assert.deepEqual(clipTransitionPlan(reopened.sources,reopened.transitions).joins.map(join=>join.durationFrames),[12,0,15,9]);
 assert.equal(state.sources.length,4);
 assert.throws(()=>splitAtMeasuredBeat(state,4933.333333,'too-close'),/farther from the existing transition/);
});
