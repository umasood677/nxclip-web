import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storyboardStripPosition} from './storyboardStripGeometry';
const close=(actual:number,expected:number)=>assert(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);
test('uniform cards map variable-duration shot boundaries and interior frames exactly',()=>{
 let start=0;const items=[90,100,90,100,110,100,80,60,80,90].map(durationFrames=>{const row={startFrame:start,durationFrames};start+=durationFrames;return row;});
 for(const [index,item] of items.entries()){close(storyboardStripPosition(item.startFrame,items),index*10);close(storyboardStripPosition(item.startFrame+item.durationFrames/2,items),index*10+5);close(storyboardStripPosition(item.startFrame+item.durationFrames,items),(index+1)*10);}
 close(storyboardStripPosition(450,items),100*(4+70/110)/10);
 let previous=-1;for(let frame=0;frame<=900;frame++){const current=storyboardStripPosition(frame,items);assert(current>previous);previous=current;}
});
test('single-shot, empty strips and out-of-range frames remain bounded',()=>{
 const items=[{startFrame:0,durationFrames:180}];close(storyboardStripPosition(90,items),50);close(storyboardStripPosition(-1,items),0);close(storyboardStripPosition(200,items),100);close(storyboardStripPosition(0,[]),0);close(storyboardStripPosition(NaN,items),0);
});
