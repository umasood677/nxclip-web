import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clipCarouselPageOffset} from './clipCarouselPaging';

test('a full next group advances six tiles',()=>{assert.equal(clipCarouselPageOffset(0,1200,12,1,2412),1212);});
test('seven clips advance only one tile and keep the viewport filled',()=>{assert.equal(clipCarouselPageOffset(0,1200,12,1,1402),202);assert.equal(clipCarouselPageOffset(202,1200,12,1,1402),202);});
test('eight clips advance only the remaining two tiles',()=>{assert.equal(clipCarouselPageOffset(0,1200,12,1,1604),404);});
test('back from a partial final group returns without overscrolling',()=>{assert.equal(clipCarouselPageOffset(202,1200,12,-1,1402),0);assert.equal(clipCarouselPageOffset(0,1200,12,-1,1402),0);});
test('a short listing never scrolls into empty space',()=>{assert.equal(clipCarouselPageOffset(0,1200,12,1,800),0);});
test('responsive and resized viewports clamp to their actual content',()=>{assert.equal(clipCarouselPageOffset(0,720,12,1,1452),732);assert.equal(clipCarouselPageOffset(1212,1600,12,1,2412),812);});
