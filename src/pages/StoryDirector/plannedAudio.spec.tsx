import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {plannedAudioSelection} from './plannedAudio';
import {PlannedAudioAction} from './PlannedAudioAction';
import {StoryAudioBrief} from './StoryAudioBrief';

function fixture(){
 const direction=createStoryExample('beauty');
 direction.audioPlan={musicDirection:'Existing score',soundDesign:'Soft ambience',continuityRules:[],voices:[{speakerId:'narrator',characteristics:'Female calm reflective',language:'en-US',pace:'slow',emotionalArc:'Reflective'}]};
 for(const shot of direction.shots){shot.narration='A quiet memory.';shot.dialogue=[];}
 const board={master:{id:'master'},shots:direction.shots.map(shot=>({directionId:direction.id,shotId:shot.id,animation:{id:'saved-'+shot.id},animationAudioMode:'silent',animationApproval:{id:'approval'}})),audioVoices:[],voiceTracks:[]} as unknown as StoryProductionWorkspace;
 return {direction,board};
}
test('shot, scene and full-story scope select only their planned lines, independent of silent animations',()=>{
 const {direction,board}=fixture(),before=JSON.stringify(board);
 const shot=direction.shots[0];
 assert.equal(plannedAudioSelection(direction,board,{kind:'shot',id:shot.id}).pending.length,1);
 assert.equal(plannedAudioSelection(direction,board,{kind:'scene',id:shot.sceneId}).pending.length,1);
 const story=plannedAudioSelection(direction,board,{kind:'story',id:direction.id});
 assert.equal(story.pending.length,direction.shots.length);assert.equal(story.pending[0].voiceId,'calm-female');assert.equal(JSON.stringify(board),before);
 assert.throws(()=>plannedAudioSelection(direction,board,{kind:'shot',id:'missing'}),/existing shot/);
});
test('saved audio is reused; pending, failed and stale lines are not charged as new generation',()=>{
 const {direction,board}=fixture();
 board.voiceTracks=[
  {directionId:direction.id,lineId:`shot:${direction.shots[0].id}:narration`,status:'completed',audio:{id:'ready'}},
  {directionId:direction.id,lineId:`shot:${direction.shots[1].id}:narration`,status:'pending'},
  {directionId:direction.id,lineId:`shot:${direction.shots[2].id}:narration`,status:'review-required'},
  {directionId:direction.id,lineId:`shot:${direction.shots[3].id}:narration`,status:'completed',audio:{id:'stale'},reviewReason:'script-changed'},
 ] as unknown as StoryProductionWorkspace['voiceTracks'];
 const result=plannedAudioSelection(direction,board,{kind:'story',id:direction.id});
 assert.equal(result.reused,1);assert.equal(result.blocked,3);assert.equal(result.pending.length,2);
 assert.deepEqual(result.pending.map(line=>line.lineId),direction.shots.slice(4).map(shot=>`shot:${shot.id}:narration`));
});
test('scene-spanning narration is selected once with its complete timing and persistent quality',()=>{
 const {direction,board}=fixture(),first=direction.shots[0],second=direction.shots[1];delete first.narration;delete second.narration;
 direction.scenes[0].audioPlan={treatment:'narration',voiceStatus:'planned',voices:[],narration:[{id:'shared',speakerId:'narrator',text:'A continuous memory.',shotIds:[first.id,second.id],scope:'story',startOffsetFrames:0,endOffsetFrames:250,pace:'slow',emotionalDelivery:'Reflective'}],musicDirection:'',environmentDirection:'',pauses:'',audioDirection:''};
 board.audioVoices=[{directionId:direction.id,speakerId:'narrator',voiceId:'warm-female',quality:'premium',languageCode:'en-US'}];
 const shot=plannedAudioSelection(direction,board,{kind:'shot',id:first.id});assert.equal(shot.pending.length,1);assert.equal(shot.shared,1);assert.equal(shot.pending[0].quality,'premium');
 const all=plannedAudioSelection(direction,board,{kind:'story',id:direction.id});assert.equal(all.pending.filter(line=>line.lineId.endsWith(':shared')).length,1);assert.equal(all.shared,0);
});
test('each Audio tab exposes Generate Planned Audio and an all-reused scope cannot start generation',()=>{
 const {direction,board}=fixture();
 for(const scope of ['shot','scene','story'] as const){
  const html=renderToStaticMarkup(<StoryAudioBrief initialScope={scope} direction={direction} workspace={board} voiceTracks={[]} sceneId={direction.scenes[0].id} shotId={direction.shots[0].id} onGenerateVoice={()=>{}}/>);
  assert.match(html,new RegExp(`Generate Planned Audio for ${scope==='story'?'full story':scope}`));assert.match(html,/Review cost before generation/);
 }
 const html=renderToStaticMarkup(<PlannedAudioAction scope="story" selection={{pending:[],reused:6,blocked:0,total:6,shared:0}} busy={false} onGenerate={()=>{throw Error('Must not generate');}}/>);
 assert.match(html,/<button[^>]*disabled/);assert.match(html,/Planned speech is ready/);assert.match(html,/is-success/);assert.doesNotMatch(html,/missing ·/);
});

