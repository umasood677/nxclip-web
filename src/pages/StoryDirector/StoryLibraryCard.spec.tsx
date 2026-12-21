import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {StoryLibraryCard} from './StoryLibraryCard';

const story={id:'planning-story',title:'Neon Reflections',version:2,project_id:'project',phase:'Story plan',resume_step:'story' as const,aspect:'16:9',duration_frames:900};
const render=(value:Parameters<typeof StoryLibraryCard>[0]['story'],initialStrip:boolean)=>renderToStaticMarkup(<MemoryRouter><StoryLibraryCard story={value} variant="overview" initialStrip={initialStrip} deleting={false} onDelete={()=>{throw Error('Read-only render');}}/></MemoryRouter>);

test('planning recent stories never reserve an empty artwork column in either initial layout',()=>{
 for(const initialStrip of [true,false])for(const aspect of ['16:9','9:16','1:1']){
  const html=render({...story,aspect},initialStrip);
  assert.ok(html.includes('is-planning-only'));assert.ok(html.includes('data-presentation="planning"'));assert.ok(!html.includes('is-cinematic-strip'));assert.ok(!html.includes('se-overview-cover'));assert.ok(!html.includes('se-overview-directions'));assert.ok(!html.includes('se-planned-art'));assert.ok(html.includes('Continue story'));assert.ok(html.includes('Manage Neon Reflections'));assert.ok(html.includes('story=planning-story&amp;step=story'));
 }
});
test('stories with saved artwork retain both existing overview presentations',()=>{
 for(const initialStrip of [true,false]){
  const html=render({...story,thumbnail_content_id:'existing-artwork',thumbnail_content_ids:['existing-artwork']},initialStrip);
  assert.ok(!html.includes('is-planning-only'));assert.ok(html.includes('se-overview-cover'));assert.ok(html.includes('se-overview-directions'));assert.ok(html.includes(`data-presentation="${initialStrip?'strip':'overview'}"`));
 }
});

test('Recent Stories displays its saved style in both layouts without needing an artwork preview',()=>{
 for(const initialStrip of [false,true])for(const thumbnail_content_id of [undefined,'saved-image']){
  const html=render({...story,production_style:'live-action',thumbnail_content_id},initialStrip);
  assert.ok(html.includes('<strong><em>Live-action Realism</em></strong>'));assert.ok(!html.includes('Visual Direction Style:'));
 }
 assert.ok(!render(story,false).includes('Visual Direction Style:'));
});
