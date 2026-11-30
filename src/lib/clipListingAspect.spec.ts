import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clipListingAspect,clipProjectAspect,clipListingSpan} from './clipListingAspect';
const project={contentType:'clip',aspectRatio:'16:9',clipEditSpec:{aspect:'9:16',compose:{enabled:true,aspect:'9:16'}}};
test('unrendered portrait projects keep output geometry despite landscape source metadata',()=>{assert.equal(clipProjectAspect(project),'9:16');assert.equal(clipListingAspect(project,16/9),9/16);assert.equal(clipListingSpan(clipListingAspect(project,16/9)!),1);});
test('composition settings outrank stale top-level and old edit ratios',()=>{assert.equal(clipListingAspect({...project,clipEditSpec:{aspect:'16:9',compose:{enabled:true,aspect:'4:5'}}},16/9),4/5);});
test('raw uploads use decoded geometry, including extra-wide media',()=>{assert.equal(clipListingAspect({contentType:'clip',aspectRatio:'9:16'},16/9),16/9);assert.equal(clipListingAspect({contentType:'clip'},19/6),19/6);assert.equal(clipListingSpan(16/9),2);});
test('known source ratios are correct before video metadata arrives',()=>{assert.equal(clipListingAspect({aspectRatio:'16:9'}),16/9);assert.equal(clipListingAspect({aspectRatio:'9/16'}),9/16);assert.equal(clipListingAspect({aspectRatio:'bad'}),null);});
test('single edited clips use their saved output and images remain independent',()=>{assert.equal(clipListingAspect({contentType:'clip',aspectRatio:'16:9',clipEditSpec:{aspect:'3:4'}},16/9),3/4);assert.equal(clipProjectAspect({contentType:'image',aspectRatio:'1:1',clipEditSpec:{aspect:'9:16'}}),undefined);});