test('explicit narration editing is available at each scope independently of AI refinement',()=>{
 const {direction,board}=fixture();let saves=0;
 for(const scope of ['shot','scene','story'] as const){const html=renderToStaticMarkup(<StoryAudioBrief initialScope={scope} direction={direction} workspace={board} voiceTracks={[]} sceneId={direction.scenes[0].id} shotId={direction.shots[0].id} onEditNarration={async()=>{saves++;}}/>);assert.match(html,new RegExp(`Edit narration for ${scope==='story'?'full story':scope}`));assert.doesNotMatch(html,/Refine .* sound/);}
 assert.equal(saves,0);
});

test('disabled scopes explain the exact next step without exposing internal generation counts',()=>{let calls=0;const render=(selection:Parameters<typeof PlannedAudioAction>[0]['selection'])=>renderToStaticMarkup(<PlannedAudioAction scope="scene" selection={selection} busy={false} onGenerate={()=>calls++} onReview={()=>calls++}/>);const empty=render({pending:[],blocked:0,reused:0,total:0,shared:0}),review=render({pending:[],blocked:1,reused:0,total:1,shared:0});assert.match(empty,/Add narration to generate speech/);assert.match(empty,/is-info/);assert.match(empty,/<button[^>]*disabled/);assert.match(review,/A saved recording needs review/);assert.match(review,/Review saved narration/);assert.match(review,/<button[^>]*disabled/);assert.doesNotMatch(review,/0 missing|0 reused|Missing lines can/);assert.equal(calls,0);const pending=render({pending:[{lineId:'one',voiceId:'calm-female'}],blocked:0,reused:0,total:1,shared:0});assert.match(pending,/1 line ready/);assert.doesNotMatch(pending,/<button[^>]*disabled/);});
test('pending replacements and retained candidates require review instead of reporting all speech ready',()=>{const {direction,board}=fixture(),id=direction.shots[0].id,lineId=`shot:${id}:narration`;for(const extra of [{replacementRequest:{requestId:'pending',status:'pending'}},{candidate:{requestId:'saved'}}]){board.voiceTracks=[{directionId:direction.id,lineId,status:'completed',audio:{id:'original'},...extra}] as StoryProductionWorkspace['voiceTracks'];const result=plannedAudioSelection(direction,board,{kind:'shot',id});assert.equal(result.reused,0);assert.equal(result.blocked,1);assert.deepEqual(result.reviewLineIds,[lineId]);assert.equal(result.pending.length,0);}});

test('manual editing is attached to each narration and broad sound refinement stays in its own heading',()=>{const {direction,board}=fixture(),shot=direction.shots[0],scene=direction.scenes[0],html=renderToStaticMarkup(<StoryAudioBrief initialScope="scene" direction={direction} workspace={board} sceneId={scene.id} shotId={shot.id} onEditNarration={async()=>{}} onRefineScope={()=>{}} onRefine={()=>{}}/>);assert.match(html,/sa-narration-copy/);assert.match(html,/sa-narration-edit-icon/);assert.ok(html.includes(`data-edit-narration="shot:${shot.id}:narration"`));assert.doesNotMatch(html,/class="sa-narration-edit-actions"/);assert.match(html,/sa-sound-heading-actions/);assert.match(html,/aria-label="Refine scene sound"/);assert.match(html,/aria-label="Refine this narration"/);});
test('empty scene retains a local Add narration action after removing the global edit row',()=>{const {direction,board}=fixture();for(const shot of direction.shots){delete shot.narration;shot.dialogue=[];}const scene=direction.scenes[0],html=renderToStaticMarkup(<StoryAudioBrief initialScope="scene" direction={direction} workspace={board} sceneId={scene.id} shotId={direction.shots[0].id} onEditNarration={async()=>{}}/>);assert.match(html,/sa-add-narration/);assert.match(html,/aria-label="Add narration for scene"/);assert.doesNotMatch(html,/class="sa-narration-edit-actions"/);});

test('voice progress follows the active line and clears after execution',()=>{
 const {direction,board}=fixture(),shot=direction.shots[0];
 for(const initialScope of ['scene','shot'] as const){
  const render=(generatingLineId?:string)=>renderToStaticMarkup(<StoryAudioBrief initialScope={initialScope} direction={direction} workspace={board} sceneId={shot.sceneId} shotId={shot.id} generatingLineId={generatingLineId}/>);
  const active=render('shot:'+shot.id+':narration');
  assert.match(active,/sa-generating-voice/);
  assert.match(active,/Generating voice…/);
  assert.doesNotMatch(render('another-line'),/sa-generating-voice/);
  assert.doesNotMatch(render(),/sa-generating-voice/);
 }
});
