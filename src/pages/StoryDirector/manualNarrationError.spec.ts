import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manualNarrationSaveError} from './manualNarrationError';
test('narration editor preserves the actionable API message from plain response objects',()=>{
 assert.equal(manualNarrationSaveError({statusCode:409,message:'The saved direction changed. Reload it before editing narration.'}),'The saved direction changed. Reload it before editing narration.');
 assert.equal(manualNarrationSaveError(new Error('Check the pending voice request.')),'Check the pending voice request.');
 assert.equal(manualNarrationSaveError({message:['Select a shot.','Enter narration.']}),'Select a shot. Enter narration.');
});
test('an unknown failure retains the wording-preservation fallback',()=>{
 for(const reason of [null,undefined,{},'unknown',{message:[]}])assert.equal(manualNarrationSaveError(reason),'Narration could not save. Your wording is kept here.');
});
