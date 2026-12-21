import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {authoritySnapshot,type StoryVisualAuthority,type FoundationPreparationTask} from '@/lib/storyCore/contracts/visual-continuity';
import {foundationInventory,generatedFoundationReferences} from './foundationInventory';

const ref={kind:'content' as const,id:'image',version:1,contentHash:'a'.repeat(64),policy:'pinned' as const};
function fixture(){const direction=createStoryExample('single');const board={visualAuthorities:[]} as unknown as StoryProductionWorkspace;return {direction,board};}
function authority(directionId:string,id:string):StoryVisualAuthority{return {id,directionId,subjectId:'character',purpose:'facial_identity',shotIds:['shot'],visual:ref,request:{id:'request-'+id,status:'completed',sourceHash:'a'.repeat(64),quoteHash:'b'.repeat(64)}};}
test('planned requirements, candidates and failed attempts do not count as generated or approved images',()=>{
 const {direction,board}=fixture();board.visualAuthorities=[{...authority(direction.id,'failed'),visual:undefined,request:{...authority(direction.id,'failed').request!,status:'review-required'}}];
 const tasks=[{key:'look-1'},{key:'look-2'}] as FoundationPreparationTask[];
 assert.deepEqual(foundationInventory(direction,board,tasks),{generatedImages:0,approvedImages:0,proposalsToReview:0,plannedNeeds:2});
});
test('completed proposals and reviewed references have separate counts and ignore other directions',()=>{
 const {direction,board}=fixture(),generated=authority(direction.id,'generated');board.visualAuthorities=[generated,authority('another-direction','other')];
 assert.deepEqual(generatedFoundationReferences(direction,board),[generated]);
 assert.deepEqual(foundationInventory(direction,board,[]),{generatedImages:1,approvedImages:0,proposalsToReview:1,plannedNeeds:0});
 generated.approval={approvalId:'approved',kind:'story',creativeId:generated.id,version:1,contentHash:storyFingerprint(authoritySnapshot(generated))};
 assert.deepEqual(foundationInventory(direction,board,[]),{generatedImages:1,approvedImages:1,proposalsToReview:0,plannedNeeds:0});
});
test('a reviewed uploaded image is approved but is not an AI-generated image, with duplicates counted once',()=>{
 const {direction,board}=fixture(),chosen=authority(direction.id,'chosen');delete chosen.request;chosen.approval={approvalId:'approved',kind:'story',creativeId:chosen.id,version:1,contentHash:storyFingerprint(authoritySnapshot(chosen))};board.visualAuthorities=[chosen,structuredClone(chosen)];
 assert.deepEqual(foundationInventory(direction,board,[]),{generatedImages:0,approvedImages:1,proposalsToReview:0,plannedNeeds:0});
});
