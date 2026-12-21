import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {referenceRecoveryFromError} from './referenceRecovery';
import {ReferenceRecoveryNotice} from './ReferenceRecoveryNotice';

function fixture(){
 const direction=createStoryExample('beauty'),shot=direction.shots[0];
 const subject={id:'zoe',name:'ZOE',references:[]} as unknown as typeof direction.bible.characters[number];direction.bible.characters=[subject];
 const board={visualAuthorities:[{id:'authority',directionId:direction.id,subjectId:subject.id,purpose:'wardrobe_only',shotIds:[shot.id],visual:{id:'wardrobe'}}]} as unknown as StoryProductionWorkspace;
 return {direction,shot,subject,board};
}
test('structured reference conflict identifies the affected wardrobe and retains only selected direction shots',()=>{
 const {direction,shot,subject,board}=fixture(),before=JSON.stringify(board);
 const issue=referenceRecoveryFromError({code:'STORY_REFERENCE_MEDIA_CHANGED',referenceId:'wardrobe'},direction,board,[shot.id,shot.id,'another-direction-shot'],[]);
 assert(issue);assert.equal(issue.subjectId,subject.id);assert.equal(issue.referenceLabel,subject.name+' · wardrobe');assert.equal(issue.shotLabel,shot.title);assert.deepEqual(issue.shotIds,[shot.id]);assert.equal(JSON.stringify(board),before);
});
test('legacy conflict has an actionable generic review without guessing a subject',()=>{
 const {direction,shot,board}=fixture();
 const issue=referenceRecoveryFromError({statusCode:409,message:'The selected media changed. Review it again.'},direction,board,[shot.id],[]);
 assert(issue);assert.equal(issue.subjectId,undefined);assert.equal(issue.referenceLabel,'Source or continuity reference');
});
test('original character references resolve to their current named character',()=>{
 const {direction,shot,subject,board}=fixture();
 direction.input={context:{referenceRoles:[{kind:'content',id:'uploaded-face',role:'character',characterPurpose:'facial_identity',characterName:subject.name}]}} as typeof direction.input;
 const issue=referenceRecoveryFromError({code:'STORY_REFERENCE_MEDIA_CHANGED',referenceId:'uploaded-face'},direction,board,[shot.id],[]);
 assert.equal(issue?.subjectId,subject.id);
});
test('provider, network and unrelated conflicts never trigger reference recovery',()=>{
 const {direction,shot,board}=fixture();
 for(const error of [{statusCode:403,message:'Provider access denied'},{statusCode:502,message:'Unavailable'},{statusCode:409,message:'Version changed'},null])assert.equal(referenceRecoveryFromError(error,direction,board,[shot.id],[]),undefined);
 assert.equal(referenceRecoveryFromError({code:'STORY_REFERENCE_MEDIA_CHANGED'},direction,board,['outside-direction'],[]),undefined);
 const foreign={visualAuthorities:[{...board.visualAuthorities![0],directionId:'foreign'}]} as StoryProductionWorkspace;
 assert.equal(referenceRecoveryFromError({code:'STORY_REFERENCE_MEDIA_CHANGED',referenceId:'wardrobe'},direction,foreign,[shot.id],[])?.subjectId,undefined);
});
test('recovery UI provides review, return and estimate actions with no automatic generation',()=>{
 const {direction,shot,board}=fixture(),issue=referenceRecoveryFromError({code:'STORY_REFERENCE_MEDIA_CHANGED',referenceId:'wardrobe'},direction,board,[shot.id],[])!;
 let called=0;const action=()=>{called++;};
 const html=renderToStaticMarkup(<ReferenceRecoveryNotice issue={issue} busy={false} onReview={action} onReturn={action} onEstimate={action}/>);
 for(const label of ['Review reference','Return to shot','Review fresh estimate',shot.title,'nothing is retried automatically'])assert(html.includes(label));
 assert.equal(called,0);
 const busy=renderToStaticMarkup(<ReferenceRecoveryNotice issue={issue} busy onReview={action} onReturn={action} onEstimate={action}/>);
 assert.equal((busy.match(/<button\b[^>]*\sdisabled=""/g)??[]).length,3);
});
