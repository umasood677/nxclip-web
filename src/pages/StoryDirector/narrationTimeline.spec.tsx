import React from 'react';
import {test} from 'node:test';import assert from 'node:assert/strict';import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {StoryAudioLanes} from './StoryAudioPlayback';
import {narrationTimelineSegments,narrationWaveformPath,speechLaneRows} from './narrationTimeline';import {NarrationTimelineLane} from './NarrationTimelineLane';
function fixture(){const doc=createStoryExample('beauty');doc.shots=doc.shots.slice(0,2);doc.scenes=[doc.scenes[0]];for(const shot of doc.shots){shot.sceneId=doc.scenes[0].id;delete shot.narration;shot.dialogue=[];}doc.timeline.tracks[0].items=doc.timeline.tracks[0].items.slice(0,2).map((item,index)=>({...item,startFrame:index?60:0,durationFrames:index?180:60,binding:{...item.binding,sceneId:doc.scenes[0].id}}));doc.timeline.output.durationFrames=240;doc.scenes[0].audioPlan={treatment:'narration',voiceStatus:'planned',voices:[],musicDirection:'',environmentDirection:'',pauses:'',audioDirection:'',narration:[{id:'passage',text:'One scene across two shots.',speakerId:'narrator',shotIds:doc.shots.map(shot=>shot.id),startOffsetFrames:30,endOffsetFrames:150,pace:'slow',emotionalDelivery:'reflective'}]};const board={shots:[],voiceTracks:[]} as unknown as StoryProductionWorkspace;return {doc,board};}
test('maps continuous narration to the existing equal-width shot geometry without mutating it',()=>{const {doc,board}=fixture(),before=JSON.stringify({doc,board}),line=narrationTimelineSegments(doc,board)[0];assert.equal(line.left,25);assert.equal(line.width,50);assert.equal(line.scope,'scene');assert.equal(line.status,'Not generated');assert.equal(JSON.stringify({doc,board}),before);});
test('uses the saved audio placement and readable speaker name, never another direction’s recording',()=>{const {doc,board}=fixture(),planned=narrationTimelineSegments(doc,board)[0];board.voiceTracks=[{directionId:doc.id,lineId:planned.lineId,status:'completed',speakerId:'narrator',startFrame:60,endFrame:120,audio:{kind:'content',id:'saved',version:1,contentHash:'a'.repeat(64),policy:'pinned'}}] as StoryProductionWorkspace['voiceTracks'];let line=narrationTimelineSegments(doc,board)[0];assert.equal(line.left,50);assert.equal(line.status,'Voice ready');assert.equal(line.speaker,'Narrator');assert.equal(line.audio?.id,'saved');board.voiceTracks[0].directionId='other';line=narrationTimelineSegments(doc,board)[0];assert.equal(line.audio,undefined);assert.equal(line.status,'Not generated');});
test('measured waveform positions follow each shot’s duration instead of uniformly stretching across cards',()=>{const {doc,board}=fixture(),line=narrationTimelineSegments(doc,board)[0],path=narrationWaveformPath([.5,.5,.5,.5],4000,line,doc);assert.match(path,/M250.00 /);assert.match(path,/M583.33 /);assert.equal(narrationWaveformPath([],4000,line,doc),'');});
test('overlapping speech gets separate audio rows while adjacent passages share a row',()=>{const {doc,board}=fixture(),line=narrationTimelineSegments(doc,board)[0];assert.equal(speechLaneRows([line,{...line,lineId:'overlap',left:30}]).length,2);assert.equal(speechLaneRows([line,{...line,lineId:'next',left:75,width:25}]).length,1);});
test('unrecorded segments remain actionable and never show a fabricated measured waveform',()=>{const {doc,board}=fixture();let calls=0;const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>calls++}/>);assert.match(html,/Narration timeline/);assert.match(html,/Open narration details: Narrator/);assert.match(html,/Not generated/);assert.ok(!html.includes('Measured speech waveform'));assert.equal(calls,0);});

