import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseFootageProjectDraft} from './footageProjectDraft';
const id='01a02ad5-37fc-7422-a9a8-cc21f607535c';
test('restores project settings and ordered identifiers without media URLs',()=>{const draft=parseFootageProjectDraft(JSON.stringify({version:1,title:'Evening edit',aspect:'4:5',sourceIds:[id,id,'bad'],url:'private'}));assert.deepEqual(draft,{version:1,title:'Evening edit',aspect:'4:5',sourceIds:[id]});});
test('rejects corrupted storage and unsupported formats',()=>{assert.equal(parseFootageProjectDraft('{'),null);assert.equal(parseFootageProjectDraft(JSON.stringify({version:1,title:'Draft',aspect:'8:1',sourceIds:[]})),null);});
