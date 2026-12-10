import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AnimationMethodReview,ANIMATION_METHODS,animationMethodLabel} from './AnimationMethodReview';

test('cost review exposes all three methods and accurately selects each quoted method',()=>{
 for(const method of ANIMATION_METHODS){
  const html=renderToStaticMarkup(<AnimationMethodReview value={method.id} disabled={false} onChange={()=>{throw Error('Rendering must not generate');}}/>);
  assert.match(html,/Camera Motion/);assert.match(html,/AI Image-to-Video/);assert.match(html,/Still Composition/);
  const radios=[...html.matchAll(/<input[^>]+>/g)].map(match=>match[0]);
  assert.equal(radios.length,3);assert.equal(radios.filter(r=>r.includes('checked=""')).length,1);
  assert(radios.find(r=>r.includes(`value="${method.id}"`))?.includes('checked=""'));
  assert.equal(animationMethodLabel(method.id),method.label);
 }
});
test('method choices lock while the refreshed estimate is pending',()=>{
 const html=renderToStaticMarkup(<AnimationMethodReview value="i2v" disabled onChange={()=>{}}/>);
 assert.match(html,/<fieldset[^>]*disabled=""/);assert.match(html,/Provider cost is estimated below/);
});
