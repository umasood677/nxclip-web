import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample,synchronizeStory} from '@/lib/storyCore/contracts/planning-lifecycle';
import {INITIAL_STORY_LIMITS,storyFingerprint,validateMasterStory} from '@/lib/storyCore/contracts/planning';
import {applyDirectorChanges,directorChanges,directorChangeStale,recentDirectorEdits} from './storyDirectorReview';
import {compileStoryVisualPrompt} from '@/lib/storyCore/contracts/visual-treatment';

test('reviewed medium changes update the persisted creative input and the actual image compiler',()=>{
 const before=createStoryExample('beauty');before.input={title:before.title,idea:before.creativeIntent,motionDirection:'',durationFrames:900,aspect:'9:16',style:'Inferred illustration',objective:'',audience:'',sources:[],protectedCopy:[],identityConstraints:[],context:{creationMode:'original',creativeControl:'ai-assisted',originalIdea:before.creativeIntent,referenceRoles:[],additionalRestrictions:[],inferredFields:['style']}};
 const candidate=structuredClone(before);candidate.bible.continuity.productionMedium='Live-action cinematic photorealism';
 const row=directorChanges(before,candidate).find(change=>change.field==='continuity.productionMedium')!;
 const applied=applyDirectorChanges(before,candidate,[row],'Use live-action photorealism',INITIAL_STORY_LIMITS);
 assert.equal(applied.input?.style,before.input.style);assert.equal(applied.bible.continuity.productionMedium,'Live-action cinematic photorealism');
 const reopened=validateMasterStory(JSON.parse(JSON.stringify(applied)),applied.ownerId,INITIAL_STORY_LIMITS,{resolve:()=>undefined});
 assert.match(compileStoryVisualPrompt(reopened,{kind:'concept'}),/Live-action cinematic photorealism/);assert.deepEqual(reopened.bible.characters,before.bible.characters);assert.equal(before.input.style,'Inferred illustration');
});
test('Director compares exact scene/shot fields, supports selective application and persists provenance in the saved document',()=>{
 const before=createStoryExample('beauty'),candidate=structuredClone(before);candidate.version++;candidate.narrative.treatment+=' Photorealistic live-action beauty lighting.';candidate.scenes[0].emotion='Quiet confidence and anticipation.';candidate.shots[0].cinematography.motion='Smooth camera push-in with steady subject framing.';
 const rows=directorChanges(before,candidate);assert.equal(rows.length,3);assert(rows.some(r=>r.scope==='scene'));assert(rows.some(r=>r.scope==='shot'));
 const shot=rows.find(r=>r.scope==='shot')!,applied=applyDirectorChanges(before,candidate,[shot],'Improve cinematography',INITIAL_STORY_LIMITS);
 assert.equal(applied.shots[0].cinematography.motion,candidate.shots[0].cinematography.motion);assert.equal(applied.scenes[0].emotion,before.scenes[0].emotion);assert.equal(before.directorEdits,undefined);assert.equal(applied.directorEdits?.length,1);
 const rest=rows.filter(r=>r!==shot),all=applyDirectorChanges(applied,candidate,rest,'Keep identity intact',INITIAL_STORY_LIMITS);assert.equal(all.directorEdits?.length,3);assert.equal(all.scenes[0].emotion,candidate.scenes[0].emotion);
 const reopened=validateMasterStory(JSON.parse(JSON.stringify(all)),all.ownerId,INITIAL_STORY_LIMITS,{resolve:()=>undefined});assert.equal(recentDirectorEdits(reopened,'shot',all.shots[0].id).length,2);assert.equal(storyFingerprint(all),storyFingerprint(reopened));assert.equal(all.timeline.output.durationFrames,before.timeline.output.durationFrames);
});
test('Director rejects stale or tampered field changes, and ignores version/hash bookkeeping',()=>{
 const before=createStoryExample('single'),candidate=structuredClone(before);candidate.version++;assert.equal(directorChanges(before,candidate).length,0);candidate.shots[0].cinematography.visual='Realistic lighting and skin texture.';const row=directorChanges(before,candidate)[0];const changed=structuredClone(before);changed.shots[0].cinematography.visual='Manual direction';assert(directorChangeStale(changed,row));assert.throws(()=>applyDirectorChanges(changed,candidate,[row],'',INITIAL_STORY_LIMITS),/changed/);assert.throws(()=>applyDirectorChanges(before,candidate,[{...row,after:'Injected value'}],'',INITIAL_STORY_LIMITS),/no longer matches/);
});

