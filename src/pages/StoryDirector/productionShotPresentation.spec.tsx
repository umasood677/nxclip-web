import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {assertProductionMotionRefinement} from '@/lib/storyCore/contracts/storyboard';
import type {StoryProducedShot} from '@/lib/storyCore/contracts/production';
import {productionShotPresentation,productionTimelineGeometry,productionTimelinePosition,recommendedAnimationMethod} from './productionShotPresentation';
import {ProductionShotCard} from './ProductionShotCard';
const direction=createStoryExample('single'),shot=direction.shots[0],item=direction.timeline.tracks[0].items[0];
const row=(extra:Partial<StoryProducedShot>={}):StoryProducedShot=>({directionId:direction.id,shotId:shot.id,method:'camera',visualApproval:{approvalId:'reviewed'} as StoryProducedShot['visualApproval'],...extra});
test('pending and uncertain replacement requests cannot offer another paid retry or approval',()=>{
 for(const status of ['pending','review-required'] as const){const value=productionShotPresentation(row({animation:{id:'kept'} as StoryProducedShot['animation'],animationApproval:{approvalId:'old'} as StoryProducedShot['animationApproval'],animationRequest:{id:'once',status}}),{requestId:'once',shotId:shot.id,phase:'failed',percent:null});assert.equal(value.canGenerate,false);assert.equal(value.canApprove,false);assert.equal(value.state,'failed');}
});
test('ready-to-review and approved states have distinct contextual actions',()=>{
 const animation={id:'clip'} as StoryProducedShot['animation'];assert.equal(productionShotPresentation(row({animation})).canApprove,true);assert.equal(productionShotPresentation(row({animation,animationApproval:{approvalId:'reviewed'} as StoryProducedShot['animationApproval']})).state,'approved');assert.equal(productionShotPresentation(row()).canGenerate,true);
});
test('production timeline shot cards keep equal widths while retaining exact frame timing',()=>{
 for(const zoom of [1,2,4]){const geometry=productionTimelineGeometry([{durationFrames:90},{durationFrames:60},{durationFrames:120}],zoom);assert.deepEqual(geometry.weights,[1,1,1]);assert.equal(geometry.total,270);assert.equal(geometry.minimumWidth,480*zoom);}
 const items=[{startFrame:0,durationFrames:90},{startFrame:90,durationFrames:60},{startFrame:150,durationFrames:120}];
 assert.equal(productionTimelinePosition(items,0),0);assert.equal(productionTimelinePosition(items,90),1/3);assert.equal(productionTimelinePosition(items,120),.5);assert.equal(productionTimelinePosition(items,270),1);
});
test('motion recommendations do not override a method preference or mutate a shot',()=>{
 const before=JSON.stringify(shot);assert(['camera','i2v','composition'].includes(recommendedAnimationMethod(shot).method));assert.equal(JSON.stringify(shot),before);
});
test('real React shot cards expose consistent actions and defer method choice to cost review',()=>{
 const noop=()=>{};const props={direction,shot,index:0,startFrame:item.startFrame,durationFrames:item.durationFrames,active:false,checked:false,busy:false,generationBlocked:false,method:'camera' as const,onSelect:noop,onCheck:noop,onGenerate:noop,onApprove:noop,onPreview:noop,onSource:noop,onRefine:noop,onRecover:noop,onFootage:noop};
 const waiting=renderToStaticMarkup(<ProductionShotCard {...props} row={row()}/>);assert.doesNotMatch(waiting,/Animation method for|Next animation method/);assert.match(waiting,/>Animate</);assert.match(waiting,/Refine/);
 const withArtwork=renderToStaticMarkup(<ProductionShotCard {...props} row={row({visual:{id:'image'} as StoryProducedShot['visual'],animation:{id:'clip'} as StoryProducedShot['animation']})}/>);
 assert.match(withArtwork,/data-delivery="loading"/);
 assert.ok(withArtwork.indexOf('sb-delivered-art')<withArtwork.indexOf('pw-shot-art-button'),'retry must be outside the animation play button');
 const saving=renderToStaticMarkup(<ProductionShotCard {...props} decision="approve" busy row={row({animation:{id:'clip'} as StoryProducedShot['animation']})}/>);
 assert.match(saving,/Approving…/);assert.match(saving,/aria-busy="true"/);assert.doesNotMatch(saving,/Saving production changes/);
 const review=renderToStaticMarkup(<ProductionShotCard {...props} row={row({animation:{id:'clip'} as StoryProducedShot['animation']})}/>);assert.match(review,/>Approve</);assert.doesNotMatch(review,/Approve animation/);assert.match(review,/Preview animation:/);assert.match(review,/Regenerate/);assert.match(review,/Play saved animation/);
});
test('motion-only Apply protects visual authorities, narrative and exact frame boundaries',()=>{
 const changed=structuredClone(direction);changed.shots[0].cinematography.motion='A gentle, motivated push-in.';changed.shots[0].cinematography.action='A brief, restrained gesture.';assert.doesNotThrow(()=>assertProductionMotionRefinement(direction,changed));
 for(const mutate of [(d:typeof direction)=>{d.shots[0].cinematography.framing='Different composition';},(d:typeof direction)=>{d.timeline.tracks[0].items[0].durationFrames++;},(d:typeof direction)=>{d.narrative.ending='Different ending';},(d:typeof direction)=>{d.sources=[];d.creativeIntent='Different intent';}]){const invalid=structuredClone(direction);mutate(invalid);assert.throws(()=>assertProductionMotionRefinement(direction,invalid));}
});

 test('only a server-verified unsubmitted attempt unlocks the fresh estimate action',()=>{
 const saved=row({animationRequest:{id:'rejected-before-admission',status:'review-required',notSubmitted:true}});
 assert.equal(productionShotPresentation(saved).canGenerate,true);assert.equal(productionShotPresentation(saved).state,'waiting');
 delete saved.animationRequest!.notSubmitted;assert.equal(productionShotPresentation(saved).canGenerate,false);
 });
