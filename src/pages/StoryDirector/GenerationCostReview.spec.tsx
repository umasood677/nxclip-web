import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {GenerationCostReview,claimGenerationAuthorization,type GenerationAuthorization} from './GenerationCostReview';
const quote=():GenerationAuthorization=>({label:'AI Image-to-Video · 1 shot',cost:.6,animation:{method:'i2v',shotIds:['shot'],replaceApproved:false,status:'ready'},run:async()=>{}});
test('consumed authorization removes the entire dialog rather than displaying a zero-dollar fallback',()=>{
 const html=renderToStaticMarkup(<GenerationCostReview authorization={null} busy onClose={()=>{}} onMethod={()=>{}} onAuthorize={()=>{throw Error('Must not submit');}}/>);
 assert.equal(html,'');
});
test('one authorization can start at most one execution during repeated clicks',()=>{
 const lock={current:false},value=quote();assert.equal(claimGenerationAuthorization(lock,value),value);
 assert.equal(claimGenerationAuthorization(lock,value),undefined);assert.equal(claimGenerationAuthorization(lock,null),undefined);
});
test('loading and failed estimates cannot authorize an old provider or cost',()=>{
 for(const status of ['loading','error'] as const){const lock={current:false},value=quote();value.animation!.status=status;assert.equal(claimGenerationAuthorization(lock,value),undefined);assert.equal(lock.current,false);}
 const value=quote();value.cost=0;value.animation!.method='camera';assert.equal(claimGenerationAuthorization({current:false},value),value);
});
