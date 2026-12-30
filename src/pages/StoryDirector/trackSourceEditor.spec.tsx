import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryAudioAssetTrack} from '@/lib/storyCore/contracts/audio-hierarchy';
import {TrackSourceEditor,sourceFrameAt} from './TrackSourceEditor';

test('drag preserves the grip position and clamps to complete passages',()=>{
 assert.equal(sourceFrameAt(0,150,3690,300),0);
 assert.equal(sourceFrameAt(1,0,3690,300),3390);
 assert.equal(sourceFrameAt(1050/3690,150,3690,300),900);
 assert.equal(sourceFrameAt(.5,12,300,300),0);
});
test('track editor shows the chosen source range independently of placement and does not save on open',()=>{
 const direction=createStoryExample('single');
 direction.timeline.output.frameRate={numerator:30,denominator:1};
 const track={id:'test',scope:{kind:'story',id:direction.id},role:'music',audio:{id:'music'},volume:.4,sourceDurationFrames:3690,sourceInFrame:900,startFrame:600,endFrame:900,fadeInFrames:15,fadeOutFrames:30,muted:false} as StoryAudioAssetTrack;
 const html=renderToStaticMarkup(<TrackSourceEditor direction={direction} track={track} remove={()=>assert.fail()} onCommand={()=>assert.fail()}/>);
 for(const text of ['Preview music','Mute track','Track volume','40%','Move source selection','30.00 to 40.00 seconds','00:20.00','00:30.00','Play selection','Mute preview','Source offset in seconds','Fade in in seconds','Fade out in seconds'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/Listen to saved voice|Apply selection/);
});
