import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addRequestedTransition,resizeJunctionTransition} from './requestedTransition';
import {clipTransitionPlan,compileClipJoinFilters} from '@/lib/storyCore/contracts/clip-transitions';
const state={sources:[{instanceId:'source',contentId:'owned-video',order:0,inMs:1000,outMs:7000}],transitions:[]};
test('adding an AI suggestion creates a pending editable split and compiled join without changing source media',()=>{const added=addRequestedTransition(state,{id:'right',timeMs:3000,type:'crossfade',durationMs:400});assert.equal(state.sources.length,1);assert.equal(added.state.sources.length,2);assert.ok(added.state.sources.every(source=>source.contentId==='owned-video'));assert.equal(added.state.sources[0].outMs,4000);assert.equal(added.state.sources[1].inMs,4000);const plan=clipTransitionPlan(added.state.sources,added.state.transitions);assert.equal(plan.durationFrames,180);assert.match(compileClipJoinFilters(plan).filter,/xfade=transition=fade/);});
test('existing joins are edited rather than creating duplicate source clips',()=>{const first=addRequestedTransition(state,{id:'right',timeMs:3000,type:'crossfade',durationMs:400});const offset=clipTransitionPlan(first.state.sources,first.state.transitions).joins[0].offsetFrame*1000/30;const next=addRequestedTransition(first.state,{id:'unused',timeMs:offset,type:'flash',durationMs:200});assert.equal(next.state.sources.length,2);assert.equal(next.state.transitions[0].type,'flash');});
test('unsupported effects and invalid time/duration are rejected',()=>{for(const request of [{id:'r',timeMs:0,type:'fade',durationMs:400},{id:'r',timeMs:3000,type:'invented',durationMs:400},{id:'r',timeMs:3000,type:'fade',durationMs:5000}])assert.throws(()=>addRequestedTransition(state,request as never));});
test('output time maps through playback speed to the immutable source range',()=>{const next=addRequestedTransition(state,{id:'right',timeMs:1000,type:'fade',durationMs:400},2);assert.equal(next.state.sources[0].outMs,3000);assert.equal(next.state.transitions[0].durationMs,800);});

test('rejects a transition that would be silently shortened by a clip boundary',()=>{assert.throws(()=>addRequestedTransition(state,{id:'right',timeMs:100,type:'fade',durationMs:400}),/shorter transition/);});

test('resizing a transition preserves its junction and every source trim',()=>{
 const first=addRequestedTransition(state,{id:'right',timeMs:3000,type:'crossfade',durationMs:400}).state;
 const resized=resizeJunctionTransition(first,0,800);
 const plan=clipTransitionPlan(resized.sources,resized.transitions);
 assert.equal(resized.sources,first.sources);assert.equal(plan.durationFrames,180);
 assert.equal(plan.joins[0].offsetFrame,90);assert.equal(plan.joins[0].transitionStartFrame,78);assert.equal(plan.joins[0].transitionEndFrame,102);
 assert.equal(first.transitions[0].durationMs,400);
});

test('duration adjustments use output playback speed without moving clip boundaries',()=>{
 const first=addRequestedTransition(state,{id:'right',timeMs:3000,type:'fade',durationMs:400}).state;
 const resized=resizeJunctionTransition(first,0,300,2);
 const plan=clipTransitionPlan(resized.sources,resized.transitions);
 assert.equal(plan.joins[0].offsetFrame,90);assert.equal(plan.joins[0].durationFrames,18);assert.equal(resized.sources,first.sources);
 assert.match(compileClipJoinFilters(plan).filter,/duration=0.600000000/);
});

test('unsupported durations reject rather than trimming or moving footage',()=>{
 const first=addRequestedTransition(state,{id:'right',timeMs:3000,type:'fade',durationMs:400}).state;
 for(const duration of [-1,0,30,1400,NaN])assert.throws(()=>resizeJunctionTransition(first,0,duration));
});
