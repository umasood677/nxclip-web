import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {DirectorChangeReview} from './DirectorChangeReview';
test('remaining changes show the next save revision and an adjacent Apply error',()=>{const before=createStoryExample('single');before.version=4;before.shots[0].narration='Old narration.';before.shots[0].narrationTiming={startOffsetFrames:0,endOffsetFrames:30,pace:'',emotionalDelivery:''};const after=structuredClone(before);delete after.shots[0].narration;delete after.shots[0].narrationTiming;const html=renderToStaticMarkup(<DirectorChangeReview story={before} candidate={after} expectedBaseHash={storyFingerprint(before)} resolved={[]} onApply={()=>{}} onDiscard={()=>{}} onLocate={()=>{}} error="Changes could not be saved."/>);assert.ok(html.includes('Revision 4 → 5'));assert.ok(html.includes('Apply related narration changes'));assert.ok(html.includes('role="alert"'));assert.ok(html.includes('Changes could not be saved.'));});
test('unchanged creative responses never appear as audio-only proposals with zero improvements',()=>{
 const story=createStoryExample('beauty'),candidate=structuredClone(story);candidate.version++;
 const html=renderToStaticMarkup(<DirectorChangeReview creative story={story} candidate={candidate} expectedBaseHash={storyFingerprint(story)} resolved={[]} reason="Existing written narration was retained." onApply={()=>{throw Error('An unchanged response cannot apply');}} onDiscard={()=>{}} onLocate={()=>{}}/>);
 assert.ok(html.includes('No changes proposed'));assert.ok(html.includes('Your story is unchanged'));assert.ok(html.includes('AI explanation'));assert.ok(html.includes('Existing written narration was retained.'));
 assert.ok(!html.includes('Sound plan only'));assert.ok(!html.includes('Apply all remaining (0)'));assert.ok(!html.includes('0 related changes'));
});

test('character performance headings resolve the current display name instead of exposing identity keys',async()=>{
 const {creativeFieldName}=await import('./directorPresentation');const story=createStoryExample('beauty');story.bible.characters=[{id:'ELARA',name:'ZOE',description:'Existing identity',references:[]}];
 assert.equal(creativeFieldName('castMember.ELARA',story),'ZOE \u00b7 Character performance');assert.equal(creativeFieldName('castMember.unknown',story),'Character performance');
});
