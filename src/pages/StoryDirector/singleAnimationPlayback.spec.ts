import {test} from 'node:test';
import assert from 'node:assert/strict';
import {playSavedAnimation,savedAnimationFrame,type SavedAnimationVideo} from './singleAnimationPlayback';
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
