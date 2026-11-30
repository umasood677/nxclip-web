import {test} from 'node:test';
import assert from 'node:assert/strict';
import {automaticallyAlignBeats,automaticallyMatchJoins,combineAssistanceResults,junctionReviewFrame,sequenceDurationMs,protectedAudioEndMs} from './automaticTransitionAssistance';
import {fitAudioToSequence} from './libraryMusicTimeline';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import {createSequencePreview} from './sequencePreview';
import type {ManualTimeline} from './manualTimeline';
import type {FrameEvidence} from './transitionEvidence';
const state:ManualTimeline={sources:[{instanceId:'a',contentId:'left',order:0,inMs:0,outMs:3000},{instanceId:'b',contentId:'right',order:1,inMs:500,outMs:3500}],transitions:[{afterIndex:0,type:'slide',direction:'right',durationMs:400,preserveDuration:true}]};
const bounds={left:5000,right:5000};
function frame(colour:number):FrameEvidence{const pixels=new Uint8ClampedArray(8*8*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=pixels[i+1]=pixels[i+2]=colour;pixels[i+3]=255;}return {width:8,height:8,pixels};}
test('automatic beats stage valid nearest joins without mutating sources, effects or full duration',()=>{
 const before=structuredClone(state),result=automaticallyAlignBeats(state,[{timeMs:3200,strength:1},{timeMs:3500,strength:1}],bounds);
 assert.equal(result.changes[0].status,'changed');assert.equal(result.changes[0].afterMs,3200);
 assert.equal(clipTransitionPlan(result.state.sources,result.state.transitions).durationFrames,180);
 assert.deepEqual(result.state.transitions,state.transitions);assert.deepEqual(state,before);
 assert.equal(automaticallyAlignBeats(result.state,[{timeMs:3200,strength:1}],bounds).changes[0].status,'unchanged');
 assert.equal(automaticallyAlignBeats(state,[],bounds).changes[0].status,'skipped');
});
test('automatic beats skip unavailable footage and legacy timing without silently changing either',()=>{
 const full={...state,sources:state.sources.map(source=>({...source,inMs:0,outMs:3000}))};
 const result=automaticallyAlignBeats(full,[{timeMs:3200,strength:1}],{left:3000,right:3000});
 assert.equal(result.changes[0].status,'skipped');assert.equal(result.state,full);
 const legacy={...state,transitions:state.transitions.map(join=>({...join,preserveDuration:false}))};
 assert.equal(automaticallyAlignBeats(legacy,[{timeMs:3200,strength:1}],bounds).state,legacy);
});
test('automatic visual matching uses measured improvement and preserves transition options and timing',async()=>{
 const before=structuredClone(state),result=await automaticallyMatchJoins(state,bounds,1,async(id,times)=>times.map(time=>frame(id==='left'||time<450?0:255)),new AbortController().signal);
 assert.equal(result.changes[0].status,'changed');assert.equal(result.changes[0].afterMs,83*1000/30);
 assert.match(result.changes[0].reason,/improved/);assert.deepEqual(state,before);
 assert.deepEqual(result.state.transitions,state.transitions);
 assert.equal(clipTransitionPlan(result.state.sources,result.state.transitions).durationFrames,180);
});
test('no improvement leaves the join alone; no footage avoids decoding; cancellation never commits a partial result',async()=>{
 const unchanged=await automaticallyMatchJoins(state,bounds,1,async(_id,times)=>times.map(()=>frame(0)),new AbortController().signal);
 assert.equal(unchanged.state,state);assert.equal(unchanged.changes[0].status,'unchanged');
 const full={...state,sources:state.sources.map(source=>({...source,inMs:0,outMs:3000}))};
 const skipped=await automaticallyMatchJoins(full,{left:3000,right:3000},1,async()=>{assert.fail('must not decode footage without valid candidates');},new AbortController().signal);
 assert.equal(skipped.changes[0].status,'skipped');
 const controller=new AbortController();controller.abort();
 await assert.rejects(automaticallyMatchJoins(state,bounds,1,async()=>[],controller.signal),{name:'AbortError'});
});
test('combined assistance keeps beat timing instead of letting visual matching undo it',async()=>{
 const beats=automaticallyAlignBeats(state,[{timeMs:3200,strength:1}],bounds);
 const matches=await automaticallyMatchJoins(beats.state,bounds,1,async()=>{assert.fail('aligned joins must be kept');},new AbortController().signal,undefined,new Set([0]));
 const result=combineAssistanceResults(beats,matches);
 assert.equal(result.changes[0].afterMs,3200);assert.equal(result.changes[0].status,'changed');
});
test('review uses the unsaved junction and the effect center for legacy overlap without editing it',()=>{
 const draft=automaticallyAlignBeats(state,[{timeMs:3200,strength:1}],bounds).state;
 assert.equal(junctionReviewFrame(draft,0),96);assert.equal(junctionReviewFrame(state,0),90);
 const legacy={...state,transitions:state.transitions.map(join=>({...join,preserveDuration:false}))};
 assert.equal(junctionReviewFrame(legacy,0),84);
 // The actual sequence player reviews this draft clock, at every supported test speed.
 for(const speed of [.5,1,2]){
  let clock=0;const video={currentTime:0,readyState:2,playbackRate:1,play:async()=>{},pause:()=>{}};
  const preview=createSequencePreview({video:()=>video,source:()=>video,clock:ms=>{clock=ms;},playing:()=>{},error:message=>assert.fail(message)});
  preview.configure(draft.sources,draft.transitions,speed);preview.seek(junctionReviewFrame(draft,0)*1000/30);
  assert.equal(clock/speed,3200/speed);assert.equal(preview.activeIndex(),1);assert.equal(video.currentTime,.7);
 }
});

