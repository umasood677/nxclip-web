import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryDirectorEdit} from '@/lib/storyCore/contracts/planning';
import {creativeDiffEntries,historyCreativeDiff,readCreativeJournal,currentCreativeImpact} from './creativeDiff';
import {CreativeDiffDetails} from './CreativeDiffDetails';
import type {DirectorChange} from './storyDirectorReview';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
const story=createStoryExample('single'),shot=story.shots[0],scene=story.scenes[0];
const row=(field:string,before:unknown,after:unknown):DirectorChange=>({key:field,scope:'shot',targetId:shot.id,field,before,after,label:field});
test('nested plans select changed creative fields and omit unchanged attributes and metadata',()=>{
 const before={voices:[{speakerId:'narrator',language:'en-US',pace:'slow',characteristics:['mature','deep']}],narration:[{id:'line',speakerId:'narrator',shotIds:[shot.id],text:'The night is quiet.',startOffsetFrames:10,endOffsetFrames:50,pace:'slow',emotionalDelivery:'lonely'}]};
 const after=structuredClone(before);after.narration[0].text='The sea remembers.';after.narration[0].emotionalDelivery='accepting';after.narration[0].endOffsetFrames=80;
 const entries=creativeDiffEntries([{...row('audioPlan',before,after),scope:'scene',targetId:scene.id}],story);
 assert.deepEqual(entries.map(v=>v.domain),['Narration','Narration timing','Emotional delivery']);
 assert.equal(entries[0].before,'The night is quiet.');assert.equal(entries[0].after,'The sea remembers.');assert.ok(entries[1].after.includes('00:02.67'));
 const html=renderToStaticMarkup(<CreativeDiffDetails entries={entries} status="applied"/>);
 for(const hidden of ['en-US','mature','deep','Speaking pace','Speaker','Offset','shotIds',shot.id])assert.ok(!html.includes(hidden),hidden);
 assert.ok(html.includes('dc-diff-spoken'));assert.ok(html.includes('Previous'));assert.ok(html.includes('Refined'));
});
test('voice-only pace change is one comparison and array matching survives reordering',()=>{
 const a=[{speakerId:'narrator',language:'en-US',pace:'slow',characteristics:'deep'},{speakerId:'Keeper',language:'en-US',pace:'fast'}];
 const b=[{...a[1]},{...a[0],pace:'moderate'}];
 const entries=creativeDiffEntries([row('audioPlan.voices',a,b)],story);assert.equal(entries.length,1);assert.equal(entries[0].label,'Speaking pace');assert.equal(entries[0].before,'slow');assert.equal(entries[0].after,'moderate');
});
test('legacy scene/shot migration is one wording comparison, not a removal or duplicate',()=>{
 const timing=story.timeline.tracks[0].items.find(i=>i.binding.shot.id===shot.id)!;
 const sceneStart=Math.min(...story.timeline.tracks[0].items.filter(i=>i.binding.sceneId===scene.id).map(i=>i.startFrame));
 const offset=timing.startFrame-sceneStart;
 const plan=(text:string)=>`Voices: Pace: slow\nLanguage: en-US\nSpeaker Id: narrator\nCharacteristics: mature, deep\nNarration: Id: retained-line\nPace: slow\nText: ${text}\nShot Ids: ${shot.id}\nSpeaker Id: narrator\nEnd Offset Frames: ${offset+60}\nEmotional Delivery: reflective\nStart Offset Frames: ${offset+10}\nTreatment: narration\nVoice Status: planned`;
 const base={id:'e',appliedAt:'2026-12-13T00:00:00Z',proposalHash:'p',instruction:'',scope:'scene' as const,targetId:scene.id,label:'',field:'audioPlan',before:plan('Old words.'),after:plan('Refined words.')};
 const edits:StoryDirectorEdit[]=[base,{...base,id:'copy',scope:'shot',targetId:shot.id,field:'narration',before:'Old words.',after:'Not specified'},{...base,id:'time',scope:'shot',targetId:shot.id,field:'narrationTiming',before:'Pace: slow\nSpeaker Id: narrator\nEnd Offset Frames: 60\nEmotional Delivery: reflective\nStart Offset Frames: 10',after:'Not specified'}];
 const frozen=JSON.stringify(edits),entries=historyCreativeDiff(edits,story);assert.equal(entries.length,1);assert.equal(entries[0].domain,'Narration');assert.equal(entries[0].after,'Refined words.');assert.equal(JSON.stringify(edits),frozen);
});
test('removals, multiple speakers, and unknown settings keep meaningful safe comparisons',()=>{
 const entries=creativeDiffEntries([row('dialogue',[{characterId:'Keeper',text:'Wait.'}],[]),row('newSettings',{providerId:'hidden',enabled:false},{providerId:'private',enabled:true})],story);
 assert.equal(entries[0].before,'Wait.');assert.equal(entries[0].after,'');assert.ok(entries[0].target.includes('Keeper'));
 const html=renderToStaticMarkup(<CreativeDiffDetails entries={entries} status="pending"/>);assert.ok(html.includes('Removed from this scope'));assert.ok(html.includes('Proposed'));assert.ok(!html.includes('providerId'));assert.ok(!html.includes('[object Object]'));assert.ok(!html.includes('private'));
 assert.deepEqual(readCreativeJournal('{"providerId":"secret","enabled":true}','newSettings'),{providerId:'secret',enabled:true});
});
test('production summary uses current real media state and is absent without evidence',()=>{
 assert.deepEqual(currentCreativeImpact(story,[row('narration','a','b')]),[]);
 const workspace={shots:[{directionId:story.id,shotId:shot.id,visual:{kind:'content'},animation:{kind:'content'}}],voiceTracks:[{directionId:story.id,shotIds:[shot.id],status:'review-required'}]} as StoryProductionWorkspace;
 const impact=currentCreativeImpact(story,[row('narration','a','b')],workspace);assert.deepEqual(impact,['1 existing visual available','1 existing animation available','1 voice recording requires review']);assert.ok(!impact.join(' ').includes('preserved'));
});
test('story timing journals omit unchanged shots and never display raw frame offsets',()=>{
 const entries=creativeDiffEntries([row('timing','Total duration: 30.00s\nShot 1: 3.00s · 00:00.00 – 00:03.00 · 90 frames\nShot 2: 3.00s · 00:03.00 – 00:06.00 · 90 frames','Total duration: 30.00s\nShot 1: 4.00s · 00:00.00 – 00:04.00 · 120 frames\nShot 2: 3.00s · 00:03.00 – 00:06.00 · 90 frames')],story);
 assert.equal(entries.length,1);assert.ok(entries[0].after.includes('00:04.00'));assert.ok(!JSON.stringify(entries).includes('frames'));assert.ok(!JSON.stringify(entries).includes('Story duration'));
});
