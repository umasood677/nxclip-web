import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TIMELINE_TRANSITION_OPTIONS,selectedTransitionDuration} from './timelineTransitionOptions';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
test('choosing an effect after a zero-duration cut gives it visible duration',()=>{assert.equal(selectedTransitionDuration('crossfade',0),400);assert.equal(selectedTransitionDuration('cut',400),0);assert.equal(selectedTransitionDuration('wipe',800),800);});
test('all offered transitions compile to the shared render contract',()=>{for(const type of TIMELINE_TRANSITION_OPTIONS){const plan=clipTransitionPlan([{order:0,inMs:0,outMs:2000},{order:1,inMs:0,outMs:2000}],[{afterIndex:0,type,durationMs:selectedTransitionDuration(type,0),preserveDuration:true}]);assert.equal(plan.durationFrames,120);assert.equal(plan.joins[0].durationFrames,type==='cut'?0:12);}});
