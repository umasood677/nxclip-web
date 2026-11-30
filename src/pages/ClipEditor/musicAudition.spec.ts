import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMusicAudition} from './musicAudition';
import {CLIP_MUSIC_CATALOG} from '../../lib/storyCore/contracts/music-catalog';
function fixture(){
 const events:{active:Array<string|null>;progress:number[];loading:boolean[];errors:string[]}={active:[],progress:[],loading:[],errors:[]};
 const audios:Array<HTMLAudioElement>=[];
 const player=createMusicAudition({active:v=>events.active.push(v),progress:v=>events.progress.push(v),loading:v=>events.loading.push(v),error:v=>events.errors.push(v)},()=>{
  const audio={currentTime:0,volume:0,muted:true,play:()=>Promise.resolve(),pause:()=>{},removeAttribute:()=>{},load:()=>{}} as unknown as HTMLAudioElement;audios.push(audio);return audio;
 });return {player,events,audios};
}
test('preview is audible independently and progress follows decoded playback time',()=>{
 const {player,events,audios}=fixture();player.play('1','track');const a=audios[0];
 assert.equal(a.volume,.75);assert.equal(a.muted,false);assert.equal(events.loading.at(-1),true);
 a.onplaying?.call(a,new Event('playing'));a.currentTime=3;a.ontimeupdate?.call(a,new Event('timeupdate'));assert.equal(events.progress.at(-1),20);
 a.currentTime=15;a.ontimeupdate?.call(a,new Event('timeupdate'));assert.equal(events.active.at(-1),null);
});
test('failed loading resets the control and reports an actionable error',()=>{
 const {player,events,audios}=fixture();player.play('1','track');audios[0].onerror?.call(audios[0],new Event('error'));assert.equal(events.active.at(-1),null);assert.equal(events.loading.at(-1),false);assert.equal(events.errors.length,1);
});
test('switching tracks ignores late events from the previous audio element',()=>{
 const {player,events,audios}=fixture();player.play('1','first');const late=audios[0].onended;player.play('2','second');late?.call(audios[0],new Event('ended'));assert.equal(events.active.at(-1),'2');player.stop();
});
test('tracks shorter than fifteen seconds stop cleanly at their actual end',()=>{
 const {player,events,audios}=fixture();player.play('short','track');audios[0].onended?.call(audios[0],new Event('ended'));assert.equal(events.active.at(-1),null);assert.equal(events.errors.length,0);
});
test('every catalog selection gets its own preview and clean stop',()=>{
 const {player,events,audios}=fixture();
 for(const track of CLIP_MUSIC_CATALOG){
  player.play(track.id,track.url);assert.equal(events.active.at(-1),track.id);
  const audio=audios.at(-1)!;audio.onplaying?.call(audio,new Event('playing'));assert.equal(events.loading.at(-1),false);
  player.stop();assert.equal(events.active.at(-1),null);
 }
 assert.equal(audios.length,13);
});
test('browser playback rejection clears loading and explains how to retry',async()=>{
 const errors:string[]=[];let active:string|null=null;
 const audio={play:()=>Promise.reject({name:'NotAllowedError'}),pause:()=>{},removeAttribute:()=>{},load:()=>{}} as unknown as HTMLAudioElement;
 const player=createMusicAudition({active:v=>{active=v;},progress:()=>{},loading:()=>{},error:v=>errors.push(v)},()=>audio);
 player.play('1','url');await Promise.resolve();assert.equal(active,null);assert.match(errors[0],/browser blocked/);
});
