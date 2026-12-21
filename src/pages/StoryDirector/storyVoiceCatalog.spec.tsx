import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {StoryAudioBrief} from './StoryAudioBrief';
test('a female narrator gets a matching initial suggestion while a saved male choice is preserved',()=>{
 const direction=createStoryExample('single');direction.audioPlan={musicDirection:'',soundDesign:'',continuityRules:[],voices:[{speakerId:'narrator',characteristics:'Female · Calm · Sophisticated · Reflective',language:'en-US',pace:'slow',emotionalArc:'Reflective'}]};
 const board={master:{id:'master'},shots:[],audioVoices:[]} as unknown as StoryProductionWorkspace;
 const render=()=>renderToStaticMarkup(<StoryAudioBrief direction={direction} workspace={board} sceneId={direction.scenes[0].id} shotId={direction.shots[0].id} onAudioCommand={()=>{}} initialScope="story"/>);
 assert.match(render(),/<option value="calm-female" selected="">/);
 board.audioVoices=[{directionId:direction.id,speakerId:'narrator',voiceId:'broadcast-male',quality:'standard',languageCode:'en-US'}];
 assert.match(render(),/<option value="broadcast-male" selected="">/);
});