test('grid keeps music information without duplicating the timeline',()=>{const {doc,board}=fixture();board.audioTracks=[{id:'music',directionId:doc.id,scope:{kind:'story',id:doc.id},role:'music',startFrame:0,endFrame:240}] as StoryProductionWorkspace['audioTracks'];const html=renderToStaticMarkup(<StoryAudioLanes direction={doc} workspace={board}/>);assert.match(html,/data-role="music"/);assert.ok(!html.includes('Native source'));assert.ok(!html.includes('Video audio, if present'));assert.ok(!html.includes('data-role="narration"'));});

test('each saved recording offers its own mute toggle without nesting it inside the inspect button',()=>{const {doc,board}=fixture(),line=narrationTimelineSegments(doc,board)[0];board.voiceTracks=[{directionId:doc.id,lineId:line.lineId,status:'completed',startFrame:30,endFrame:150,muted:true,audio:{kind:'content',id:'saved',contentHash:'a'.repeat(64),version:1,policy:'pinned'}}] as StoryProductionWorkspace['voiceTracks'];const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>{}} onCommand={async()=>{}}/>);assert.match(html,/Unmute narration: Narrator/);assert.match(html,/data-muted="true"/);assert.match(html,/>Muted</);assert.ok(!html.includes('<button ref='));});

import {storyboardStripFrame,storyboardStripPosition} from './storyboardStripGeometry';
test('drag geometry round trips exact frames across unequal duration equal-width shots',()=>{const items=[{startFrame:0,durationFrames:50},{startFrame:50,durationFrames:120},{startFrame:170,durationFrames:100}];for(let frame=0;frame<=270;frame++)assert.equal(storyboardStripFrame(storyboardStripPosition(frame,items),items),frame);assert.equal(storyboardStripFrame(-1,items),0);assert.equal(storyboardStripFrame(101,items),270);});

import {voiceReviewState} from './voiceReviewState';
import {StoryAudioBrief} from './StoryAudioBrief';
test('explains changed voices without treating a retained or stale approval as current approval',()=>{for(const reason of ['voice-changed','performance-changed','script-changed','timing-changed'] as const){const review=voiceReviewState({status:'completed',audio:{id:'saved'},reviewReason:reason,approval:{approvalId:'historical'}});assert.equal(review.approved,false);assert.equal(review.blocked,true);assert.match(review.explanation,/excluded from story playback/);assert.notEqual(review.label,'Approved');}assert.equal(voiceReviewState({status:'completed',audio:{id:'saved'}}).label,'Voice ready');assert.equal(voiceReviewState({status:'completed',audio:{id:'saved'},approval:{approvalId:'explicit'}}).approved,true);});
test('lane and inspector expose the review reason consistently, with no false Approved control',()=>{const {doc,board}=fixture(),line=narrationTimelineSegments(doc,board)[0];board.voiceTracks=[{directionId:doc.id,lineId:line.lineId,speakerId:'narrator',voiceId:'calm-female',status:'completed',startFrame:30,endFrame:150,reviewReason:'voice-changed',approval:{approvalId:'historical'},audio:{kind:'content',id:'saved',version:1,contentHash:'a'.repeat(64),policy:'pinned'}}] as StoryProductionWorkspace['voiceTracks'];const mapped=narrationTimelineSegments(doc,board)[0];assert.equal(mapped.status,'Voice changed');assert.match(mapped.reviewMessage,/excluded/);const html=renderToStaticMarkup(<StoryAudioBrief direction={doc} sceneId={doc.scenes[0].id} shotId={doc.shots[0].id} voiceTracks={board.voiceTracks} onAudioCommand={()=>{}}/>);assert.match(html,/Voice changed/);assert.match(html,/excluded from story playback/);assert.ok(!html.includes('>Review required<'));assert.ok(!html.includes('>Approved<'));assert.match(html,/Regenerate voice/);});

import {VoicePerformanceControls} from './VoicePerformanceControls';
test('performance warning distinguishes the assigned narration window from the full scene and exposes the planned pause',()=>{const {doc,board}=fixture();doc.scenes[0].audioPlan!.narration[0].text='One complete reflective thought about every changing shadow and every light in this city, and all the quiet memories that come back again.';doc.scenes[0].audioPlan!.pauses='A brief pause after narration to let the city sounds dominate.';const html=renderToStaticMarkup(<VoicePerformanceControls direction={doc} workspace={board} scope={{kind:'scene',id:doc.scenes[0].id}} disabled={false}/>);assert.match(html,/Speaking window/);assert.match(html,/4.00s/);assert.match(html,/Scene duration:/);assert.match(html,/8.00s/);assert.match(html,/Speech needs more time/);assert.match(html,/Planned pauses/);assert.match(html,/city sounds dominate/);});

