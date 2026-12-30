import React from 'react';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {soloGain} from './SavedVoiceAudio';
import {ClipTiming} from './ClipTiming';
import {SourceWave,sourceFrameAt} from './TrackSourceEditor';
import {CinemaTransport} from './CinemaTransport';

test('solo gain applies track volume once with frame-relative fades and mute',()=>{
 const mix={volume:.6,muted:false,fadeIn:1,fadeOut:2};
 assert.deepEqual([0,.5,1,3,4,5].map(t=>soloGain(mix,t,5)),[0,.3,.6,.6,.3,0]);
 assert.equal(soloGain({...mix,muted:true},2,5),0);
});
test('selection clamps to whole frames without changing the five-second placement',()=>{
 assert.deepEqual([0,.5,1].map(x=>sourceFrameAt(x,75,720,150)),[0,285,570]);
 const html=renderToStaticMarkup(<SourceWave id="a" total={720} length={150} offset={570} fps={30} disabled={false} move={()=>{}} fades={[15,15]}/>);
 assert.match(html,/19.00 to 24.00 seconds/);
 assert.match(html,/570 39 585 1 705 1 720 39/);
 assert.match(html,/Loading waveform/);
});
test('timing uses measured footage and leaves source read-only',()=>{
 const html=renderToStaticMarkup(<ClipTiming frames={75} fps={30} playing={false} source={{duration:4,url:'blob:test'}} range="15–17.50"/>);
 assert.match(html,/2.50s of 4.00s source/);
 assert.match(html,/62.5%/);
 assert.doesNotMatch(html,/input/);
});
test('screening controls group playback without diagnostics or production actions',()=>{
 const noop=()=>{};
 const html=renderToStaticMarkup(<CinemaTransport items={[{startFrame:0}]} index={0} scene="City" title="Rain" frame={12} total={900} time={String} status="Buffering" playing muted fullscreen canPlay seek={noop} toggle={noop} toggleMute={noop} toggleFullscreen={noop} pending={false} busy={false} monitorControls={<button>Loop</button>} volumeControl={<input/>}/>);
 assert.match(html,/rv-left.*Unmute preview.*rv-center.*Previous shot.*Pause.*Next shot.*rv-right.*Loop.*Exit fullscreen/);
 assert.match(html,/City · Shot 1 · Rain/);
 assert.match(html,/Buffering/);
 assert.doesNotMatch(html,/prepareMs|Regenerate/);
});
import {ReviewSequence} from './ReviewSequence';
import type {ComponentProps} from 'react';
test('Review matches Production size and puts the cut and cursor at the same visual boundary',()=>{
 const items=[{id:'a',startFrame:0,durationFrames:30},{id:'b',startFrame:30,durationFrames:90}];
 const props={direction:{timeline:{output:{frameRate:{numerator:30,denominator:1},durationFrames:120},tracks:[{items}]},scenes:[]},shots:items.map(item=>({item,shot:{id:item.id,title:item.id}})),active:1,frame:30,prepared:0,player:null} as unknown as ComponentProps<typeof ReviewSequence>;
 const html=renderToStaticMarkup(<ReviewSequence {...props}/>);
 assert.match(html,/min-width:320px/);
 assert.match(html,/height:28.125cqw/);
 assert.match(html,/rv-cursor" style="left:50%/);
 assert.match(html,/left:50%;width:50%/);
});
