import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pendingUploadPreviews, applyPreviewDetail } from './libraryPreviewSync';
import type { LibraryItem } from '../../../services/contentLibraryApi';
const now=Date.parse('2026-12-15T14:00:00Z');
const upload=(id:string):LibraryItem=>({id,kind:'asset',title:'New upload',source:{kind:'content',id},studio:'uploads',origin:'upload',mediaType:'image',status:'generated',createdAt:new Date(now).toISOString(),mediaPath:`/content/${id}/media`});
test('automatic preview checks target only recent missing owned upload visuals and stay bounded',()=>{
  assert.equal(pendingUploadPreviews(Array.from({length:20},(_,i)=>upload(String(i))),now).length,6);
  assert.deepEqual(pendingUploadPreviews([
    {...upload('old'),createdAt:'2026-01-01'}, {...upload('ready'),thumbnailPath:'thumbnail'},
    {...upload('audio'),mediaType:'audio'}, {...upload('failed'),status:'failed'},
    {...upload('generated'),origin:'generated'}, {...upload('brand'),source:{kind:'brand-asset',id:'brand'}},
    upload('waiting'),
  ],now).map(item=>item.id),['waiting']);
});
test('thumbnail completion patches the card without clearing pages, changing order or dropping metadata',()=>{
  const first=upload('first'),second=upload('second');
  const pages=[{items:[first,second],hasMore:true,nextCursor:'saved-cursor',pageIndex:2,cursor:'previous'}];
  const updated={...first,thumbnailPath:'/content/library/assets/first/thumbnail'};
  const result=applyPreviewDetail(pages,updated);
  assert.equal(result[0].nextCursor,'saved-cursor');assert.equal(result[0].pageIndex,2);
  assert.deepEqual(result[0].items,[updated,second]);assert.equal(result[0].items[0].title,first.title);
  assert.equal(pages[0].items[0].thumbnailPath,undefined);
});
