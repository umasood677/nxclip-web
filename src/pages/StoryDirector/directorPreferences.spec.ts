import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DIRECTOR_FOCUS,selectedDirectorFocus,withDirectorFocus} from './directorPreferences';
import {composerContext,customDirectionCount,initialComposerInput,planningComposerInput,saveComposerDraft,readComposerDraft} from './storyComposerContext';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
test('Director priorities apply before idea entry and persist through draft and quote input',()=>{
 const original=initialComposerInput();original.productionStyle={selectedId:'live-action'};
 const input=withDirectorFocus(original,['emotion','cinematography']);
 assert.equal(input.idea,'');assert.deepEqual(selectedDirectorFocus(input),['cinematography','emotion']);assert.equal(customDirectionCount(input),0);
 const values=new Map<string,string>(),storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 saveComposerDraft('owner',input,storage);assert.deepEqual(readComposerDraft('owner',storage),input);
 const planned=planningComposerInput({...input,idea:'An explorer finds a hidden city.'},'original');
 assert.equal(planned.context?.additionalRestrictions.length,2);assert.match(planned.context!.additionalRestrictions.join(' '),/emotional progression/);assert.notEqual(storyFingerprint(planned),storyFingerprint({...planned,context:{...planned.context!,additionalRestrictions:[]}}));assert.deepEqual(planned.productionStyle,original.productionStyle);
});
test('Director toggles retain custom restrictions, references, identity and protected wording',()=>{
 const base=initialComposerInput();base.context={...composerContext(base,'original'),additionalRestrictions:['Keep the ending hopeful.'],brandKitId:'brand'};base.identityConstraints=['Same coat'];base.protectedCopy=['Original line'];
 const selected=withDirectorFocus(base,DIRECTOR_FOCUS.map(f=>f.id));assert.equal(customDirectionCount(selected),3);
 const cleared=withDirectorFocus(selected,[]);assert.deepEqual(cleared,base);assert.deepEqual(selectedDirectorFocus(cleared),[]);
 assert.throws(()=>withDirectorFocus({...base,context:{...base.context!,additionalRestrictions:Array(50).fill('Boundary')}},['emotion']),/50/);
});
