import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyDirectionsApproved,storyStageCompletion} from './storyStageReadiness';
test('Directions completion uses saved current approvals, independently of the active navigation step',()=>{
 const doc=createStoryExample('single'),board={selectedDirectionIds:[doc.id],directionReviewRequired:true,directionMode:'text',directionApprovals:[{directionId:doc.id,directionHash:storyFingerprint(doc)}]} as StoryProductionWorkspace;
 assert.equal(storyDirectionsApproved(board,[doc]),true);assert.equal(storyDirectionsApproved({...board,directionApprovals:[]},[doc]),false);
 assert.equal(storyDirectionsApproved(board,[{...doc,title:'Changed direction'}]),false);assert.equal(storyDirectionsApproved({...board,selectedDirectionIds:[]},[doc]),false);
 assert.equal(storyDirectionsApproved({...board,directionMode:'artwork',directionConcepts:[]},[doc]),false);
});

function completedFixture(){
 const doc=createStoryExample('single');
 const board={selectedDirectionIds:[doc.id],directionReviewRequired:true,directionMode:'text',directionApprovals:[{directionId:doc.id,directionHash:storyFingerprint(doc)}],directions:[{id:doc.id,version:doc.version,contentHash:storyFingerprint(doc)}],shots:doc.shots.map(shot=>{
  const visual={id:'visual-'+shot.id},animation={id:'animation-'+shot.id};
  return {directionId:doc.id,shotId:shot.id,method:'i2v',visual,animation,visualApproval:{contentHash:storyFingerprint({visual,shotId:shot.id,directionId:doc.id})},animationApproval:{contentHash:storyFingerprint({animation,shotId:shot.id,directionId:doc.id})}};
 }),handoffs:[]} as unknown as StoryProductionWorkspace;
 return {doc,board};
}
test('saved storyboard and animation approvals complete their own workflow steps without completing Review',()=>{
 const {doc,board}=completedFixture();
 assert.deepEqual(storyStageCompletion(board,[doc]),{directions:true,storyboard:true,production:true});
 assert.deepEqual(storyStageCompletion(JSON.parse(JSON.stringify(board)),[doc]),storyStageCompletion(board,[doc]));
 board.shots[0].animationApproval=undefined;
 assert.deepEqual(storyStageCompletion(board,[doc]),{directions:true,storyboard:true,production:false});
 board.shots[0].visualApproval=undefined;
 assert.deepEqual(storyStageCompletion(board,[doc]),{directions:true,storyboard:false,production:false});
});
test('completion rejects pending replacements, stale media approvals and outdated direction revisions',()=>{
 const {doc,board}=completedFixture();
 board.shots[0].animationRequest={id:'replacement',status:'pending'};
 assert.equal(storyStageCompletion(board,[doc]).production,false);
 board.shots[0].imageRequest={id:'replacement',status:'pending',quoteHash:'quote'};
 assert.equal(storyStageCompletion(board,[doc]).storyboard,false);
 delete board.shots[0].imageRequest;delete board.shots[0].animationRequest;
 board.shots[0].visual!.id='replacement-image';
 assert.equal(storyStageCompletion(board,[doc]).storyboard,false);
 assert.equal(storyStageCompletion(board,[{...doc,title:'Changed'}]).directions,false);
 assert.deepEqual(storyStageCompletion(null,[doc]),{directions:false,storyboard:false,production:false});
});
test('workflow completion follows the active direction without requiring every authorized alternative to be produced',()=>{
 const {doc,board}=completedFixture(),other={...doc,id:'second-direction'};
 board.selectedDirectionIds.push(other.id);board.directions.push({id:other.id,version:other.version,contentHash:storyFingerprint(other)} as StoryProductionWorkspace['directions'][number]);
 board.directionApprovals!.push({...board.directionApprovals![0],directionId:other.id,directionHash:storyFingerprint(other)});
 assert.deepEqual(storyStageCompletion(board,[doc,other],doc.id),{directions:true,storyboard:true,production:true});
 assert.deepEqual(storyStageCompletion(board,[doc,other],other.id),{directions:true,storyboard:false,production:false});
 assert.deepEqual(storyStageCompletion(board,[doc,other],'unknown'),{directions:true,storyboard:false,production:false});
});
