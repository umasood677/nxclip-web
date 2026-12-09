import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {productionProgress} from './productionProgress';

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
