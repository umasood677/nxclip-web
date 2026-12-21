import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import {appearanceRefinementFocus,identityRefinementFocus,foundationRefinementGuidance} from './foundationVisualFocus';
const subject={id:'actor',name:'Actor',shotIds:['one','two'],variants:[{key:'first',label:'Present · Adult · Blue coat',shotIds:['one']},{key:'second',label:'Present · Adult · Evening suit',shotIds:['two']}]} as FoundationSubject;
test('appearance refinement targets only its own canonical shots and preserves the other look',()=>{
 const focus=appearanceRefinementFocus(subject,subject.variants[1],1);assert.deepEqual(focus.shotIds,['two']);assert.equal(focus.subjectId,'actor');assert.equal(focus.name,'Actor · Appearance 2');assert.equal(focus.purpose,'wardrobe_only');assert.match(foundationRefinementGuidance(focus),/all other appearance variants/);
 focus.shotIds.push('changed');assert.deepEqual(subject.variants[1].shotIds,['two']);
});
test('facial identity refinement is named separately and cannot imply replacing the source or costumes',()=>{
 const focus=identityRefinementFocus(subject);assert.equal(focus.name,'Actor · Facial identity');assert.equal(focus.purpose,'facial_identity');assert.deepEqual(focus.shotIds,['one','two']);assert.match(foundationRefinementGuidance(focus),/replacing the source image requires an explicit reference choice/);assert.match(foundationRefinementGuidance(focus),/all planned costumes/);
});
