import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {PRODUCTION_STYLE_IDS} from '@/lib/storyCore/contracts/production-style';
import {PRODUCTION_STYLE_ARTWORK} from './productionStyleArtworkRegistry';
import {StoryStylePlaceholder,storyPlaceholderStyle,storyPlaceholderArtwork} from './StoryStylePlaceholder';

test('scene and shot placeholders reuse the selected style artwork without modifying story assets',()=>{
 for(const style of PRODUCTION_STYLE_IDS){
  const story=createStoryExample('beauty');story.bible.continuity.productionStyle={selectedId:style};const snapshot=structuredClone(story);
  const html=renderToStaticMarkup(<StoryStylePlaceholder story={story} compact variant={1}/>),art=storyPlaceholderArtwork(style)[1%storyPlaceholderArtwork(style).length];
  assert.ok(html.includes(art.src));assert.ok(existsSync('public'+art.src));assert.ok(html.includes('Visuals not generated'));assert.ok(html.includes('loading="lazy"'));assert.deepEqual(story,snapshot);
 }
});
test('resolved Auto uses its resolved style and legacy stories retain the existing style mapping',()=>{
 const story=createStoryExample('beauty');story.bible.continuity.productionStyle={selectedId:'auto',resolvedId:'animation-2d'};
 assert.ok(renderToStaticMarkup(<StoryStylePlaceholder story={story}/>).includes(PRODUCTION_STYLE_ARTWORK['animation-2d'][0].src));
 delete story.bible.continuity.productionStyle;story.bible.continuity.productionMedium='Live-action Realism';
 assert.ok(renderToStaticMarkup(<StoryStylePlaceholder story={story}/>).includes(PRODUCTION_STYLE_ARTWORK['live-action'][0].src));
});

test('every scene and shot stays within the story style pool even with unresolved Auto or conflicting input',()=>{
 const story=createStoryExample('beauty');story.bible.continuity.productionStyle={selectedId:'auto'};story.bible.continuity.productionMedium='Live Action Realism';story.input={title:story.title,idea:story.creativeIntent,motionDirection:'Natural cinematic movement',durationFrames:story.timeline.output.durationFrames,aspect:'16:9',style:'Live Action Realism',objective:'Story',audience:'General',sources:[],protectedCopy:[],identityConstraints:[],productionStyle:{selectedId:'animation-2d'}};
 assert.equal(storyPlaceholderStyle(story),'live-action');
 const allowed=storyPlaceholderArtwork('live-action').map(art=>art.src),used=new Set<string>();
 for(let variant=0;variant<30;variant++){
  const html=renderToStaticMarkup(<StoryStylePlaceholder story={story} variant={variant} compact/>),src=html.match(/<img[^>]+src="([^"]+)"/)?.[1];
  assert.ok(src&&allowed.includes(src));used.add(src!);assert.ok(html.includes('data-production-style="live-action"'));
 }
 assert.equal(used.size,allowed.length);
 story.bible.continuity.productionStyle={selectedId:'documentary'};assert.equal(storyPlaceholderStyle(story),'documentary');
});
test('unresolved Auto uses an explicitly named legacy style without inferring from story genre',()=>{
 const story=createStoryExample('beauty');story.bible.continuity.productionStyle={selectedId:'auto'};delete story.bible.continuity.productionMedium;story.bible.continuity.style='Live-action Realism';
 assert.equal(storyPlaceholderStyle(story),'live-action');
 if(story.input)delete story.input.productionStyle;story.bible.continuity.style='Fantasy adventure';assert.equal(storyPlaceholderStyle(story),'auto');
});

test('Live Action Realism scene tiles use photographic landscape compositions instead of tightly cropped portrait examples',()=>{
 const story=createStoryExample('beauty');story.bible.continuity.productionStyle={selectedId:'live-action'};
 const selected=storyPlaceholderArtwork('live-action');assert.ok(selected.length>=3);
 for(const art of selected){assert.ok(art.width/art.height>=1.6);assert.ok(PRODUCTION_STYLE_ARTWORK['live-action'].includes(art));}
 for(let variant=0;variant<30;variant++){
  const html=renderToStaticMarkup(<StoryStylePlaceholder story={story} compact variant={variant}/>);
  assert.ok(!html.includes('live-action-realism-02-v4.webp'));assert.ok(!html.includes('live-action-realism-01-v4.webp'));
  assert.ok(html.includes('Visuals not generated'));
 }
});
