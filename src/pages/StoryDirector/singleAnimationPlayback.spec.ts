import {test} from 'node:test';
import assert from 'node:assert/strict';
import {playSavedAnimation,savedAnimationFrame,savedAnimationPlaybackPosition,type SavedAnimationVideo} from './singleAnimationPlayback';
function decoder(){let plays=0;const video:SavedAnimationVideo={currentTime:0,duration:4,readyState:4,paused:true,ended:false,play:async()=>{plays++;video.paused=false;},pause:()=>{video.paused=true;}};return {video,plays:()=>plays};}
test('selecting a saved animation starts its decoder without requiring every other shot to be generated',async()=>{
 const {video,plays}=decoder();await playSavedAnimation(video,90,30);assert.equal(plays(),1);assert.equal(video.paused,false);
});
test('completed saved shot replay restarts at its beginning and uses only planned frames',async()=>{
 const {video}=decoder();video.currentTime=3;await playSavedAnimation(video,90,30);assert.equal(video.currentTime,0);
 video.currentTime=4;assert.equal(savedAnimationFrame(video,100,90,30),189);
});
test('preview clock follows decoded media and holds while the decoder buffers',()=>{
 const {video}=decoder();video.currentTime=1.5;assert.equal(savedAnimationFrame(video,90,90,30),135);
 video.readyState=1;video.paused=true;assert.equal(savedAnimationFrame(video,90,90,30),135);
});
test('browser playback rejection remains observable and never changes the saved clip',async()=>{
 const {video}=decoder();video.play=async()=>{throw Error('play blocked');};await assert.rejects(playSavedAnimation(video,90,30),/play blocked/);assert.equal(video.currentTime,0);
});
test('a 90-frame shot reaches exactly three seconds while retaining its final decoded frame',async()=>{
 const {video}=decoder();video.currentTime=89/30;
 await playSavedAnimation(video,90,30);assert.equal(video.currentTime,89/30);
 assert.deepEqual(savedAnimationPlaybackPosition(video,0,90,30),{frame:89,finished:false,displayFrame:89});
 video.currentTime=3;
 assert.deepEqual(savedAnimationPlaybackPosition(video,0,90,30),{frame:89,finished:true,displayFrame:90});
 assert.equal(savedAnimationPlaybackPosition(video,100,90,30).displayFrame,190);
});
test('an unexpectedly short source is not represented as reaching the full planned duration',()=>{
 const {video}=decoder();video.currentTime=video.duration=2;video.ended=true;
 const position=savedAnimationPlaybackPosition(video,0,90,30);
 assert.equal(position.finished,false);assert.equal(position.displayFrame,60);
});
