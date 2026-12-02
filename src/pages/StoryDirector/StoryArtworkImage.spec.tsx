import assert from 'node:assert/strict';
import test from 'node:test';
import {artworkContentRows} from './StoryArtworkImage';

test('presentation crop removes only narrow, uniform embedded black bands',()=>{
 const width=100,height=100,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(y<7||y>=91){const i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=0;}
 assert.deepEqual(artworkContentRows(pixels,width,height),{top:7,bottom:9});
 // A non-uniform dark edge is artwork, not a letterbox.
 for(let y=0;y<7;y++)for(let x=0;x<5;x++){const i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=40;}
 assert.deepEqual(artworkContentRows(pixels,width,height),{top:0,bottom:9});
});

test('unframed and wholly dark images are preserved',()=>{
 assert.deepEqual(artworkContentRows(new Uint8ClampedArray(40000).fill(255),100,100),{top:0,bottom:0});
 const black=new Uint8ClampedArray(40000);for(let i=3;i<black.length;i+=4)black[i]=255;
 assert.deepEqual(artworkContentRows(black,100,100),{top:0,bottom:0});
});
