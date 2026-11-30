import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDispatchFailureMessage } from './renderDispatchFailure';
test('shows an actionable blocked state for confirmed worker authentication failure',()=>{
 assert.match(renderDispatchFailureMessage(new Error('Media Worker authentication failed. Restart Media Worker.'))!,/render could not start/);
});
for(const message of ['fetch failed','Render is still processing','The render job was saved. Recover its existing execution before starting another render.'])test(`keeps uncertain results recoverable: ${message}`,()=>{
 assert.equal(renderDispatchFailureMessage(new Error(message)),null);
});
