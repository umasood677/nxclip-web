import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {INITIAL_STORY_LIMITS,storyFingerprint,validateMasterStory} from '@/lib/storyCore/contracts/planning';
import {applyDirectorChanges,directorChanges,directorChangeStale,recentDirectorEdits} from './storyDirectorReview';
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
test('Director timing changes use canonical synchronization and remain an atomic review item',()=>{
 const before=createStoryExample('beauty'),candidate=structuredClone(before);candidate.timeline.tracks[0].items[0].durationFrames-=1;candidate.timeline.tracks[0].items[1].durationFrames+=1;
 const rows=directorChanges(before,candidate);assert.equal(rows.length,1);assert.equal(rows[0].field,'timing');const applied=applyDirectorChanges(before,candidate,rows,'Adjust pacing',INITIAL_STORY_LIMITS);assert.equal(applied.timeline.output.durationFrames,before.timeline.output.durationFrames);assert.equal(applied.timeline.tracks[0].items[0].durationFrames,candidate.timeline.tracks[0].items[0].durationFrames);
});

test('Direction field application preserves its already-authorized pinned Master lineage',()=>{const master=createStoryExample('beauty'),direction=structuredClone(master);direction.id='direction-reviewed';direction.upstream=[{kind:'story-version',id:master.id,version:master.version,contentHash:storyFingerprint(master),policy:'pinned'}];const candidate=structuredClone(direction);candidate.narrative.treatment+=' Refined with controlled emotion';const rows=directorChanges(direction,candidate);const applied=applyDirectorChanges(direction,candidate,rows,'Improve emotion',INITIAL_STORY_LIMITS);assert.deepEqual(applied.upstream,direction.upstream);assert.equal(applied.directorEdits?.length,1);});
