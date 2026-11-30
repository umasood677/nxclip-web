import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clipPreviewGeometry} from './clipPreviewGeometry';
const source={src:'blob:source-a',width:1920,height:1080};
test('Original landscape footage gets a wide viewport inside a portrait project',()=>{assert.deepEqual(clipPreviewGeometry('9:16',true,source,source.src),{width:1920,height:1080,ratio:16/9});});
test('Edit and Rendered retain the project output after inspecting Original',()=>{assert.deepEqual(clipPreviewGeometry('9:16',false,source,source.src),{width:1080,height:1920,ratio:9/16});});
test('switching original sources never reuses another clip dimensions',()=>{assert.equal(clipPreviewGeometry('4:5',true,source,'blob:source-b').ratio,4/5);});
test('portrait and unusual originals keep their own geometry',()=>{assert.equal(clipPreviewGeometry('16:9',true,{src:'a',width:1080,height:1920},'a').ratio,9/16);assert.equal(clipPreviewGeometry('9:16',true,{src:'a',width:1900,height:600},'a').ratio,19/6);});
test('missing and invalid metadata have a valid project-sized fallback',()=>{assert.equal(clipPreviewGeometry('1:1',true,null,null).ratio,1);assert.equal(clipPreviewGeometry('1:1',true,{src:'a',width:Infinity,height:0},'a').ratio,1);});
