import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyDirectionsApproved} from './storyStageReadiness';
test('Directions completion uses saved current approvals, independently of the active navigation step',()=>{
 const doc=createStoryExample('single'),board={selectedDirectionIds:[doc.id],directionReviewRequired:true,directionMode:'text',directionApprovals:[{directionId:doc.id,directionHash:storyFingerprint(doc)}]} as StoryProductionWorkspace;
 assert.equal(storyDirectionsApproved(board,[doc]),true);assert.equal(storyDirectionsApproved({...board,directionApprovals:[]},[doc]),false);
 assert.equal(storyDirectionsApproved(board,[{...doc,title:'Changed direction'}]),false);assert.equal(storyDirectionsApproved({...board,selectedDirectionIds:[]},[doc]),false);
 assert.equal(storyDirectionsApproved({...board,directionMode:'artwork',directionConcepts:[]},[doc]),false);
});
