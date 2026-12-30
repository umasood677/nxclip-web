import React from 'react';
import {test} from 'node:test';import assert from 'node:assert/strict';import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {VoicePerformanceControls} from './VoicePerformanceControls';import {ScopedAudioMixer} from './ScopedAudioMixer';import {AnimationAudioReview} from './AnimationAudioReview';import {VoiceSelectOptions} from '@/components/audio/VoiceSelectOptions';
const doc=createStoryExample('single'),board={directions:[{id:doc.id}],shots:[],voiceTracks:[],audioVoices:[]} as unknown as StoryProductionWorkspace,scope={kind:'story' as const,id:doc.id};
doc.shots[0].narration='One quiet moment.';doc.shots[0].narrationTiming={startOffsetFrames:0,endOffsetFrames:120,pace:'natural',emotionalDelivery:'reflective'};doc.scenes[0].audioPlan=undefined;
test('performance inspector exposes estimates and capability gates without submitting paid work',()=>{let calls=0;const html=renderToStaticMarkup(<VoicePerformanceControls direction={doc} workspace={board} scope={scope} disabled={false} onCommand={()=>calls++}/>);assert.match(html,/Speech speed/);assert.match(html,/Following story/);assert.match(html,/type="range"/);assert.match(html,/Emotion/);assert.match(html,/Estimated speech/);assert.doesNotMatch(html,/Save changes, then regenerate|Save, then regenerate|Voice slot:/);assert.match(html,/Custom · unsupported/);assert.match(html,/<details class="vpc-controls"/);assert.doesNotMatch(html,/<details class="vpc-controls"[^>]*open/);assert.doesNotMatch(html,/Saving settings is free/);assert.equal(calls,0);});
test('locale/gender filters preserve an explicitly saved voice',()=>{const html=renderToStaticMarkup(<select value="broadcast-male" onChange={()=>{}}><VoiceSelectOptions value="broadcast-male" locale="en-GB" gender="female"/></select>);assert.match(html,/broadcast-male.*selected/);assert.match(html,/narration-uk-a/);assert.doesNotMatch(html,/narration-au-a/);});
test('mixer provides compact labelled mute toggles and keeps native-audio detail in a tooltip',()=>{const b=structuredClone(board);b.shots=[{directionId:doc.id,animation:{id:'video'},animationAudioMode:'ai-creative'}] as StoryProductionWorkspace['shots'];b.voiceTracks=[{directionId:doc.id,status:'completed',audio:{id:'voice'}}] as StoryProductionWorkspace['voiceTracks'];const html=renderToStaticMarkup(<ScopedAudioMixer direction={doc} workspace={b} scope={scope} onCommand={()=>{}}/>);for(const label of ['Narration','Dialogue','Background music','Environmental ambience','Sound effects','Native video audio','Mute narration only','Mute dialogue only','Mute speech only','Mute native audio'])assert.ok(html.includes(label),label);assert.match(html,/combined stream/);assert.match(html,/vpc-quick-mutes/);assert.doesNotMatch(html,/Native audio is a combined stream|avoid double narration/);b.scopedAudioMix=[{directionId:doc.id,scope,roles:{narration:{muted:true},dialogue:{muted:true},native:{muted:true}}}];const muted=renderToStaticMarkup(<ScopedAudioMixer direction={doc} workspace={b} scope={scope} onCommand={()=>{}}/>);for(const action of ['Unmute narration only','Unmute dialogue only','Unmute speech only','Unmute native audio'])assert.ok(muted.includes(action));assert.match(muted,/aria-pressed="true"/);});

test('fourth mode uses selected instrumental audio and gates unverified native background generation',()=>{let calls=0;const html=renderToStaticMarkup(<AnimationAudioReview value="background-score" disabled={false} aiAvailable onChange={()=>calls++}/>);assert.match(html,/AI Background Music Only/);assert.match(html,/continuous selected instrumental score/);assert.match(html,/verification required/);assert.match(html,/may contain speech/);assert.match(html,/type="radio" disabled=""/);assert.equal(calls,0);assert.ok(!html.includes('Veo'));});

test('mixer shows stored ducking times without changing the timeline',()=>{
 const scope={kind:'story' as const,id:doc.id};
 const b={...board,scopedAudioMix:[{directionId:doc.id,scope,roles:{},duckAttackMs:250,duckReleaseMs:600}]};
 const html=renderToStaticMarkup(<ScopedAudioMixer direction={doc} workspace={b} scope={scope} onCommand={()=>{}}/>);
 for(const text of ['Ducking attack','250 ms','Ducking release','600 ms','Smooth preset'])assert.ok(html.includes(text));
});

test('all six mixer volumes and the speech ducking level show their saved percentages',()=>{
 const b={...board,scopedAudioMix:[{directionId:doc.id,scope,roles:{music:{volume:0.6},native:{volume:0}},ducking:0.2}]};
 const html=renderToStaticMarkup(<ScopedAudioMixer direction={doc} workspace={b} scope={scope}/>);
 assert.equal(html.match(/class="vpc-mix-level"/g)?.length,7);
 for(const value of ['60%','0%','20%']) {
  assert.ok(html.includes('aria-valuetext="'+value+'"'));
  assert.ok(html.includes('>'+value+'</span>'));
 }
});

test('voice inspector prioritizes the current voice and presents delivery and timing controls',()=>{
 const html=renderToStaticMarkup(<VoicePerformanceControls direction={doc} workspace={board} scope={scope} disabled={false} onCommand={()=>{}}/>);
 assert.match(html,/aria-expanded="false".*Filters/s);
 assert.doesNotMatch(html,/All English accents/);
 for(const group of ['Voice quality','Intensity'])assert.ok(html.includes('role="group" aria-label="'+group+'"'));
 assert.match(html,/aria-pressed="true">Balanced/);
 assert.match(html,/vp-meter/);
});

test('advanced controls reflect the selected voice capabilities without requesting audio',()=>{
 const render=(quality:'standard'|'premium')=>{
  const workspace={...board,audioVoices:[{directionId:doc.id,speakerId:'narrator',voiceId:'calm-female',languageCode:'en-US',quality}]};
  return renderToStaticMarkup(<VoicePerformanceControls direction={doc} workspace={workspace} scope={scope} disabled={false} onCommand={()=>assert.fail('Unexpected command')}/>);
 };
 const standard=render('standard'),premium=render('premium');
 for(const html of [standard,premium]){
  assert.match(html,/aria-label="Delivery style"/);
  assert.doesNotMatch(html,/Custom performance direction/);
 }
 assert.match(standard,/aria-label="Narration pitch"[^>]+type="range"/);
 assert.match(standard,/aria-label="Pause style"/);
 assert.match(standard,/aria-label="Emphasis"/);
 assert.doesNotMatch(standard,/Narration expressiveness/);
 assert.match(premium,/Narration expressiveness/);
 assert.doesNotMatch(premium,/Narration pitch|Pause style|aria-label="Emphasis"/);
});