import {backgroundSegments,backgroundPath} from './BackgroundAudioLane';
import type {StoryAudioAssetTrack} from '@/lib/storyCore/contracts/audio-hierarchy';

function ambienceFixture(){
 const {doc,board}=fixture();
 const track={id:'rain',directionId:doc.id,scope:{kind:'scene',id:doc.scenes[0].id},role:'ambience',audio:{id:'rain-audio'},startFrame:60,endFrame:240,sourceInFrame:0,sourceDurationFrames:240,volume:1,muted:false,fadeInFrames:0,fadeOutFrames:0} as StoryAudioAssetTrack;
 board.audioTracks=[track];
 return {doc,board,track};
}
test('ambience follows narration inside the strip and leaves no duplicate upper bar',()=>{
 const {doc,board}=ambienceFixture();
 const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>{}}/>);
 assert.ok(html.includes('Narration timeline')&&html.indexOf('Ambience timeline')>html.indexOf('Narration timeline'));
 assert.match(html,/left:50%;width:50%/);
 assert.match(html,/Mute ambience/);
 assert.match(html,/Open ambience details/);
 assert.equal(renderToStaticMarkup(<StoryAudioLanes direction={doc} workspace={board} hideSpeech/>),'');
 assert.match(renderToStaticMarkup(<StoryAudioLanes direction={doc} workspace={board}/>),/data-role="ambience"/);
});
test('ambience remains visible with no narration and excludes other directions',()=>{
 const {doc,board,track}=ambienceFixture();
 doc.scenes[0].audioPlan!.narration=[];
 board.audioTracks=[track,{...track,id:'elsewhere',directionId:'another'}];
 const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>{}}/>);
 assert.equal(html.match(/data-role="ambience"/g)?.length,1);
 assert.ok(!html.includes('Narration timeline'));
});
test('partial shots, overlapping tracks, and trimmed waveform bins respect frame boundaries',()=>{
 const {doc,track}=ambienceFixture();
 const segments=backgroundSegments(doc,[track,{...track,id:'wind',startFrame:30,endFrame:150,sourceInFrame:60}]);
 assert.equal(segments[0].left,25);
 assert.equal(segments[0].width,50);
 assert.equal(speechLaneRows(segments).length,2);
 const durationMs=240000*doc.timeline.output.frameRate.denominator/doc.timeline.output.frameRate.numerator;
 const wave=backgroundPath(doc,segments[0],{durationMs,peaks:[1,.2,.1,1]});
 assert.equal(wave,backgroundPath(doc,segments[0],{durationMs,peaks:[0,.2,.1,0]}));
 assert.match(wave,/500.00,4.00/);
});

test('simultaneous music and ambience use separate aligned rows with independent controls',()=>{
 const {doc,board,track}=ambienceFixture();
 board.audioTracks=[track,{...track,id:'score',role:'music',muted:true}];
 const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>{}}/>);
 assert.ok(html.indexOf('Music timeline')>html.indexOf('Ambience timeline'));
 assert.equal(html.match(/left:50%;width:50%/g)?.length,2);
 assert.match(html,/Open music details/);
 assert.match(html,/Unmute music/);
 assert.match(html,/Mute ambience/);
 assert.equal(renderToStaticMarkup(<StoryAudioLanes direction={doc} workspace={board} hideSpeech/>),'');
});
test('music alone stays under the cards and respects the active direction',()=>{
 const {doc,board,track}=ambienceFixture();
 doc.scenes[0].audioPlan!.narration=[];
 board.audioTracks=[{...track,role:'music'},{...track,id:'unrelated',role:'music',directionId:'other'}];
 const html=renderToStaticMarkup(<NarrationTimelineLane direction={doc} workspace={board} onInspect={()=>{}}/>);
 assert.equal(html.match(/data-role="music"/g)?.length,1);
 assert.doesNotMatch(html,/Ambience timeline|Narration timeline/);
});
