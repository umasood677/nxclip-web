import {test} from 'node:test';
import assert from 'node:assert/strict';
import {animationSpeechPlan,runAnimationThenSpeech} from './animationAudio';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

test('all selected animations finish before the first voice; creative and silent invoke no voice work',async()=>{
 const order:string[]=[];
 await runAnimationThenSpeech([async()=>{order.push('clip1');},async()=>{order.push('clip2');}],['voice1','voice2'],async voice=>{order.push(voice);});
 assert.deepEqual(order,['clip1','clip2','voice1','voice2']);
 for(const mode of ['creative','silent']){const events:string[]=[];await runAnimationThenSpeech([async()=>{events.push(mode);}],[],async()=>{throw Error('No voice authorized');});assert.deepEqual(events,[mode]);}
});
test('a voice failure keeps completed animation work, stops later voices and never replays generation',async()=>{
 let animations=0,voices=0;
 const result=await runAnimationThenSpeech([async()=>{animations++;}],['first','second'],async()=>{voices++;throw Error('Voice timing failed');});
 assert.equal(animations,1);assert.equal(voices,1);assert.equal(result.completed,0);assert.equal(result.failed,'first');
});
test('failed or uncertain animation prevents every voice submission',async()=>{
 let voices=0;
 await assert.rejects(runAnimationThenSpeech([async()=>{throw Error('Check animation');}],['voice'],async()=>{voices++;}));assert.equal(voices,0);
});
test('scene-spanning speech is quoted once with the planned female identity; ready lines are reused',()=>{
 const direction=createStoryExample('beauty'),shots=direction.shots.slice(0,2);
 direction.audioPlan={musicDirection:'Quiet',soundDesign:'Rain',continuityRules:[],voices:[{speakerId:'narrator',characteristics:'Female calm sophisticated reflective',language:'en-US',pace:'slow',emotionalArc:'Resolve'}]};
 for(const shot of direction.shots){delete shot.narration;shot.dialogue=[];}
 direction.scenes[0].audioPlan={treatment:'narration',voiceStatus:'planned',voices:[],narration:[{id:'line',text:'A quiet memory.',speakerId:'narrator',shotIds:shots.map(shot=>shot.id),startOffsetFrames:0,endOffsetFrames:90,pace:'slow',emotionalDelivery:'reflective'}],musicDirection:'',environmentDirection:'',pauses:'',audioDirection:''};
 const board={voiceTracks:[],audioVoices:[]} as unknown as StoryProductionWorkspace;
 const planned=animationSpeechPlan(direction,board,shots.map(shot=>shot.id));assert.equal(planned.pending.length,1);assert.equal(planned.pending[0].voiceId,'calm-female');
 board.voiceTracks=[{directionId:direction.id,lineId:planned.pending[0].lineId,status:'completed',audio:{id:'ready'}}] as unknown as StoryProductionWorkspace['voiceTracks'];
 assert.equal(animationSpeechPlan(direction,board,shots.map(shot=>shot.id)).pending.length,0);
 assert.equal(animationSpeechPlan(direction,board,shots.map(shot=>shot.id)).reused,1);
 board.voiceTracks![0].status='review-required';
 assert.throws(()=>animationSpeechPlan(direction,board,shots.map(shot=>shot.id)),/Check its saved request/);
});
