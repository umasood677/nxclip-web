import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AnimationBakingProgress,animationProgressForDisplay,animationProgressNeedsPolling} from './AnimationBakingProgress';
import type {StoryProducedShot,StoryProductionWorkspace,StoryAnimationProgress} from '@/lib/storyCore/contracts/production';

test('baking percentages are numeric and accessible through saving and completion',()=>{
 for(const [phase,percent] of [['queued',0],['baking',52],['saving',99]] as const){
  const html=renderToStaticMarkup(<AnimationBakingProgress value={{shotId:'shot',requestId:'request',phase,percent}}/>);
  assert(html.includes('aria-valuenow="'+percent+'"'));assert(html.includes(percent+'%'));assert(!html.includes('\ufffd'));
 }
});
test('saved completion removes the processing bar instead of leaving 100 percent on screen',()=>{
 assert.equal(renderToStaticMarkup(<AnimationBakingProgress value={{shotId:'shot',requestId:'request',phase:'completed',percent:100}}/>),'');
});
test('unknown provider execution stays indeterminate without a redundant provider-status sentence',()=>{
 const html=renderToStaticMarkup(<AnimationBakingProgress compact value={{shotId:'shot',requestId:'request',phase:'generating',percent:null}}/>);
 assert(html.includes('Generating'));assert(!html.includes('Processing'));assert(!html.includes('aria-valuenow'));assert(!html.includes('%'));
 assert.match(html,/aria-valuetext="Generation progress percentage unavailable"/);assert.doesNotMatch(html,/Live provider status|video provider does not report/);
 const full=renderToStaticMarkup(<AnimationBakingProgress value={{shotId:'shot',requestId:'request',phase:'generating',percent:null}}/>);assert.doesNotMatch(full,/Live provider status|a generation percentage is unavailable/i);
});

test('lost progress delivery replaces a frozen percentage with an explicit connection state',()=>{
 const value=animationProgressForDisplay({shotId:'shot',requestId:'request',phase:'baking',percent:24},undefined,true)!;
 const html=renderToStaticMarkup(<AnimationBakingProgress value={value}/>);
 assert.match(html,/Connection interrupted/);assert.match(html,/Checking saved animation status/);
 assert.doesNotMatch(html,/24%|role="progressbar"|aria-valuenow/);
});
test('saved completion overrides stale baking progress and a previous connection failure',()=>{
 const row={animation:{id:'saved-clip'},animationRequest:{id:'request',status:'completed'}} as StoryProducedShot;
 const result=animationProgressForDisplay({shotId:'shot',requestId:'request',phase:'baking',percent:24},row,true)!;
 assert.equal(result.phase,'completed');assert.equal(result.percent,100);assert.equal(result.connectionInterrupted,undefined);
});
test('failed requests stop processing and old request percentages cannot attach to replacement jobs',()=>{
 const value={shotId:'shot',requestId:'request',phase:'baking' as const,percent:24};
 const failed=animationProgressForDisplay(value,{animationRequest:{id:'request',status:'review-required'}} as StoryProducedShot,true)!;
 assert.equal(failed.phase,'review-required');assert.equal(failed.percent,null);
 assert.equal(animationProgressForDisplay(value,{animationRequest:{id:'replacement',status:'pending'}} as StoryProducedShot),undefined);
});
test('an interrupted submission keeps reconciling a newer 24-percent snapshot even before the parent board has its request',()=>{
 const board={version:204,shots:[]} as unknown as StoryProductionWorkspace;
 const snapshot:{directionId:string;workspaceVersion:number;items:StoryAnimationProgress[]}={directionId:'direction',workspaceVersion:205,items:[{shotId:'shot',requestId:'request',phase:'baking' as const,percent:24}]};
 assert.equal(animationProgressNeedsPolling(board,'direction',false,snapshot),true);
 assert.equal(animationProgressNeedsPolling(board,'another-direction',false,snapshot),false);
 snapshot.items[0]={...snapshot.items[0],phase:'completed',percent:100};
 assert.equal(animationProgressNeedsPolling(board,'direction',false,snapshot),true);
 board.version=205;assert.equal(animationProgressNeedsPolling(board,'direction',false,snapshot),false);
});
