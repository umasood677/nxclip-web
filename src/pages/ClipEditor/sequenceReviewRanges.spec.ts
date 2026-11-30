import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sequenceReviewLabels} from './sequenceReviewRanges';
const sources=[{contentId:'a',label:'First',order:0,inMs:0,outMs:5200},{contentId:'b',label:'Second',order:1,inMs:1000,outMs:6200},{contentId:'c',label:'Third',order:2,inMs:0,outMs:5200}];
test('maps advice on later clips to the assembled timeline',()=>{assert.deepEqual(sequenceReviewLabels(sources,[],6,9),['Second']);assert.deepEqual(sequenceReviewLabels(sources,[],11,14),['Third']);});
test('cross-boundary recommendations name all affected clips',()=>{assert.deepEqual(sequenceReviewLabels(sources,[],4,6),['First','Second']);});
test('uses playback speed for displayed recommendation times',()=>{assert.deepEqual(sequenceReviewLabels(sources,[],3,4,2),['Second']);});
