import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {resolveRefinementIntent} from '@/lib/storyCore/contracts/refinement-policy';
import {DIRECTOR_GUIDANCE} from './directorGuidance';
import {composeDirectorGuidance,buildDirectorRefinementRequest,directorNarrationTargets,directorObjectives,directorCategory} from './directorFocus';
import {DirectorCreativeFocus} from './DirectorCreativeFocus';
import {DirectorCreativeHistory} from './DirectorCreativeHistory';
import {DirectorChangeReview} from './DirectorChangeReview';
import {directorChanges} from './storyDirectorReview';
import {cleanCreativeText,historyCreativeValue,groupedDirectorHistory} from './directorPresentation';
const doc=createStoryExample('single'),shot=doc.shots[0],scene=doc.scenes[0];
doc.input={title:doc.title,idea:doc.narrative.concept,motionDirection:'',durationFrames:doc.timeline.output.durationFrames,aspect:'16:9',style:'auto',objective:'',audience:'',sources:[],protectedCopy:[],identityConstraints:[]};
test('narration modes require explicit structured permission and bind delivery wording to locked timing',()=>{
 const base={document:doc,scope:{kind:'story' as const,id:doc.id},instruction:'Improve narration.',requestId:'mode-test'};
 assert.equal(buildDirectorRefinementRequest(base).audioRefinement?.narrationMode,undefined);
 assert.deepEqual(buildDirectorRefinementRequest({...base,narrationMode:'delivery-only'}).audioRefinement,{focus:'narration',timing:'locked',narrationMode:'delivery-only'});
 assert.deepEqual(buildDirectorRefinementRequest({...base,narrationMode:'story-rewrite'}).audioRefinement,{focus:'narration',timing:'redistribute',narrationMode:'story-rewrite'});
});
test('actual request builder retains scope, hash, full clean guidance and isolated line metadata',()=>{
 const guidance='Make this voice intimate. Keep every approved word.',line={lineId:'scene:line',sceneId:scene.id,shotId:shot.id,text:'The sea remembers.'};
 const targets=directorNarrationTargets('scene',shot.id,scene.id,line),instruction=composeDirectorGuidance({actions:['Improve narration'],guidance,line:targets.lineTarget});
 const before=JSON.stringify(doc),request=buildDirectorRefinementRequest({document:doc,scope:{kind:'scene',id:scene.id},instruction,line:targets.lineTarget,requestId:'test'});
 assert.equal(guidance,'Make this voice intimate. Keep every approved word.');assert.ok(instruction.includes(guidance));assert.ok(instruction.includes(DIRECTOR_GUIDANCE['Improve narration']));assert.ok(instruction.includes('Preserve all other narration'));assert.deepEqual(request.scope,{kind:'scene',id:scene.id});assert.deepEqual(request.narrationLineRefinement,{lineId:line.lineId});assert.equal(request.expectedHash,storyFingerprint(doc));assert.equal(request.current,doc);assert.equal(JSON.stringify(doc),before);assert.ok(!('allowPaidPlanning' in request));
 assert.deepEqual(directorNarrationTargets('story',shot.id,scene.id,line),{lineTarget:undefined,timingTarget:undefined});assert.equal(directorNarrationTargets('shot','different-shot',scene.id,line).lineTarget,undefined);
});
test('audio-only goals preserve artwork policy and explicit mixed goals retain both capabilities',()=>{
 const scope={kind:'story' as const,id:doc.id},audio=composeDirectorGuidance({actions:['Improve narration','Add emotional depth to voice'],guidance:'Make the spoken delivery reflective.'});assert.deepEqual(resolveRefinementIntent(audio,scope).allowedProperties,['audio']);
 for(const goal of ['Character Performance','Motion Realism']){const instruction=composeDirectorGuidance({actions:['Improve narration',goal],guidance:''}),allowed=resolveRefinementIntent(instruction,scope).allowedProperties;assert.ok(allowed.includes('audio'));assert.ok(allowed.length>1);}
});
test('categories disclose six goals and preserve selected goals from other categories',()=>{
 const html=renderToStaticMarkup(<DirectorCreativeFocus objectives={directorObjectives('production')} selected={['Improve narration','Camera Movement']} onChange={()=>{}} disabled={false} entryCategory="Audio"/>);
 assert.equal((html.match(/aria-pressed=/g)??[]).length,6);assert.ok(html.includes('More audio'));assert.ok(html.includes('Selected creative objectives'));assert.ok(html.includes('Camera movement'));assert.ok(html.includes('Remove Camera movement'));assert.ok(!html.includes('aria-pressed="false"> Remove narration'));
 for(const stage of ['production','storyboard','directions'] as const)for(const action of directorObjectives(stage))assert.ok(['Story','Audio','Motion','Performance','Visual'].includes(directorCategory(action)));assert.equal(directorCategory('Refine audio direction'),'Audio');
});
test('creative review contains complete wording and human timing without technical IDs',()=>{
 const before=structuredClone(doc),after=structuredClone(doc);before.shots[0].narration='Another storm.';before.shots[0].narrationTiming={startOffsetFrames:0,endOffsetFrames:30,pace:'slow',emotionalDelivery:'quiet'};after.shots[0].narration='Another storm. Another memory.';after.shots[0].narrationTiming={startOffsetFrames:0,endOffsetFrames:90,pace:'measured',emotionalDelivery:'reflective'};
 const html=renderToStaticMarkup(<DirectorChangeReview creative story={before} candidate={after} expectedBaseHash={storyFingerprint(before)} resolved={[]} onApply={()=>{}} onDiscard={()=>{}} onLocate={()=>{}}/>);
 assert.ok(html.includes('Another storm. Another memory.'));assert.ok(html.includes('00:03.00'));assert.ok(html.includes('Apply related narration changes'));assert.ok(!html.includes('Start Offset Frames'));assert.ok(!html.includes('Speaker Id'));assert.ok(!html.includes(shot.id));assert.ok(html.includes('Voice generation has a separate cost review.'));
});
test('latest persisted improvements group related changes and history stays collapsed',()=>{
 const story=structuredClone(doc),base={id:'edit',appliedAt:'2026-12-13T00:00:00Z',appliedRevision:2,proposalHash:'b'.repeat(64),instruction:'internal line scene:12345678-1234-1234-1234-123456789012',scope:'shot' as const,targetId:shot.id,label:'Shot 1',before:'Old narration.'};
 story.directorEdits=[{...base,field:'narration',after:'A quiet memory.'},{...base,id:'timing',field:'narrationTiming',after:'Speaker Id: narrator\nStart Offset Frames: 10\nEnd Offset Frames: 70'}];
 assert.equal(groupedDirectorHistory(story).length,1);const html=renderToStaticMarkup(<DirectorCreativeHistory story={story}/>);assert.ok(html.includes('Latest improvement'));assert.ok(html.includes('Narration and timing refined'));assert.ok(html.includes('1 recent'));assert.ok(!/<details[^>]*open/.test(html));assert.ok(!html.includes('Speaker Id'));assert.ok(!html.includes('Offset Frames'));assert.ok(!html.includes(shot.id));assert.ok(!html.includes('12345678-1234-1234-1234-123456789012'));
 const legacy=historyCreativeValue('Narration: Id: 12345678-1234-1234-1234-123456789012\nText: The whole line.\nShot Ids: hidden\nEnd Offset Frames: 60','audioPlan',story);assert.ok(legacy.includes('The whole line.'));assert.ok(!legacy.includes('Id:'));assert.ok(!legacy.includes('12345678'));assert.ok(cleanCreativeText(base.instruction).includes('selected narration'));
 assert.ok(directorChanges(doc,doc).length===0);
});

test('scene and shot narration plans are explicit cost-bound narration-only permissions',()=>{
 const base={document:doc,scope:{kind:'story' as const,id:doc.id},instruction:'Improve narration.',requestId:'granularity-test'};
 for(const narrationMode of ['by-scene','by-shot'] as const){const request=buildDirectorRefinementRequest({...base,narrationMode});assert.deepEqual(request.audioRefinement,{focus:'narration',timing:'redistribute',narrationMode});assert.equal(request.current,doc);assert.equal(request.expectedHash,storyFingerprint(doc));}
 assert.throws(()=>buildDirectorRefinementRequest({...base,narrationMode:'by-scene',instruction:'Change lighting and narration.'}),/narration-only/);
});
