import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AnimationBakingProgress} from './AnimationBakingProgress';

test('baking percentages are numeric and accessible through saving and completion',()=>{
 for(const [phase,percent] of [['queued',0],['baking',52],['saving',99],['completed',100]] as const){
  const html=renderToStaticMarkup(<AnimationBakingProgress value={{shotId:'shot',requestId:'request',phase,percent}}/>);
  assert(html.includes('aria-valuenow="'+percent+'"'));assert(html.includes(percent+'%'));assert(!html.includes('\ufffd'));
 }
});
test('unknown provider execution stays indeterminate rather than claiming an invented percentage',()=>{
 const html=renderToStaticMarkup(<AnimationBakingProgress compact value={{shotId:'shot',requestId:'request',phase:'generating',percent:null}}/>);
 assert(html.includes('Generating motion'));assert(!html.includes('aria-valuenow'));assert(!html.includes('%'));
});
