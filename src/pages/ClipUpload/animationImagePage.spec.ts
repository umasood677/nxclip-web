import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendAnimationImages,assertImageCursor,ANIMATION_IMAGE_PAGE_SIZE} from './animationImagePage';
import type {ContentDto} from '@/services/apiClient';
const item=(id:string,type='image',createdAt='2026-11-29T10:00:00Z')=>({id,contentType:type,storageKey:`images/${id}`,createdAt,status:'draft'}) as ContentDto;
test('lazy image pages filter clips, merge uploads without duplicates, and keep newest first',()=>{
 const uploaded=item('new','image','2026-11-29T11:00:00Z');
 const first=appendAnimationImages([],[item('old'),item('clip','clip')]);
 const next=appendAnimationImages(appendAnimationImages(first,[uploaded]),[item('old'),uploaded,item('meme','meme')]);
 assert.equal(next[0].id,'new');assert.equal(next.length,3);assert.equal(ANIMATION_IMAGE_PAGE_SIZE,8);
 assert.ok(next.every(image=>image.contentType!=='clip'));
});
test('cursor progress stops at the end and rejects repeated/cyclic pages for explicit retry',()=>{
 assert.doesNotThrow(()=>assertImageCursor(undefined,'next',new Set()));
 assert.doesNotThrow(()=>assertImageCursor('next',undefined,new Set()));
 assert.throws(()=>assertImageCursor('next','next',new Set()),/could not load/);
 assert.throws(()=>assertImageCursor('next','old',new Set(['old'])),/could not load/);
});
