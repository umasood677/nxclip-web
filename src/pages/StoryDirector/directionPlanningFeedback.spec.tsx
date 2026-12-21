import {DirectionGenerationCards} from './DirectionGenerationCards';
import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {directionPlanningState,directionPlanningFeedback,directionFooterMessage,directionWorkflowProgress} from './directionPlanningFeedback';
import {DirectionEstimateAction} from './DirectionEstimateAction';

test('a retained or failed request is never presented as successfully saved direction plans',()=>{
 for(const status of ['queued','processing']){const state=directionPlanningState({status,result:null});assert.equal(state,'submitted');assert.ok(!directionPlanningFeedback(state).title.includes('Restore'));}
 for(const result of [{status:'failed',requiresReview:true,result:null},{status:'completed',requiresReview:true,result:{documents:[]}},{status:'not-submitted'}]){const state=directionPlanningState(result);assert.equal(state,'failed');assert.equal(directionPlanningFeedback(state).title,'Directions could not finish');}
 assert.equal(directionPlanningState({status:'completed',result:{documents:[{},{}]}}),'submitted');
 assert.equal(directionPlanningState({status:'completed',result:{documents:[{},{},{}]}}),'saved');assert.equal(directionPlanningFeedback('saved').title,'Restore your generated directions');
});
test('estimate preparation exposes animation and blocks repeat clicks until a quote is ready',()=>{
 const onEstimate=()=>{throw Error('Rendering does not request an estimate');};
 const busy=renderToStaticMarkup(<DirectionEstimateAction busy disabled={false} notice="" onEstimate={onEstimate}/>);
 assert.ok(busy.includes('ai-processing-mark'));assert.ok(busy.includes('animate-spin'));assert.ok(busy.includes('aria-busy="true"'));assert.ok(/\sdisabled(?:=|[ >])/.test(busy));assert.ok(busy.includes('Preparing estimate...'));
 const idle=renderToStaticMarkup(<DirectionEstimateAction busy={false} disabled={false} notice="" onEstimate={onEstimate}/>);assert.ok(idle.includes('Get estimate'));assert.ok(!/\sdisabled(?:=|[ >])/.test(idle));assert.ok(!idle.includes('ai-processing-mark'));
});

test('comparison instructions wait for complete directions and never repeat active generation progress in the footer',()=>{
 assert.equal(directionFooterMessage(true,false,0,false),null);assert.equal(directionFooterMessage(false,true,0,false),null);
 assert.equal(directionFooterMessage(false,false,0,false),'Choose a planning mode to create your directions.');
 assert.equal(directionFooterMessage(false,false,3,false),'Compare treatments and approve your direction selection.');
 assert.equal(directionFooterMessage(false,false,3,true),'Direction selection is ready. Continue to Storyboard.');
});

test('animated direction cards report confirmed workflow progress rather than a fabricated provider percentage',()=>{
 for(const progress of [0,15,75,85,95,100]){const html=renderToStaticMarkup(<DirectionGenerationCards progress={progress}/>);assert.ok(html.includes('Workflow progress'));assert.ok(html.includes(`${progress}%`));assert.equal((html.match(/class="sd-direction-loading"/g)??[]).length,3);assert.equal((html.match(/sd-direction-creative-mark/g)??[]).length,3);}
 assert.equal(directionWorkflowProgress('developing'),15);assert.equal(directionWorkflowProgress('validating'),75);assert.equal(directionWorkflowProgress('repair'),85);assert.equal(directionWorkflowProgress('unsupported'),undefined);
 assert.equal(directionPlanningState({status:'failed',requiresReview:true,canRecoverTiming:true,result:null}),'recoverable');assert.ok(directionPlanningFeedback('recoverable').description.includes('without another AI request or charge'));
});
