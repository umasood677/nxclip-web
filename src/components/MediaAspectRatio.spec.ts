import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mediaAspectLabel} from './MediaAspectRatio';
test('shows common portrait and landscape proportions',()=>{assert.equal(mediaAspectLabel('9/16'),'9:16');assert.equal(mediaAspectLabel('16:9'),'16:9');assert.equal(mediaAspectLabel('4:5'),'4:5');});
test('measured media proportions override stale source metadata',()=>{assert.equal(mediaAspectLabel('9:16',832/464),'16:9');});
test('unknown or invalid ratios never invent a default',()=>{assert.equal(mediaAspectLabel(),null);assert.equal(mediaAspectLabel('0:16'),null);assert.equal(mediaAspectLabel('invalid'),null);});
test('nonstandard proportions retain their useful label',()=>{assert.equal(mediaAspectLabel('5:7'),'5:7');assert.equal(mediaAspectLabel(undefined,1.6),'1.6:1');});

test('keeps a declared extra-wide format when measured pixels agree',()=>{assert.equal(mediaAspectLabel('19:6',19/6),'19:6');});
