import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artworkPalette} from './FoundationLookbook';

test('the lookbook palette derives only from delivered opaque pixels',()=>{
 const pixels=new Uint8ClampedArray([12,24,34,255,12,24,34,255,224,168,96,255,255,0,255,0]);
 const palette=artworkPalette(pixels);assert.equal(palette.length,2);assert.equal(palette[0],'#101030');assert.ok(palette.includes('#f0b070'));assert.deepEqual(artworkPalette(new Uint8ClampedArray([255,0,255,0])),[]);
});
