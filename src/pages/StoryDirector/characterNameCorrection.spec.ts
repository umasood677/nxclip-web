import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {INITIAL_STORY_LIMITS,storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {characterNameCorrection,applyCharacterNameCorrection,prepareCharacterNameCorrection} from './characterNameCorrection';

function story(){
 const doc=createStoryExample('beauty');doc.bible.characters=[{id:'stable-character',name:'Elara',description:'Elara is a thoughtful woman.',references:[]}];
 doc.narrative.concept='Elara walks past an ElaraArt poster. Elara’s reflection follows her.';
 doc.scenes[0].narrativeIntent='Elara sees her reflection.';doc.shots[0].intent='Elara turns toward the window.';
 doc.timeline.tracks[0].items[0].id='authored-item-id';
 return doc;
}

test('explicit character name-only correction is recognized without a provider request',()=>{
 const doc=story();for(const prompt of ['Please change the name of woman from Elara to "ZOE". Rest of the story is fine.','Rename Elara to ZOE.']){
  assert.deepEqual(characterNameCorrection(doc,prompt),{characterId:'stable-character',before:'Elara',after:'ZOE',baseHash:storyFingerprint(doc)});
 }
 for(const prompt of ['Change the story and rename Elara to ZOE','Rename Elara to ZOE and change the ending','Rename unknown to ZOE','Please change the woman appearance to ZOE'])assert.equal(characterNameCorrection(doc,prompt),null,prompt);
});

test('reviewed rename updates authored mentions while preserving identity, timing, references and original input',()=>{
 const doc=story(),before=structuredClone(doc),change=characterNameCorrection(doc,'Rename Elara to ZOE')!;
 const next=applyCharacterNameCorrection(doc,change,INITIAL_STORY_LIMITS);
 assert.equal(next.bible.characters[0].name,'ZOE');assert.equal(next.bible.characters[0].id,'stable-character');assert.equal(next.narrative.concept,'ZOE walks past an ElaraArt poster. ZOE’s reflection follows her.');
 assert.equal(next.shots[0].intent,'ZOE turns toward the window.');assert.equal(next.scenes[0].narrativeIntent,'ZOE sees her reflection.');
 assert.deepEqual(doc,before);assert.deepEqual(next.sources,doc.sources);assert.deepEqual(next.input,doc.input);
 assert.deepEqual(next.timeline.output,doc.timeline.output);assert.deepEqual(next.timeline.tracks[0].items.map(({startFrame,durationFrames,binding})=>({startFrame,durationFrames,shotId:binding.shot.id})),doc.timeline.tracks[0].items.map(({startFrame,durationFrames,binding})=>({startFrame,durationFrames,shotId:binding.shot.id})));
 assert.deepEqual(next.shots.map(shot=>shot.cinematography),doc.shots.map(shot=>shot.cinematography));
 assert.equal(next.timeline.tracks[0].items[0].id,'authored-item-id');assert.deepEqual(next.timeline.transitions,doc.timeline.transitions);assert.deepEqual(next.timeline.assets,doc.timeline.assets);
});

test('rename review rejects stale drafts and ambiguous or colliding names',()=>{
 const doc=story(),change=characterNameCorrection(doc,'Rename Elara to ZOE')!;doc.title+=' edited';assert.throws(()=>applyCharacterNameCorrection(doc,change,INITIAL_STORY_LIMITS),/story changed/);
 doc.bible.characters.push({...doc.bible.characters[0],id:'second',name:'ZOE'});assert.equal(characterNameCorrection(doc,'Rename Elara to ZOE'),null);
});

test('reviewed legacy name consistency repairs prose without changing saved media or timing',()=>{
 const doc=story();doc.bible.characters[0].id='ELARA';doc.bible.characters[0].name='ZOE';doc.shots[0].characters=['ELARA'];doc.shots[0].cinematography.visual='Elara sees the city.';doc.bible.continuity.visualRestrictions=['Preserve Elara identity.'];
 const change=prepareCharacterNameCorrection(doc,'ELARA','ZOE');assert.ok(change.consistency!>0);
 const next=applyCharacterNameCorrection(doc,change,INITIAL_STORY_LIMITS);assert.equal(next.shots[0].cinematography.visual,'ZOE sees the city.');assert.deepEqual(next.bible.continuity.visualRestrictions,['Preserve ZOE identity.']);assert.equal(next.bible.characters[0].id,'ELARA');assert.deepEqual(next.shots[0].characters,['ELARA']);assert.deepEqual(next.timeline.assets,doc.timeline.assets);assert.deepEqual(next.sources,doc.sources);assert.deepEqual(next.timeline.tracks[0].items.map(({startFrame,durationFrames})=>({startFrame,durationFrames})),doc.timeline.tracks[0].items.map(({startFrame,durationFrames})=>({startFrame,durationFrames})));
});
