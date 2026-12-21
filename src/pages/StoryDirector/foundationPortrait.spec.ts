import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {FoundationCandidate} from '@/lib/storyCore/contracts/visual-continuity';
import {foundationPortrait,isFoundationPortrait,foundationReferenceApproved,foundationReferenceAction} from './foundationPortrait';
const image=(key:string,extra:Partial<FoundationCandidate>={}):FoundationCandidate=>({key,reference:{kind:'content',id:key,version:1,contentHash:'a'.repeat(64),policy:'pinned'},label:key,established:false,...extra});
test('uploaded, recommended, concept and shot candidates never become the selected portrait automatically',()=>{
 const candidates=[image('uploaded'),image('input-role',{established:true}),image('concept',{sourceType:'concept',sourceApproved:true}),image('shot',{sourceType:'storyboard',sourceApproved:true})];
 assert.equal(foundationPortrait(candidates),undefined);assert(candidates.every(candidate=>!isFoundationPortrait(candidate)));
});
test('explicit reviewed foundation and generated unapproved proposal are displayed with distinct state',()=>{
 const selected=image('selected',{authorityId:'reviewed',established:true}),proposal=image('proposal',{foundationId:'generated',authorityId:'generated'});
 assert.equal(foundationPortrait([selected]),selected);assert.equal(foundationPortrait([selected,proposal]),proposal);assert.equal(proposal.established,false);
 assert.equal(foundationPortrait([proposal,selected]),selected);
 assert.equal(foundationPortrait([image('stale',{authorityId:'old'})]),undefined);
});
test('generated looks never replace the explicitly selected facial identity portrait',()=>{
 const face=image('face',{authorityId:'face-authority',purpose:'facial_identity',established:true});
 const look=image('look',{authorityId:'look-authority',foundationId:'look-authority',purpose:'full_character_appearance',generated:true});
 assert.equal(foundationPortrait([face,look]),face);assert.equal(foundationPortrait([look]),undefined);
 assert.equal(isFoundationPortrait(look),true);
});

test('only an established reference authority is labelled Approved',()=>{
 assert.equal(foundationReferenceApproved(undefined),false);
 assert.equal(foundationReferenceApproved(image('input',{established:true})),false);
 assert.equal(foundationReferenceApproved(image('proposal',{authorityId:'proposal',foundationId:'proposal'})),false);
 assert.equal(foundationReferenceApproved(image('selected',{authorityId:'reviewed',established:true})),true);
});
test('an available optional reference needs approval even when no continuity generation is required',()=>{
 assert.equal(foundationReferenceAction(image('single-shot-location',{established:true})), 'approve');
 assert.equal(foundationReferenceAction(image('approved-location',{authorityId:'reviewed',established:true})), 'preview');
 assert.equal(foundationReferenceAction(undefined),'choose');
});
