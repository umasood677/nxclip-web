import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialRecentStrip,rememberRecentStart,RECENT_LAYOUT_INTERVAL_MS} from './recentStoryLayouts';
test('recent stories retain both layout orders, vary first visits and avoid repeating the previous visit start',()=>{
 const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
 assert.equal(initialRecentStrip('one',storage,()=>.1),true);assert.equal(initialRecentStrip('two',storage,()=>.9),false);
 rememberRecentStart('one',true,storage);assert.equal(initialRecentStrip('one',storage,()=>.1),false);
 rememberRecentStart('one',false,storage);assert.equal(initialRecentStrip('one',storage,()=>.9),true);
 assert.equal(initialRecentStrip('two',storage,()=>.9),false);assert.equal(RECENT_LAYOUT_INTERVAL_MS,8000);
 assert.equal(initialRecentStrip('one',{getItem:()=>{throw Error('Storage disabled');}},()=>.1),true);
});
