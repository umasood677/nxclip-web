import {test} from 'node:test';
import assert from 'node:assert/strict';
import {animationOutputFormats} from './animationOutputFormats';
import {paidVideoRequest} from '../ImageStudio/lib/videoGenerationRequest';
test('camera motion exposes all advertised formats while AI choices follow verified capabilities',()=>{
 assert.deepEqual(animationOutputFormats(['9:16','16:9','1:1','4:5','3:4','4:3']).map(format=>format.value),['9:16','16:9','1:1','4:5','3:4','4:3']);
 assert.deepEqual(animationOutputFormats(['16:9','invalid']).map(format=>format.label),['Landscape · 16:9']);
 assert.deepEqual(animationOutputFormats(),[]);
});
test('changing output format requires a fresh paid request identity; legacy portrait remains compatible',()=>{
 const input={sourceId:'image',sourceVersion:'2026-11-29T00:00:00Z',prompt:'Slow camera move',durationSec:6};
 const original=paidVideoRequest(input,null,()=> 'original');
 assert.equal(paidVideoRequest({...input,aspect:'9:16'},original.identity,()=> 'new').identity.requestId,'original');
 assert.equal(paidVideoRequest({...input,aspect:'16:9'},original.identity,()=> 'new').identity.requestId,'new');
});