test('whitespace and empty optional rendering values are no-op properties rather than improvements',()=>{
 const before=createStoryExample('single'),candidate=structuredClone(before);candidate.narrative.treatment='  '+candidate.narrative.treatment+'  ';candidate.bible.continuity.productionMedium='';candidate.bible.continuity.visualRestrictions=[];
 assert.equal(directorChanges(before,candidate).length,0);
});
test('Director timing changes use canonical synchronization and remain an atomic review item',()=>{
 const before=createStoryExample('beauty'),candidate=structuredClone(before);candidate.timeline.tracks[0].items[0].durationFrames-=1;candidate.timeline.tracks[0].items[1].durationFrames+=1;
 const rows=directorChanges(before,candidate);assert.equal(rows.length,1);assert.equal(rows[0].field,'timing');const applied=applyDirectorChanges(before,candidate,rows,'Adjust pacing',INITIAL_STORY_LIMITS);assert.equal(applied.timeline.output.durationFrames,before.timeline.output.durationFrames);assert.equal(applied.timeline.tracks[0].items[0].durationFrames,candidate.timeline.tracks[0].items[0].durationFrames);
});

test('Direction field application preserves its already-authorized pinned Master lineage',()=>{const master=createStoryExample('beauty'),direction=structuredClone(master);direction.id='direction-reviewed';direction.upstream=[{kind:'story-version',id:master.id,version:master.version,contentHash:storyFingerprint(master),policy:'pinned'}];const candidate=structuredClone(direction);candidate.narrative.treatment+=' Refined with controlled emotion';const rows=directorChanges(direction,candidate);const applied=applyDirectorChanges(direction,candidate,rows,'Improve emotion',INITIAL_STORY_LIMITS);assert.deepEqual(applied.upstream,direction.upstream);assert.equal(applied.directorEdits?.length,1);});

 test('planned transition refinement is reviewable per shot and is not smuggled in with a timing-only Apply',()=>{
 const before=createStoryExample('beauty'),candidate=structuredClone(before),items=candidate.timeline.tracks[0].items;candidate.timeline.transitions=[{id:'planned',type:'crossfade',fromItemId:items[0].id,toItemId:items[1].id,atFrame:items[1].startFrame,durationFrames:12,preserveDuration:true}];
 const changes=directorChanges(before,candidate),join=changes.find(row=>row.field==='transitionAfter')!;assert.ok(join);assert.equal(join.before,'Cut');assert.equal(join.after,'Crossfade · 0.4 seconds');const applied=applyDirectorChanges(before,candidate,[join],'Refine transitions',INITIAL_STORY_LIMITS);assert.deepEqual(applied.timeline.transitions,candidate.timeline.transitions);
 candidate.timeline.tracks[0].items[0].durationFrames+=30;candidate.timeline.tracks[0].items[1].durationFrames-=30;synchronizeStory(candidate,new Map(candidate.timeline.tracks[0].items.map(item=>[item.binding.shot.id,item.durationFrames])));const timingRow=directorChanges(before,candidate).find(row=>row.field==='timing')!;const timed=applyDirectorChanges(before,candidate,[timingRow],'Adjust pacing',INITIAL_STORY_LIMITS);assert.equal(timed.timeline.transitions.length,0);assert.equal(timed.timeline.output.durationFrames,900);
 });
