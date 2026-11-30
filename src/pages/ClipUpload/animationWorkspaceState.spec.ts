import {test} from 'node:test';
import assert from 'node:assert/strict';
import {animationReady,animationRequestQuery} from './animationWorkspaceState';
import type {ContentDto} from '@/services/apiClient';
const base:ContentDto={id:'saved',userId:'owner',title:'Test',description:'',contentType:'clip',thumbnailUrl:'',createdAt:'2026-11-29T00:00:00Z',status:'processing',renderStatus:'processing',clipEditSpec:{sourceContentId:'image'}};
test('failed, queued and blocked requests remain in creation even if an old media key exists',()=>{
 for(const phase of ['queued','processing','failed','cancelled']){const row={...base,storageKey:'old.mp4',renderStatus:phase};assert.equal(animationReady(row),false);const query=animationRequestQuery(new URLSearchParams('mode=ai&clip=old&intent=keep'),row);assert.equal(query.get('clip'),null);assert.equal(query.get('request'),'saved');assert.equal(query.get('intent'),'keep');assert.equal(query.get('asset'),'image');}
 assert.equal(animationReady({...base,status:'draft',storageKey:'old.mp4',renderStatus:undefined}),false);
 assert.equal(animationReady({...base,status:'draft',renderStatus:'completed'}),false);
});
test('only completed video promotes the saved request to the generated preview',()=>{
 const row={...base,status:'draft',storageKey:'video.mp4',renderStatus:'completed'};assert.equal(animationReady(row),true);
 const query=animationRequestQuery(new URLSearchParams('mode=ai&request=saved'),row);assert.equal(query.get('request'),null);assert.equal(query.get('clip'),'saved');
});
test('successful generated masters use Draft/idle and promote automatically using their matching completion receipt',()=>{
 for(const mode of ['i2v','ken_burns']){
  const row:ContentDto={...base,status:'draft',storageKey:'generated/master.mp4',renderStatus:'idle',renderJobId:'finished-job',clipEditSpec:{sourceContentId:'image',animate:{mode},extras:{lastCompletedRenderJobId:'finished-job'}}};
  assert.equal(animationReady(row),true);
  const query=animationRequestQuery(new URLSearchParams('mode=ai&request=saved'),row);assert.equal(query.get('clip'),'saved');assert.equal(query.get('request'),null);
  assert.equal(animationReady({...row,storageKey:undefined}),false);
  assert.equal(animationReady({...row,renderJobId:'new-job'}),false);
  assert.equal(animationReady({...row,clipEditSpec:{...row.clipEditSpec,extras:{}}}),false);
  assert.equal(animationReady({...row,status:'processing'}),false);
  assert.equal(animationReady({...row,renderStatus:'processing'}),false);
 }
});
