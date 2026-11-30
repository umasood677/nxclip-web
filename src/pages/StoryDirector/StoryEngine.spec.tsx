import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MemoryRouter} from 'react-router-dom';
import {renderToStaticMarkup} from 'react-dom/server';
import Home from './StoryEngineHome';
import {StoryCreativeInputPanel,type StorySourceOption} from './StoryCreativeInputPanel';
import {INITIAL_STORY_LIMITS,type StoryCreativeInput} from '@/lib/storyCore/contracts/planning';
const input:StoryCreativeInput={title:'',idea:'',motionDirection:'',durationFrames:180,aspect:'16:9',style:'Cinematic',objective:'',audience:'',sources:[],protectedCopy:[],identityConstraints:[]};
const image:StorySourceOption={id:'image',title:'Owned reference',mediaType:'image',reference:{kind:'content',id:'image',version:1,contentHash:'a'.repeat(64),policy:'latest'}};
const render=(mode:'original'|'product'|'image',value=input,sources:StorySourceOption[]=[])=>renderToStaticMarkup(<MemoryRouter><StoryCreativeInputPanel mode={mode} input={value} onChange={()=>{}} limits={INITIAL_STORY_LIMITS} sources={sources} sourceState="ready" onReload={async()=>sources} busy={false} canDevelop onDevelop={()=>{throw Error('Render must not generate');}} onRefine={()=>{throw Error('Render must not call AI');}}/></MemoryRouter>);
test('cinematic home contains the required section order and three distinct shared-Director entry modes',()=>{
 const html=renderToStaticMarkup(<MemoryRouter><Home/></MemoryRouter>);
 const labels=['AI Story Engine cinematic introduction','Start Your Next Story','My Stories','Story Inspirations','Explore Cinematic Styles'];
 const sectionPositions=[html.indexOf(labels[0]),html.indexOf('Start Your Next Story'),html.indexOf('id="my-stories"'),html.indexOf('Story Inspirations'),html.indexOf('Explore Cinematic Styles')];
 assert.ok(sectionPositions.every((position,i)=>position>=0&&(i===0||position>sectionPositions[i-1])));
 for(const mode of ['original','product','image'])assert.ok(html.includes(`?mode=${mode}`));
 assert.match(html,/muted=""/);assert.match(html,/loop=""/);assert.match(html,/cinematic-poster-v1.jpg/);assert.match(html,/Play cinematic banner/);
 assert.match(html,/Illustrative concept reel/);for(const label of ['Shots','Scenes','Story','Animation'])assert.ok(html.includes(label));
 assert.match(html,/<label for="story-start-idea">Your story idea<\/label>/);assert.match(html,/Type your story idea here/);assert.match(html,/Continue with your story idea/);
});
test('Original Story keeps references optional and retains contextual Director tools',()=>{
 const html=render('original',{...input,idea:'A documentary about morning light.'});
 assert.match(html,/What story do you want to tell/);assert.match(html,/Your idea is enough to begin/);assert.match(html,/Choose references/);assert.match(html,/AI Story Director for Creative Idea/);
 for(const action of ['Improve storytelling','Visual direction','Cinematography','Refine motion','Continuity','Pacing'])assert.ok(html.includes(action));
 assert.match(html,/sd-develop-action/);assert.doesNotMatch(html,/Open Content Library|No sources available/);
});
test('Product Story requires a product visual as well as its creative idea',()=>{
 const noImage=render('product',{...input,idea:'A product story.'});assert.match(noImage,/Give your product a story/);
 assert.match(noImage,/<button[^>]*disabled=""[^>]*>[^]*?Develop Story/);
 const withImage=render('product',{...input,idea:'A product story.',sources:[image.reference]},[image]);
 assert.match(withImage,/Your product/);assert.match(withImage,/Owned reference/);assert.match(withImage,/Your reference library/);
});
test('Image to Story permits image-only input and offers explicit multimodal suggestion',()=>{
 const html=render('image',{...input,sources:[image.reference]},[image]);
 assert.match(html,/Find the story in your image/);assert.match(html,/Creative idea · optional/);assert.match(html,/Analyze image &amp; suggest idea/);
 assert.doesNotMatch(html,/<button[^>]*sd-develop-action[^>]*disabled/);
 assert.match(html,/Review the planning estimate/);
});
