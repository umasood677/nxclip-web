import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {Check} from 'lucide-react';
import {StoryboardShotActionButton} from './StoryboardShotActionButton';

const render=(blocked=false,pendingLabel?:string)=>renderToStaticMarkup(<StoryboardShotActionButton className="sb-card-primary" blocked={blocked} pendingLabel={pendingLabel}><Check size={12}/><span>Approve</span></StoryboardShotActionButton>);

test('unrelated approval or quote authorization retains the same shot action content and styling',()=>{
 const idle=render(),blocked=render(true);
 // Only accessibility/admission changes; no disabled opacity or replacement button.
 assert.equal(blocked.replace(' aria-disabled="true"',''),idle);
 assert.doesNotMatch(blocked,/ disabled=""|aria-busy="true"|sb-shot-action-progress/);
 assert.match(blocked,/>Approve</);
});

test('only the acting shot overlays progress while retaining its original size-defining content',()=>{
 const pending=render(true,'Approving…');
 assert.match(pending,/aria-busy="true"/);
 assert.match(pending,/disabled=""/);
 assert.match(pending,/class="sb-shot-action-content" aria-hidden="true"/);
 assert.match(pending,/>Approve</);
 assert.match(pending,/sb-shot-action-progress/);
 assert.match(pending,/Approving…/);
 assert.doesNotMatch(render(),/sb-shot-action-progress/);
});
