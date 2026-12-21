import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {foundationTileProgress,foundationRequestSuperseded} from './foundationTileProgress';
const board={foundationBatches:[{directionId:'direction',entries:[{authorityId:'room-1',subjectId:'room',shotIds:['shot-1'],requestId:'one',state:'completed'},{authorityId:'room-2',subjectId:'room',shotIds:['shot-2'],requestId:'two',state:'generating'},{authorityId:'other',subjectId:'gallery',shotIds:['shot-3'],requestId:'three',state:'queued'}]}]} as StoryProductionWorkspace;
test('batch progress targets the generating reference and the queued environment separately',()=>{
 assert.equal(foundationTileProgress(board,'direction','room').label,'Generating reference');
 assert.equal(foundationTileProgress(board,'direction','gallery').label,'Queued');
 assert.equal(foundationTileProgress(board,'direction','room',['shot-1']).label,undefined);
 assert.equal(foundationTileProgress(board,'another-direction','room').label,undefined);
});
test('failed historical requests never keep a replacement or appearance spinning',()=>{
 const saved=structuredClone(board);saved.foundationBatches![0].entries[1].state='failed';saved.foundationBatches![0].entries[1].failure='Review the selected identity.';
 saved.visualAuthorities=[{id:'room-2',directionId:'direction',subjectId:'room',purpose:'environment',shotIds:['shot-2'],request:{id:'two',status:'review-required',sourceHash:'a'.repeat(64),quoteHash:'b'.repeat(64)}}];
 const result=foundationTileProgress(saved,'direction','room');assert.equal(result.label,undefined);assert.equal(result.request,undefined);assert.equal(result.failure,'Review the selected identity.');
});
test('a later completed replacement clears the previous generation failure for that tile',()=>{
 const saved=structuredClone(board),entries=saved.foundationBatches![0].entries;
 entries[1].state='failed';entries[1].failure='Old generation failed.';
 entries.push({...entries[1],authorityId:'replacement',requestId:'new-request',state:'completed',failure:undefined});
 const result=foundationTileProgress(saved,'direction','room');assert.equal(result.failed,undefined);assert.equal(result.failure,undefined);
 assert.equal(foundationTileProgress(saved,'direction','room',['shot-1']).failure,undefined);
});
test('persisted reference media wins over a stale failed batch checkpoint for the same request',()=>{
 const saved=structuredClone(board),entry=saved.foundationBatches![0].entries[1];entry.state='failed';entry.failure='Stale failure';
 saved.visualAuthorities=[{id:entry.authorityId,directionId:'direction',subjectId:'room',purpose:'environment',shotIds:entry.shotIds,visual:{kind:'content',id:'saved-image',version:1,contentHash:'a'.repeat(64),policy:'pinned'},request:{id:entry.requestId,status:'completed',sourceHash:'a'.repeat(64),quoteHash:'b'.repeat(64)}}];
 const result=foundationTileProgress(saved,'direction','room');assert.equal(result.failed,undefined);assert.equal(result.failure,undefined);assert.equal(result.label,undefined);
});
test('a genuinely later failed replacement remains visible while earlier artwork is retained',()=>{
 const saved=structuredClone(board),entry=saved.foundationBatches![0].entries[1];entry.state='failed';entry.failure='Latest replacement failed.';
 assert.equal(foundationTileProgress(saved,'direction','room').failure,'Latest replacement failed.');
});
test('approved appearances are not covered by unresolved earlier requests for the same look',()=>{
 const saved={visualAuthorities:[{id:'old',directionId:'direction',subjectId:'lead',purpose:'wardrobe_only',shotIds:['one','two'],request:{id:'old-request',status:'review-required'}},{id:'saved-look',directionId:'direction',subjectId:'lead',purpose:'wardrobe_only',shotIds:['one','two'],visual:{id:'image'},request:{id:'new-request',status:'completed'},approval:{approvalId:'reviewed'}}]} as StoryProductionWorkspace;
 assert.equal(foundationRequestSuperseded(saved,'direction','old'),true);
 assert.equal(foundationTileProgress(saved,'direction','lead',['one','two']).request,undefined);
 assert.equal(foundationTileProgress(saved,'direction','lead',['one','two']).label,undefined);
 saved.foundationBatches=[{directionId:'direction',entries:[{authorityId:'old',subjectId:'lead',purpose:'wardrobe_only',shotIds:['one','two'],requestId:'old-request',state:'reconciling'},{authorityId:'saved-look',subjectId:'lead',purpose:'wardrobe_only',shotIds:['one','two'],requestId:'new-request',state:'completed'}]}] as StoryProductionWorkspace['foundationBatches'];
 assert.equal(foundationTileProgress(saved,'direction','lead',['one']).active,undefined);
 // Updating an existing authority in place must not let its array position hide a new request.
 saved.visualAuthorities![0].request!.status='pending';
 assert.equal(foundationRequestSuperseded(saved,'direction','old'),false);
 saved.visualAuthorities![0].request!.status='review-required';
 saved.foundationBatches!.push({directionId:'direction',entries:[{...saved.foundationBatches![0].entries[0],requestId:'replacement-under-review',state:'reconciling'}]} as NonNullable<StoryProductionWorkspace['foundationBatches']>[number]);
 saved.visualAuthorities![0].request!.id='replacement-under-review';
 assert.equal(foundationRequestSuperseded(saved,'direction','old'),false);
 saved.visualAuthorities![0].request!.id='old-request';
 // A genuinely new attempt must still be shown; an old face cannot stand in for a costume.
 saved.visualAuthorities!.push({...saved.visualAuthorities![0],id:'new-attempt',request:{id:'new-attempt',status:'pending',sourceHash:'',quoteHash:''}});
 assert.equal(foundationRequestSuperseded(saved,'direction','new-attempt'),false);
 assert.equal(foundationTileProgress(saved,'direction','lead',['one']).request?.id,'new-attempt');
});
test('replacement coverage never hides another look or an unresolved facet',()=>{
 const saved={visualAuthorities:[{id:'old',directionId:'direction',subjectId:'lead',purpose:'full_character_appearance',shotIds:['one','two'],request:{id:'old',status:'review-required'}},{id:'face',directionId:'direction',subjectId:'lead',purpose:'facial_identity',shotIds:['one','two'],visual:{id:'face'},approval:{approvalId:'approved'}},{id:'costume',directionId:'direction',subjectId:'lead',purpose:'wardrobe_only',shotIds:['one'],visual:{id:'costume'},request:{id:'costume',status:'completed'}}]} as StoryProductionWorkspace;
 assert.equal(foundationRequestSuperseded(saved,'direction','old'),false);
 assert.equal(foundationRequestSuperseded(saved,'direction','old',['one']),true);
 assert.equal(foundationRequestSuperseded(saved,'direction','old',['two']),false);
});
