import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialRecentStrip,rememberRecentStart,RECENT_LAYOUT_INTERVAL_MS,recentStripAt,RECENT_LAYOUT_GROUP} from './recentStoryLayouts';
test('recent stories retain both layout orders, vary first visits and avoid repeating the previous visit start',()=>{
 const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
 assert.equal(initialRecentStrip('one',storage,()=>.1),true);assert.equal(initialRecentStrip('two',storage,()=>.9),false);
 rememberRecentStart('one',true,storage);assert.equal(initialRecentStrip('one',storage,()=>.1),false);
 rememberRecentStart('one',false,storage);assert.equal(initialRecentStrip('one',storage,()=>.9),true);
 assert.equal(initialRecentStrip('two',storage,()=>.9),false);assert.equal(RECENT_LAYOUT_INTERVAL_MS,8000);
 assert.equal(initialRecentStrip('one',{getItem:()=>{throw Error('Storage disabled');}},()=>.1),true);
});

test('Recent Stories uses a visit-wide alternating order, including first entry and storage-free browsing',()=>{
 for(const start of [false,true])assert.deepEqual([0,1,2].map(index=>recentStripAt(index,start)),[start,!start,start]);
 const values=new Map<string,string>(),storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 const first=initialRecentStrip(RECENT_LAYOUT_GROUP,storage,()=>.9);rememberRecentStart(RECENT_LAYOUT_GROUP,first,storage);
 const next=initialRecentStrip(RECENT_LAYOUT_GROUP,storage,()=>.9);assert.notEqual(first,next);
 assert.deepEqual([0,1,2].map(index=>recentStripAt(index,next)),[next,!next,next]);
});
