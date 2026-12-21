import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StoryReferencePreview,storyReferenceImages,referenceImageRatio} from './StoryReferencePreview';
import type {StorySourceOption} from './storyComposerContext';

const source=(id:string,kind:'content'|'brand-asset'='content'):StorySourceOption=>({id,title:'Portrait '+id,mediaType:'image',mediaPath:kind==='content'?`/content/${id}/media`:`/brands/kit/assets/${id}/media`,reference:{kind,id,version:1,contentHash:'a'.repeat(64),policy:'pinned'}});
test('reference preview follows attached order rather than library order and matches source kind',()=>{
 const first=source('first'),second=source('second'),wrongKind=source('first','brand-asset'),clip={...source('clip'),mediaType:'clip'};
 const sources=[second,wrongKind,clip,first],before=structuredClone(sources);
 assert.deepEqual(storyReferenceImages([first.reference,second.reference,clip.reference],sources),[first,second]);assert.deepEqual(sources,before);
 assert.deepEqual(storyReferenceImages([first.reference],[wrongKind]),[]);
});
test('references render together in a horizontal gallery with native portrait, landscape and square ratios',()=>{
 const images=[{...source('first'),aspectRatio:'9:16'},{...source('second'),aspectRatio:'16:9'},{...source('third'),aspectRatio:'1:1'}],html=renderToStaticMarkup(<StoryReferencePreview images={images}/>);
 assert.ok(html.includes('Story source references'));assert.ok(html.includes('Loading reference'));assert.ok(html.includes('aria-busy="true"'));assert.ok(html.includes('absolute inset-0 h-full w-full'));
 for(const [index,image] of images.entries())assert.ok(html.includes(`Reference ${index+1}: ${image.title}`));
 assert.ok(html.includes('Uploaded reference images'));assert.ok(html.includes('Previous references'));assert.ok(html.includes('Next references'));
 assert.ok(html.includes('--sd-reference-ratio:0.5625'));assert.ok(html.includes('--sd-reference-ratio:1.7777777777777777'));assert.ok(html.includes('--sd-reference-ratio:1'));assert.ok(!html.includes('Choose story reference'));
});
test('source proportions accept stored aspect ratios and fall back safely until natural dimensions load',()=>{
 assert.equal(referenceImageRatio('4 / 5'),.8);assert.equal(referenceImageRatio('1920:1080'),16/9);assert.equal(referenceImageRatio('0:9'),1);assert.equal(referenceImageRatio('9:0'),1);assert.equal(referenceImageRatio('unknown'),1);assert.equal(referenceImageRatio(),1);
});
test('unavailable or empty references expose useful text rather than an empty grey frame',()=>{
 const missing={...source('missing','brand-asset'),mediaPath:undefined};
 const html=renderToStaticMarkup(<StoryReferencePreview images={[missing]}/>);
 assert.ok(html.includes('This reference could not load.'));assert.ok(html.includes('Review this reference in Creative Input.'));assert.ok(!html.includes('Loading reference'));
 assert.ok(renderToStaticMarkup(<StoryReferencePreview images={[]}/>).includes('No image reference is available'));
});
