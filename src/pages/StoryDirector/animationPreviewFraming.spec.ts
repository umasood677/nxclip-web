import {test} from 'node:test';
import assert from 'node:assert/strict';
import {animationPreviewFillScale} from './animationPreviewFraming';
function frame(top=0,bottom=0,left=0,right=0){const pixels=new Uint8ClampedArray(128*72*4);for(let y=0;y<72;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=y<top||y>=72-bottom||x<left||x>=128-right?0:90;pixels[i+3]=255;}return pixels;}
test('encoded top and bottom padding fills the story frame without changing aspect ratio',()=>{
 assert.equal(animationPreviewFillScale(frame(8,8),128,72),72/56);
});
test('full-frame and uniformly dark footage retain their original framing',()=>{
 assert.equal(animationPreviewFillScale(frame(),128,72),1);
 assert.equal(animationPreviewFillScale(new Uint8ClampedArray(128*72*4),128,72),1);
});
test('pillarboxing can fill while one-sided scene shadows never trigger cropping',()=>{
 assert.equal(animationPreviewFillScale(frame(0,0,10,10),128,72),128/108);
 assert.equal(animationPreviewFillScale(frame(8,0),128,72),1);
});
