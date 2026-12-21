import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample,synchronizeStory} from '@/lib/storyCore/contracts/planning-lifecycle';
import {INITIAL_STORY_LIMITS,storyFingerprint,validateMasterStory} from '@/lib/storyCore/contracts/planning';
import {applyDirectorChanges,directorChanges,directorChangeStale,recentDirectorEdits,canResumeDirectorProposal} from './storyDirectorReview';
import {compileStoryVisualPrompt} from '@/lib/storyCore/contracts/visual-treatment';

test('story and narration refinements can Apply together or separately without replacing the existing sound design',()=>{
 const before=createStoryExample('beauty'),scene=before.scenes[0],shot=before.shots[0];
 scene.audioPlan={treatment:'narration',voiceStatus:'planned',voices:[],narration:[{id:'line',speakerId:'narrator',text:'A quiet moment.',shotIds:[shot.id],startOffsetFrames:0,endOffsetFrames:90,pace:'measured',emotionalDelivery:'Warm'}],musicDirection:'Existing score',environmentDirection:'Existing ambience',pauses:'',audioDirection:'Existing effects'};
 const after=structuredClone(before);after.scenes[0].narrativeIntent='Make the decision clearer.';after.scenes[0].audioPlan!.narration[0].text='A clear choice.';
 const rows=directorChanges(before,after),intent=rows.find(row=>row.field==='narrativeIntent')!;
 const storyOnly=applyDirectorChanges(before,after,[intent],'Improve storytelling and narration',INITIAL_STORY_LIMITS);assert.deepEqual(storyOnly.scenes[0].audioPlan,before.scenes[0].audioPlan);
 const together=applyDirectorChanges(before,after,rows,'Improve storytelling and narration',INITIAL_STORY_LIMITS);
 assert.equal(together.scenes[0].narrativeIntent,'Make the decision clearer.');assert.equal(together.scenes[0].audioPlan!.narration[0].text,'A clear choice.');assert.equal(together.scenes[0].audioPlan!.musicDirection,'Existing score');assert.equal(together.scenes[0].audioPlan!.environmentDirection,'Existing ambience');assert.equal(together.scenes[0].audioPlan!.audioDirection,'Existing effects');assert.deepEqual(together.timeline.output,before.timeline.output);
});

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
 const changes=directorChanges(before,candidate),join=changes.find(row=>row.field==='transitionAfter')!;assert.ok(join);assert.equal(join.before,'Cut');assert.equal(join.after,'Crossfade · 0.40s');const applied=applyDirectorChanges(before,candidate,[join],'Refine transitions',INITIAL_STORY_LIMITS);assert.deepEqual(applied.timeline.transitions,candidate.timeline.transitions);
 candidate.timeline.tracks[0].items[0].durationFrames+=30;candidate.timeline.tracks[0].items[1].durationFrames-=30;synchronizeStory(candidate,new Map(candidate.timeline.tracks[0].items.map(item=>[item.binding.shot.id,item.durationFrames])));const timingRow=directorChanges(before,candidate).find(row=>row.field==='timing')!;const timed=applyDirectorChanges(before,candidate,[timingRow],'Adjust pacing',INITIAL_STORY_LIMITS);assert.equal(timed.timeline.transitions.length,0);assert.equal(timed.timeline.output.durationFrames,900);
 });

test('Apply all and either individual narration removal delete the dependent fields as canonical JSON',()=>{
 const before=createStoryExample('single'),shot=before.shots[0];shot.narration='An old mirrored narration.';shot.narrationTiming={startOffsetFrames:0,endOffsetFrames:60,pace:'slow',emotionalDelivery:'reflective'};const candidate=structuredClone(before);delete candidate.shots[0].narration;delete candidate.shots[0].narrationTiming;const rows=directorChanges(before,candidate);assert.equal(rows.length,2);
 for(const selection of [rows,...rows.map(row=>[row])]){const applied=applyDirectorChanges(before,candidate,selection,'Keep the canonical scene narration.',INITIAL_STORY_LIMITS);assert.equal(Object.hasOwn(applied.shots[0],'narration'),false);assert.equal(Object.hasOwn(applied.shots[0],'narrationTiming'),false);assert.equal(applied.directorEdits?.length,2);assert.deepEqual(applied.timeline.output,before.timeline.output);const reopened=validateMasterStory(JSON.parse(JSON.stringify(applied)),applied.ownerId,INITIAL_STORY_LIMITS,{resolve:()=>undefined});assert.equal(storyFingerprint(reopened),storyFingerprint(applied));}
});
test('remaining narration cleanup applies after the scene audio change was already saved',()=>{
 const before=createStoryExample('single'),shot=before.shots[0],scene=before.scenes[0];shot.narration='Another storm.';shot.narrationTiming={startOffsetFrames:0,endOffsetFrames:60,pace:'slow',emotionalDelivery:''};scene.audioPlan={treatment:'narration',voiceStatus:'planned',voices:[],narration:[{id:'line',text:shot.narration,startOffsetFrames:0,endOffsetFrames:60,shotIds:[shot.id],pace:'slow',emotionalDelivery:''}],musicDirection:'Keep music',environmentDirection:'Keep waves',pauses:'',audioDirection:''};const candidate=structuredClone(before);candidate.scenes[0].audioPlan!.narration[0].text='Alone.';delete candidate.shots[0].narration;delete candidate.shots[0].narrationTiming;const rows=directorChanges(before,candidate),sceneChange=rows.filter(row=>row.field==='audioPlan'),partial=applyDirectorChanges(before,candidate,sceneChange,'Shorten narration.',INITIAL_STORY_LIMITS),remaining=directorChanges(partial,candidate);assert.equal(remaining.length,2);const applied=applyDirectorChanges(partial,candidate,[remaining[0]],'Remove the obsolete mirror.',INITIAL_STORY_LIMITS);assert.equal(applied.version,partial.version+1);assert.equal(applied.scenes[0].audioPlan?.narration[0].text,'Alone.');assert.equal(applied.shots[0].narration,undefined);assert.equal(applied.shots[0].narrationTiming,undefined);assert.equal(applied.scenes[0].audioPlan?.musicDirection,'Keep music');
});

test('saved proposal can resume after reopening a partially applied subset but rejects unrelated edits',()=>{const original=createStoryExample('single');original.shots[0].narration='Old narration.';original.shots[0].narrationTiming={startOffsetFrames:0,endOffsetFrames:30,pace:'',emotionalDelivery:''};const candidate=structuredClone(original);candidate.scenes[0].audioIntent='Quiet waves.';delete candidate.shots[0].narration;delete candidate.shots[0].narrationTiming;const sceneRow=directorChanges(original,candidate).find(row=>row.field==='audioIntent')!,saved=applyDirectorChanges(original,candidate,[sceneRow],'Refine sound.',INITIAL_STORY_LIMITS);assert.equal(canResumeDirectorProposal(original,JSON.parse(JSON.stringify(saved)),candidate),true);const modified=structuredClone(saved);modified.shots[0].cinematography.visual='Unrelated manual composition';assert.equal(canResumeDirectorProposal(original,modified,candidate),false);});
