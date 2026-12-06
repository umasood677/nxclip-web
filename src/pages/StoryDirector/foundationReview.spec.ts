import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {INITIAL_STORY_LIMITS} from '@/lib/storyCore/contracts/planning';
import {applyDirectorChanges,directorChanges} from './storyDirectorReview';

test('character execution review exposes individual readable fields and applies only the selected character change',()=>{
 const before=createStoryExample('beauty');before.bible.characters=[{id:'lead',name:'Lead',description:'Approved lead',references:[]},{id:'support',name:'Support',description:'Approved supporting character',references:[]}];before.shots.forEach(s=>{s.characters=['lead','support'];s.cast=s.characters.map(characterId=>({characterId,period:'Present',age:'Adult',wardrobe:characterId==='lead'?'Red coat':'Blue coat',accessories:'',position:characterId==='lead'?'Left':'Right',eyeline:'Dialogue partner',performance:'Listening'}));});
 const proposed=structuredClone(before);proposed.version++;proposed.shots[0].cast![0].performance='Quiet vulnerability becomes confident determination';proposed.shots[0].cast![1].wardrobe='Proposed green coat';
 const rows=directorChanges(before,proposed),selected=rows.find(r=>r.field==='castMember.lead.performance');assert(selected);assert.match(selected.label,/Lead/);assert.equal(rows.length,2);
 const applied=applyDirectorChanges(before,proposed,[selected],'Emotional depth for the lead',INITIAL_STORY_LIMITS);assert.equal(applied.shots[0].cast![0].performance,proposed.shots[0].cast![0].performance);assert.deepEqual(applied.shots[0].cast![1],before.shots[0].cast![1]);assert.deepEqual(applied.shots[1].cast,before.shots[1].cast);assert.deepEqual(applied.bible.characters,before.bible.characters);assert.equal(applied.directorEdits!.at(-1)!.field,'castMember.lead.performance');
});
test('legacy stories can review a new per-character execution entry without changing canonical identity',()=>{
 const before=createStoryExample('beauty'),characterId='legacy-lead';before.bible.characters=[{id:characterId,name:'Existing character',description:'Existing identity',references:[]}];before.shots.forEach(s=>s.characters=[characterId]);const candidate=structuredClone(before);candidate.version++;candidate.shots[0].cast=[{characterId,period:'Present',age:'',wardrobe:'',accessories:'',position:'Left',eyeline:'Window',performance:'Observes quietly'}];
 const rows=directorChanges(before,candidate);assert.equal(rows.length,1);const applied=applyDirectorChanges(before,candidate,rows,'Spatial continuity',INITIAL_STORY_LIMITS);assert.deepEqual(applied.shots[0].cast,candidate.shots[0].cast);assert.deepEqual(applied.bible.characters,before.bible.characters);
});
