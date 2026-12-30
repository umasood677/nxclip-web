import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { previewClock, LibraryAudioRow, useLibraryAudio, type LibraryAudioTransport } from './LibraryAudio';
import type { LibraryItem } from '../../../services/contentLibraryApi';
const recording: LibraryItem = { id: 'saved-recording', kind: 'asset', title: 'Elijah — Scene 1 Narration', mediaType: 'audio', studio: 'story', origin: 'generated', status: 'generated', createdAt: '2026-12-14', mediaPath: '/content/saved-recording/media', audio: { excerpt: 'Another storm. Another night.', durationMs: 4224, assignedStartMs: 1000, assignedEndMs: 6000, recordingState: 'current' }, project: { id: 'story', title: 'The Mariner’s Lantern' } };
const transport: LibraryAudioTransport = { active: undefined, playing: false, loading: false, media: {current:null}, duration: 0, volume: 1, error: '', toggle: async () => {}, stop: () => {}, seek: () => {}, changeVolume: () => {}, element: <audio /> };
test('audio cards use real recording duration and contextual narration, never image or Draft fallbacks', () => {
  const html = renderToStaticMarkup(<LibraryAudioRow item={recording} transport={transport} actions={<button>Actions</button>} />);
  assert.ok(html.includes('Elijah — Scene 1 Narration')); assert.ok(html.includes('Another storm. Another night.'));
  assert.ok(html.includes('4.22s recording')); assert.ok(html.includes('Assigned 0:01.00')); assert.ok(html.includes('0:06.00'));
  assert.ok(!html.includes('<img')); assert.ok(!html.includes('Draft')); assert.ok(!html.includes('<audio')); assert.ok(!html.includes('src='));
});
test('unknown recording duration is preserved rather than substituted with assigned time', () => {
  const item = { ...recording, audio: { ...recording.audio, durationMs: undefined } };
  const html = renderToStaticMarkup(<LibraryAudioRow item={item} transport={transport} actions={null} />);
  assert.ok(html.includes('Duration unavailable')); assert.ok(!html.includes('0:05 recording'));
});
test('one unselected transport mounts without a media source or metadata preloading', () => {
  function Preview() { const player = useLibraryAudio('uploads'); return <>{player.element}</>; }
  const html = renderToStaticMarkup(<Preview />);
  assert.equal((html.match(/<audio/g) || []).length, 1); assert.ok(html.includes('preload="none"')); assert.ok(!html.includes('src=')); assert.ok(!html.includes('autoplay'));
});

import {catalogLibraryItem,AUDIO_CATALOG_CATEGORIES} from '../../../services/audioCatalogApi';
test('catalog uses the existing player with preview only and no invented classifications',()=>{
 for(const [category,label] of AUDIO_CATALOG_CATEGORIES){
 const item=catalogLibraryItem({id:'a',category,title:'Fixture',revision:1,source:{creator:'Tester',pageUrl:'https://example.org'},license:{id:'CC0-1.0',evidence:[]},metadata:{},previewPath:'/content/library/audio-catalog/a/preview'});
 const html=renderToStaticMarkup(<LibraryAudioRow item={item} transport={transport} actions={null}/>);
 assert.ok(html.includes(label)&&html.includes('Play Fixture'));assert.doesNotMatch(html,/Voice recording|<audio|src=/);
 }
});

test('audio preview clock preserves short durations and carries rounded minutes',()=>{
 assert.equal(previewClock(0),'0:00.00');
 assert.equal(previewClock(.38),'0:00.38');
 assert.equal(previewClock(24.03),'0:24.03');
 assert.equal(previewClock(59.999),'1:00.00');
});
test('active preview uses the monitor sliders and the actual preview duration',()=>{
 const html=renderToStaticMarkup(<LibraryAudioRow item={recording} transport={{...transport,active:'asset:content:'+recording.id,duration:2.3456}} actions={null}/>);
 assert.equal(html.match(/sd-timing-slider/g)?.length,2);
 assert.ok(html.includes('0:00.00 / 0:02.35'));
 assert.ok(html.includes('max="2.3456"')&&html.includes('step="any"')&&html.includes('--timing-progress:0%'));
});
