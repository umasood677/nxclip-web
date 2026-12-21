import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storyboardActivity,storyboardNeedsReconciliation} from './storyboardActivity';
import type {VisualActivityReceipt} from './storyVisualActivity';
const direction={id:'direction',shots:[{id:'distorted',title:'Distorted Reflection'},{id:'other',title:'Other shot'}]} as MasterStoryDraft;
const board={shots:[{directionId:'direction',shotId:'distorted',imageRequest:{id:'failed-request',status:'review-required'}},{directionId:'direction',shotId:'other',visual:{id:'saved'}}],visualAuthorities:[{id:'old-foundation',request:{status:'review-required'}}],visualBatches:[{id:'old',directionId:'direction',entries:[{shotId:'distorted',requestId:'failed-request',state:'failed',failureCode:'PROVIDER_ACCESS_DENIED',denialReason:'BILLING_ELIGIBILITY'}]}]} as StoryProductionWorkspace;
test('shows a shot failure even when it is not in the latest browser receipt, without mixing in foundation history',()=>{
 const receipt={directionId:'direction',items:[{shotId:'other',requestId:'other',submitted:false}]} as VisualActivityReceipt;
 const items=storyboardActivity(direction,board,{receipt,running:false,delivery:{},provider:{}});
 assert.equal(items.length,2);const failed=items.find(item=>item.id==='distorted')!;
 assert.equal(failed.title,'Distorted Reflection');assert.equal(failed.phase,'failed');assert.equal(failed.retryable,false);assert.match(failed.detail!,/billing or region eligibility/);
 assert.equal(storyboardNeedsReconciliation(board,receipt),false);
});
test('shows authorization and resume immediately without claiming provider submission',()=>{
 const receipt={directionId:'direction',items:[{shotId:'distorted',requestId:'fresh-request',submitted:false}]} as VisualActivityReceipt;
 for(const phase of ['authorizing','resuming'] as const){const items=storyboardActivity(direction,board,{receipt,running:true,phase,delivery:{'saved::':'ready'},provider:{}});assert.equal(items[0].phase,phase);assert.equal(items[0].detail,undefined);assert.equal(items[1].phase,'ready');assert.equal(items[1].label,'Ready to review');}
});
test('continues observing uncertain admitted work but does not poll terminal failures forever',()=>{
 const active=structuredClone(board);active.visualBatches![0].entries[0].state='reconciling';assert.equal(storyboardNeedsReconciliation(active),true);
 const unknown={directionId:'direction',items:[{shotId:'other',requestId:'unresolved',submitted:true}]} as VisualActivityReceipt;assert.equal(storyboardNeedsReconciliation(board,unknown),true);
});
test('checks an interrupted recent admission for a bounded period without replaying it',()=>{
 const receipt={id:'not-yet-observed',directionId:'direction',createdAt:Date.now(),items:[{shotId:'other',requestId:'not-submitted',submitted:false}]} as VisualActivityReceipt;
 assert.equal(storyboardNeedsReconciliation(board,receipt),true);receipt.createdAt=Date.now()-600000;assert.equal(storyboardNeedsReconciliation(board,receipt),false);
});
test('includes untouched planned shots so the activity denominator is the complete storyboard',()=>{
 const story={...direction,shots:[...direction.shots,{id:'untouched',title:'Closing shot'}]} as MasterStoryDraft;
 const items=storyboardActivity(story,board,{running:false,delivery:{},provider:{}});
 assert.equal(items.length,story.shots.length);assert.equal(items.find(item=>item.id==='untouched')?.label,'Not started');assert.equal(items.find(item=>item.id==='untouched')?.phase,'planned');
});
test('a successful later batch replaces the old provider rejection for that shot',()=>{
 const saved=structuredClone(board);saved.shots[0].visual={kind:'content',id:'new-image',version:1,policy:'pinned',contentHash:'a'.repeat(64)};saved.shots[0].imageRequest={id:'successful-request',status:'completed',quoteHash:''};
 saved.visualBatches!.push({id:'success',directionId:'direction',entries:[{shotId:'distorted',requestId:'successful-request',state:'completed'}]} as NonNullable<StoryProductionWorkspace['visualBatches']>[number]);
 const key=['new-image',1,'a'.repeat(64)].join(':');
 const items=storyboardActivity(direction,saved,{running:false,delivery:{[key]:'ready'},provider:{}});
 assert.equal(items[0].phase,'ready');assert.equal(items[0].detail,undefined);
});
