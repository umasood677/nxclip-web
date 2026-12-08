import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artworkPalette} from './FoundationLookbook';

test('the lookbook palette derives only from delivered opaque pixels',()=>{
 const pixels=new Uint8ClampedArray([12,24,34,255,12,24,34,255,224,168,96,255,255,0,255,0]);
 const palette=artworkPalette(pixels);assert.equal(palette.length,2);assert.equal(palette[0],'#101030');assert.ok(palette.includes('#f0b070'));assert.deepEqual(artworkPalette(new Uint8ClampedArray([255,0,255,0])),[]);
});

import {lookbookArtworkKey,lookbookStoryIndexes} from './lookbookPresentation';
test('lookbook sampling remains explicit and representative without assuming narrative significance',()=>{
 assert.deepEqual(lookbookStoryIndexes(10),[0,3,6,9]);assert.deepEqual(lookbookStoryIndexes(6),[0,1,3,5]);assert.deepEqual(lookbookStoryIndexes(3),[0,1,2]);assert.deepEqual(lookbookStoryIndexes(0),[]);
});
test('palette source identity includes the immutable artwork revision',()=>{
 const ref={kind:'content',id:'same',version:1,contentHash:'aaa'};assert.equal(lookbookArtworkKey(ref),lookbookArtworkKey({...ref}));assert.notEqual(lookbookArtworkKey(ref),lookbookArtworkKey({...ref,contentHash:'bbb'}));assert.notEqual(lookbookArtworkKey(ref),lookbookArtworkKey({...ref,version:2}));
});
test('equal-frequency colours use a deterministic tie order',()=>{
 const a=[224,32,32,255],b=[32,64,224,255];assert.deepEqual(artworkPalette(new Uint8ClampedArray([...a,...b])),artworkPalette(new Uint8ClampedArray([...b,...a])));
});
