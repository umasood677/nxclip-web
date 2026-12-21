import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {productionProgress,productionRequestNotice,readyAnimationTimelineItems,animationRequestMessage} from './productionProgress';

test('animation queue groups only canonical shots in the current direction and retains pending replacements',()=>{
 const direction=createStoryExample('single'),ids=direction.timeline.tracks[0].items.map(item=>item.binding.shot.id);
 const board={shots:ids.map((shotId,index)=>({directionId:direction.id,shotId,visual:{id:'source'},visualApproval:{},...(index===1?{animation:{id:'clip'}}:{}),...(index===2?{animation:{id:'approved'},animationApproval:{}}:{}),...(index===3?{animation:{id:'previous'},animationApproval:{},animationRequest:{status:'pending'}}:{})}))} as unknown as StoryProductionWorkspace;
 board.shots.push({...board.shots[0],directionId:'unrelated'});
 const progress=productionProgress(direction,board);
 assert.equal(progress.total,ids.length);assert.equal(progress.source.length,ids.length);
 assert.deepEqual(progress.review,ids.slice(1,2));assert.deepEqual(progress.approved,ids.slice(2,3));assert.deepEqual(progress.active,ids.slice(3,4));
 assert.equal(progress.waiting.includes(ids[1]),false);assert.equal(progress.waiting.includes(ids[3]),false);
 assert.equal(new Set([...progress.waiting,...progress.review,...progress.approved,...progress.active]).size,ids.length);
});
test('missing or unapproved visual does not enter the paid animation queue',()=>{
 const direction=createStoryExample('single'),board={shots:direction.shots.map(shot=>({directionId:direction.id,shotId:shot.id,visual:{id:'unreviewed'}}))} as unknown as StoryProductionWorkspace;
 const progress=productionProgress(direction,board);assert.equal(progress.source.length,0);assert.equal(progress.waiting.length,0);assert.equal(progress.animated.length,0);
});

test('completed results retire stale admission feedback without hiding failures or pending replacements',()=>{
 const direction=createStoryExample('single'),board={shots:direction.shots.map(shot=>({directionId:direction.id,shotId:shot.id,animation:{id:'clip-'+shot.id},animationRequest:{id:'request-'+shot.id,status:'completed'}}))} as unknown as StoryProductionWorkspace;
 const message='Animation requests saved. Check progress before reviewing completed shots.';
 assert.equal(productionRequestNotice(direction,board,message),'');
 assert.equal(productionRequestNotice(direction,board,'Video generation failed.'),'Video generation failed.');
 board.shots[0].animationRequest!.status='pending';assert.equal(productionRequestNotice(direction,board,message),message);
});

test('full playback retains every ready canonical shot in timeline order, including unselected shots',()=>{
 const direction=createStoryExample('single'),items=direction.timeline.tracks[0].items,board={shots:[...items].reverse().map(item=>({directionId:direction.id,shotId:item.binding.shot.id,animation:{id:item.id},animationRequest:{id:item.id,status:'completed'}}))} as unknown as StoryProductionWorkspace;
 assert.deepEqual(readyAnimationTimelineItems(direction,board).map(item=>item.id),items.map(item=>item.id));
 const first=board.shots.find(row=>row.shotId===items[0].binding.shot.id)!;first.animationRequest!.status='pending';
 assert.equal(readyAnimationTimelineItems(direction,board).length,items.length-1);
 first.animationRequest!.status='review-required';first.animationRequest!.notSubmitted=true;
 assert.equal(readyAnimationTimelineItems(direction,board).length,items.length);
});

test('animation activity distinguishes new, replacement and mixed scopes without approval wording',()=>{
 const board={shots:[{directionId:'chosen',shotId:'old',animation:{id:'saved'}},{directionId:'other',shotId:'new',animation:{id:'unrelated'}}]} as StoryProductionWorkspace;
 assert.equal(animationRequestMessage('chosen',['old'],board),'Regenerating animation…');
 assert.equal(animationRequestMessage('chosen',['old','old'],board),'Regenerating animation…');
 assert.equal(animationRequestMessage('chosen',['new'],board),'Generating animation…');
 assert.equal(animationRequestMessage('chosen',['old','new'],board),'Generating and regenerating animations…');
});
