import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StoryRefinementFeedback} from './StoryRefinementFeedback';
import {directorFailureMessage,directorRequestSettled} from './directorRequestFeedback';

test('quote, execution and recovery expose an animated status in the Director panel',()=>{
 for(const [phase,label] of [['quote','Preparing refinement estimate'],['execute','Refining your story'],['check','Checking saved refinement']] as const){
  const html=renderToStaticMarkup(<StoryRefinementFeedback phase={phase} context="Existing story" message="" busy onCheck={()=>{throw Error('Rendering cannot check or execute');}}/>);
  assert.ok(html.includes(label));assert.ok(html.includes('role="status"'));assert.ok(html.includes('ai-processing-mark'));assert.ok(html.includes('disabled'));assert.ok(html.includes('Check saved request'));
 }
});
test('provider failures retain their actionable message and terminal outcomes release the blocked state',()=>{
 const message='AI reached its response limit before finishing. Your request is kept; no automatic retry was made.';
 assert.equal(directorFailureMessage({statusCode:502,message},'fallback'),message);
 for(const status of [{status:'failed'},{status:'completed'},{status:'processing',requiresReview:true},{status:'processing',result:{documents:[]}}])assert.equal(directorRequestSettled(status),true);
 assert.equal(directorRequestSettled({status:'processing'}),false);
 const html=renderToStaticMarkup(<StoryRefinementFeedback phase={null} context="Existing story" message={message} busy={false} onCheck={()=>{throw Error('No automatic retry');}}/>);
 assert.ok(html.includes(message));assert.ok(html.includes('se-inline-notice'));assert.ok(html.includes('Check saved request'));assert.ok(!html.includes('ai-processing-mark'));
});
