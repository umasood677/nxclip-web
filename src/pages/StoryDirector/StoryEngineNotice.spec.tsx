import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StoryEngineNotice,storyNoticeTone} from './StoryEngineNotice';
import {StoryRefinementFeedback} from './StoryRefinementFeedback';

test('completed actions use the existing information icon with the shared green success tone',()=>{
 for(const message of ['Animations and planned speech are saved. Review the completed results.','Planned audio saved as separate editable layers. Animations are unchanged.','All planned speech in this scope is already available. No new generation is required.','Narration saved. Review timing and Generate Planned Audio when ready. No speech was generated.','Narration plan saved. Voice synthesis is a separate step: use Generate voice for updated lines without a recording, then review and approve its cost.','Name updated in your draft. Save and review the story to keep this change.','Story saved.','Current saved story approved.','Current story saved.','Storyboard visuals approved. Ready for Production.','Animations approved. Ready for Review.','Direction selection is ready. Continue to Storyboard.','Voice audio saved. Play the shot or story preview to hear it.','Reviewed production changes saved. Existing storyboard visuals and shot timing are preserved.','3 Director improvements applied to your draft. Save and review the updated story.','Story deleted. Uploaded media is kept.']){
  assert.equal(storyNoticeTone(message),'success');const html=renderToStaticMarkup(<StoryEngineNotice>{message}</StoryEngineNotice>);assert.ok(html.includes('is-success'));assert.ok(html.includes('lucide-info'));assert.ok(!html.includes('lucide-triangle-alert'));
 }
 const html=renderToStaticMarkup(<StoryRefinementFeedback phase={null} context="Story" message="Name updated in your draft. Save and review the story to keep this change." busy={false}/>);assert.ok(html.includes('is-success'));
});
test('partial success, failures and incomplete processing never appear as completed successes',()=>{
 for(const message of ['Animations are saved. Planned speech needs attention. Open Audio to check the saved voice request; do not regenerate the animations.','Animations and planned speech are saved. One replacement request failed.','Narration saved. Voice generation was rejected.','Planned audio saved as separate editable layers. Another request needs checking.','Your written directions are saved. Visuals could not start.','Story could not save. Your edits are still here.','Saved voice audio is retained, but its timings overlap.','The retained planning request is still processing.','Unsaved changes','Timing needs review before approval.','Review and approve the required shot visuals before Production.','Direction saved. Confirming the updated revision and preserving existing shot media...'])assert.equal(storyNoticeTone(message),'warning');
 const busy=renderToStaticMarkup(<StoryEngineNotice busy>Saving reviewed changes...</StoryEngineNotice>);assert.ok(busy.includes('is-busy'));assert.ok(busy.includes('lucide-loader-circle'));assert.ok(!busy.includes('is-success'));
 const info=renderToStaticMarkup(<StoryEngineNotice tone="info">Review proposed changes.</StoryEngineNotice>);assert.ok(info.includes('is-info'));assert.ok(info.includes('lucide-info'));
});
