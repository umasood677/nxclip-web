import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSequencePreview,type SequenceVideo} from './sequencePreview';
function fixture(){let source='',clock=0,playing=false,plays=0;const errors:string[]=[];const video:SequenceVideo={currentTime:0,readyState:1,playbackRate:1,play:async()=>{plays++;},pause:()=>{}};const control=createSequencePreview({video:()=>video,source:id=>{source=id;},clock:ms=>{clock=ms;},playing:v=>{playing=v;},error:m=>errors.push(m)});const sources=[{contentId:'a',instanceId:'one',order:0,inMs:0,outMs:5200},{contentId:'b',instanceId:'two',order:1,inMs:1000,outMs:6200},{contentId:'c',instanceId:'three',order:2,inMs:0,outMs:5200}];control.configure(sources,[],1);return {control,video,sources,errors,state:()=>({source,clock,playing,plays})};}
test('plays all three sources on one 15.6 second clock and loops to the beginning',()=>{const f=fixture();assert.equal(f.control.duration(),15600);f.control.metadata(f.video);f.control.toggle();f.video.currentTime=5.2;f.control.tick(f.video);assert.equal(f.state().source,'b');assert.equal(f.state().clock,5200);f.control.metadata(f.video);assert.equal(f.video.currentTime,1);assert.equal(f.state().playing,true);f.video.currentTime=6.2;f.control.tick(f.video);assert.equal(f.state().source,'c');f.control.metadata(f.video);f.video.currentTime=5.2;f.control.tick(f.video);assert.equal(f.state().source,'a');assert.equal(f.state().clock,0);assert.equal(f.state().playing,true);});
test('scrubs across boundaries and preserves each source in-point',()=>{const f=fixture();f.control.seek(7200);assert.equal(f.state().source,'b');f.control.metadata(f.video);assert.equal(f.video.currentTime,3);assert.equal(f.state().clock,7200);assert.equal(f.state().playing,false);});
test('repeated instances of the same source still seek to their own trims',()=>{const f=fixture();f.control.configure([{...f.sources[0],inMs:1000,outMs:3000},{...f.sources[0],instanceId:'repeat',order:1,inMs:4000,outMs:6000}],[],1);f.control.metadata(f.video);f.control.toggle();f.video.currentTime=3;f.control.tick(f.video);assert.equal(f.video.currentTime,4);assert.equal(f.control.position(),2000);});
test('native ended advances a rounded source end and paused seeking never starts playback',()=>{const f=fixture();f.control.metadata(f.video);f.control.toggle();f.video.currentTime=5.19;f.control.ended();assert.equal(f.state().source,'b');f.control.pause();f.control.metadata(f.video);const plays=f.state().plays;f.control.seek(11000);f.control.metadata(f.video);assert.equal(f.state().plays,plays);});
test('uses the approved join timing and speed instead of a first-source duration',()=>{const f=fixture();f.control.configure(f.sources,[{afterIndex:0,type:'flash',durationMs:400,preserveDuration:true}],2);assert.equal(f.control.duration(),15600);f.control.metadata(f.video);assert.equal(f.video.playbackRate,2);f.control.seek(15600);f.control.toggle();assert.equal(f.control.position(),0);});

test('late ended events from the previous media never skip the next source',()=>{const f=fixture();f.control.metadata(f.video);f.control.toggle();f.video.currentTime=5.2;f.control.tick(f.video);f.control.ended();assert.equal(f.state().source,'b');f.control.metadata(f.video);f.control.ended();assert.equal(f.state().source,'b');assert.equal(f.control.position(),5200);});


test('preloaded next decoder starts without waiting for another metadata event',()=>{
 let active:SequenceVideo;let playing=false;
 const first:SequenceVideo={currentTime:0,readyState:2,playbackRate:1,play:async()=>{},pause:()=>{}};
 const next:SequenceVideo={...first};active=first;
 const control=createSequencePreview({video:()=>active,source:id=>{active=id==='a'?first:next;return active;},clock:()=>{},playing:v=>{playing=v;},error:()=>{}});
 control.configure([{contentId:'a',order:0,inMs:0,outMs:2000},{contentId:'b',order:1,inMs:1000,outMs:3000}],[{afterIndex:0,type:'crossfade',durationMs:400,preserveDuration:true}],1);
 control.toggle();first.currentTime=2;control.tick(first);
 assert.equal(control.loading(),false);assert.equal(active,next);assert.equal(next.currentTime,1);assert.equal(playing,true);
 first.currentTime=2.2;control.tick(first);assert.equal(control.position(),2000);
 assert.ok(Math.abs(control.transition()!.progress-.5)<.001);next.currentTime=1.2;control.tick(next);assert.equal(control.transition()!.progress,1);
});


test('centered transition holds the incoming first frame before its source boundary without shortening the sequence',()=>{
 let now=0;let active:SequenceVideo;const clocks:number[]=[];
 const first:SequenceVideo={currentTime:0,readyState:2,playbackRate:1,play:async()=>{},pause:()=>{}};const second={...first};active=first;
 const control=createSequencePreview({now:()=>now,video:()=>active,source:id=>{active=id==='a'?first:second;return active;},clock:ms=>clocks.push(ms),playing:()=>{},error:()=>{}});
 control.configure([{contentId:'a',order:0,inMs:0,outMs:2000},{contentId:'b',order:1,inMs:1000,outMs:3000}],[{afterIndex:0,type:'crossfade',durationMs:400,preserveDuration:true}],1);
 control.toggle();first.currentTime=1.8;control.tick(first);assert.equal(active,second);assert.equal(control.position(),1800);assert.equal(second.currentTime,1);assert.equal(control.transition()!.progress,0);
 now=100;control.tick(second);assert.equal(control.position(),1900);assert.equal(second.currentTime,1);assert.equal(control.transition()!.progress,.25);
 now=200;control.tick(second);assert.equal(control.position(),2000);assert.equal(control.transition()!.progress,.5);
 second.currentTime=1.2;control.tick(second);assert.equal(control.position(),2200);assert.equal(control.transition()!.progress,1);assert.equal(control.duration(),4000);
});
