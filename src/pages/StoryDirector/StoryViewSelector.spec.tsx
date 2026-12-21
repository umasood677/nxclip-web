import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StoryViewSelector} from './StoryViewSelector';
const onSelect=()=>{throw Error('Rendering must never select or load a story');};

test('a single Master Story is plain text with no irrelevant authority explanation',()=>{
 const html=renderToStaticMarkup(<StoryViewSelector documents={[]} selected="master" loading={false} onSelect={onSelect}/>);
 assert.ok(html.includes('Story view'));assert.ok(html.includes('<strong>Master Story</strong>'));assert.ok(!html.includes('<select'));assert.ok(!html.includes('Shared narrative authority'));assert.ok(!html.includes('Creative directions follow'));
});
test('available saved directions enable the labeled selector and contextual explanation',()=>{
 const documents=[{id:'direction-one',title:'Quiet Resolve'},{id:'direction-two',title:'A New Beginning'}];
 for(const selected of ['master','direction-two']){
  const html=renderToStaticMarkup(<StoryViewSelector documents={documents} selected={selected} loading={false} onSelect={onSelect}/>);
  assert.ok(html.includes('<select'));assert.ok(html.includes('Creative Direction 1'));assert.ok(html.includes('Quiet Resolve'));assert.ok(html.includes('A New Beginning'));
  assert.ok(html.includes(selected==='master'?'Creative directions follow this Master Story.':'This creative direction follows the Master Story.'));
  assert.ok(html.includes(`value="${selected}" selected=""`));
 }
});
test('loading announces progress while retaining the usable Master Story label',()=>{
 const html=renderToStaticMarkup(<StoryViewSelector documents={[]} selected="master" loading onSelect={onSelect}/>);
 assert.ok(html.includes('role="status"'));assert.ok(html.includes('Loading story views...'));assert.ok(html.includes('Master Story'));assert.ok(!html.includes('<select'));
});