test('automatic preparation aligns full-length clips by trimming edges and exposes the shorter result',()=>{
 const full={...state,sources:state.sources.map(source=>({...source,inMs:0,outMs:3000}))},before=structuredClone(full);
 const result=automaticallyAlignBeats(full,[{timeMs:2900,strength:1}],{left:3000,right:3000},1,{prepareFootage:true});
 assert.equal(result.changes[0].status,'changed');assert.equal(result.changes[0].afterMs,2900);
 assert.equal(sequenceDurationMs(result.state),5900);assert.match(result.changes[0].reason,/Automatically trimmed 0.10/);
 assert.deepEqual(result.state.transitions,full.transitions);assert.deepEqual(full,before);
 const legacy={...full,transitions:full.transitions.map(join=>({...join,preserveDuration:false}))};
 const legacyResult=automaticallyAlignBeats(legacy,[{timeMs:2700,strength:1}],{left:3000,right:3000},1,{prepareFootage:true});
 assert.equal(legacyResult.changes[0].afterMs,2700);assert.equal(sequenceDurationMs(legacyResult.state),5500);
 assert.deepEqual(legacyResult.state.transitions,legacy.transitions);
});

test('automatic preparation protects speech, sound effects and the total trim budget',()=>{
 const full={...state,sources:state.sources.map(source=>({...source,inMs:0,outMs:3000}))};
 const protectedEnd=protectedAudioEndMs([{type:'voice',enabled:true,endMs:6000},{type:'music',endMs:6000}],6000);
 assert.equal(protectedEnd,6000);
 const result=automaticallyAlignBeats(full,[{timeMs:2900,strength:1}],{left:3000,right:3000},1,{prepareFootage:true,minimumDurationMs:protectedEnd});
 assert.equal(result.state,full);assert.equal(result.changes[0].status,'skipped');
 assert.equal(automaticallyAlignBeats(full,[{timeMs:2000,strength:1}],{left:3000,right:3000},1,{prepareFootage:true}).state,full);
});

test('automatic matching can prepare missing handles but only keeps a measured improvement',async()=>{
 const full={...state,sources:state.sources.map(source=>({...source,inMs:0,outMs:3000}))};
 const result=await automaticallyMatchJoins(full,{left:3000,right:3000},1,async(id,times)=>times.map(time=>frame(id==='right'||time<2800?0:255)),new AbortController().signal,undefined,undefined,{prepareFootage:true});
 assert.equal(result.changes[0].status,'changed');assert.equal(sequenceDurationMs(result.state),5733.333333333333);
 assert.deepEqual(result.state.transitions,full.transitions);
});

test('shorter proposed playback fits background music fades without cutting protected audio',()=>{
 const row={type:'music',startMs:0,endMs:6000,fadeOutMs:1000};
 assert.deepEqual(fitAudioToSequence([row],5900),[{...row,endMs:5900,fadeInMs:0}]);
 assert.equal(row.endMs,6000);
 assert.throws(()=>fitAudioToSequence([{...row,type:'voice',enabled:true}],5900),/cut off commentary/);
});
