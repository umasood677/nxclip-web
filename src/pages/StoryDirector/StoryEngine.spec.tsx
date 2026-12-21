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
 const labels=['AI Story Engine cinematic introduction','Start Your Next Story','Recent Stories','Story Inspirations','Visual Production Styles'];
 const sectionPositions=[html.indexOf(labels[0]),html.indexOf('Start Your Next Story'),html.indexOf('id="recent-stories"'),html.indexOf('Story Inspirations'),html.indexOf('Visual Production Styles')];
 assert.ok(sectionPositions.every((position,i)=>position>=0&&(i===0||position>sectionPositions[i-1])));
 for(const mode of ['original','product','image'])assert.ok(html.includes(`?mode=${mode}`));
 assert.match(html,/Original Story Engine cinematic animation/);assert.match(html,/muted=""/);assert.match(html,/se-hero-visual/);assert.match(html,/Play cinematic banner/);
 assert.match(html,/Owner-approved visual production showcase/);for(const label of ['Shots','Scenes','Story','Animation'])assert.ok(html.includes(label));
 assert.match(html,/productionStyle=live-action/);assert.match(html,/Product Story showcase/);assert.match(html,/Start a story with AI assistance/);assert.match(html,/id="story-start-idea"/);assert.doesNotMatch(html,/Unified Story Composer|Creative control|Story Composer tools|Custom Direction/);
});
test('Original Story keeps references optional and retains contextual Director tools',()=>{
 const html=render('original',{...input,idea:'A documentary about morning light.'});
 assert.match(html,/What story do you want to tell/);assert.match(html,/Unified Story Composer/);assert.match(html,/Story Composer tools/);assert.doesNotMatch(html,/sd-source-guide|sd-idea-director-prompt/);
 for(const action of ['References','Brand Kit','AI Director','Advanced','AI-Assisted','Custom Direction'])assert.ok(html.includes(action));assert.doesNotMatch(html,/Motion &amp; visual direction/);
 assert.match(html,/sd-develop-action/);assert.doesNotMatch(html,/Open Content Library|No sources available/);
});
test('Product Story requires a product visual as well as its creative idea',()=>{
 const noImage=render('product',{...input,idea:'A product story.'});assert.match(noImage,/Your product. Your story./);
 assert.match(noImage,/<button[^>]*disabled=""[^>]*>[^]*?Create Story/);
 const withImage=render('product',{...input,idea:'A product story.',sources:[image.reference]},[image]);
 assert.match(withImage,/Your product/);assert.match(withImage,/Owned reference/);assert.match(withImage,/Selected story references/);
});
test('Image to Story permits image-only input and offers explicit multimodal suggestion',()=>{
 const html=render('image',{...input,sources:[image.reference]},[image]);
 assert.match(html,/>Image to Story<\/h1>/);assert.match(html,/Creative idea/);assert.match(html,/Optional/);assert.match(html,/AI Director/);
 assert.doesNotMatch(html,/<button[^>]*sd-develop-action[^>]*disabled/);
 assert.doesNotMatch(html,/Approve the estimate to create your story/);
});
