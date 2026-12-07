import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialComposerInput,composerContext,type StorySourceOption} from './storyComposerContext';
import {applyReviewedStorySources,isStorySourceConflict} from './storySourceRecovery';

test('explicit source review keeps the idea, selected order and character purposes while replacing only reviewed source revisions',()=>{
 const base=initialComposerInput('image'),old=Array.from({length:3},(_,i)=>({kind:'content' as const,id:'image-'+i,version:'old',contentHash:'a'.repeat(64),policy:'latest' as const}));
 const input={...base,idea:'Preserve this exact story idea',sources:old,context:{...composerContext(base,'image'),referenceRoles:old.map(r=>({kind:r.kind,id:r.id,role:'character' as const,characterPurpose:'facial_identity' as const,characterName:'Same protagonist'}))}};
 const assets:StorySourceOption[]=old.map((reference,i)=>({id:reference.id,title:'Image '+i,mediaType:'image',reference:{...reference,version:'content-v1:'+'b'.repeat(64),contentHash:'b'.repeat(64)}}));
 const next=applyReviewedStorySources(input,assets.slice().reverse());assert.equal(next.idea,input.idea);assert.deepEqual(next.context,input.context);assert.deepEqual(next.sources.map(r=>r.id),old.map(r=>r.id));assert.equal(next.sources[0].contentHash,'b'.repeat(64));assert.equal(input.sources[0].contentHash,'a'.repeat(64));assert.throws(()=>applyReviewedStorySources(input,assets.slice(1)),/unavailable/);
});
test('recovery matches only the known source conflict, never a planning timeout or general cost conflict',()=>{assert.equal(isStorySourceConflict({code:'STORY_SOURCE_CHANGED'}),true);assert.equal(isStorySourceConflict({message:'A selected source changed or is no longer available. Choose it again.'}),true);assert.equal(isStorySourceConflict({statusCode:409,message:'The estimate changed'}),false);assert.equal(isStorySourceConflict({statusCode:504}),false);});
