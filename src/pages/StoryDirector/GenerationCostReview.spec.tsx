import {AnimationAudioReview} from './AnimationAudioReview';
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

test('audio choices distinguish editable narration from embedded AI sound without exposing a provider',()=>{
 const html=renderToStaticMarkup(<AnimationAudioReview value="follow-story" disabled={false} aiAvailable onChange={()=>{}}/>);
 assert.match(html,/Follow Story Plan/);assert.match(html,/AI Creative Audio/);assert.match(html,/Silent Animation/);assert.match(html,/Editable narration/);assert.doesNotMatch(html,/Veo|Vertex|Google/i);
 const local=renderToStaticMarkup(<AnimationAudioReview value="silent" disabled={false} aiAvailable={false} onChange={()=>{}}/>);
 assert.match(local,/<input(?=[^>]*value="ai-creative")(?=[^>]*disabled)[^>]*>/);
});

test('planned audio cost preparation cannot authorize a zero estimate and consumes approval once',()=>{
 const value:GenerationAuthorization={kind:'planned-audio',audio:{status:'loading',scope:'Full story',reused:2,blocked:1,shared:0},label:'Story voice',cost:0,run:async()=>{throw Error('Must not run while preparing');}};
 const lock={current:false};assert.equal(claimGenerationAuthorization(lock,value),undefined);assert.equal(lock.current,false);
 value.audio!.status='ready';value.cost=.012;assert.equal(claimGenerationAuthorization(lock,value),value);assert.equal(claimGenerationAuthorization(lock,value),undefined);
});


test('creative audio exposes three explicit content choices only for AI Creative Audio',()=>{
 for(const creativeAudio of ['voices-music-effects','music-effects','voice-only'] as const){const html=renderToStaticMarkup(<AnimationAudioReview value="ai-creative" creativeAudio={creativeAudio} disabled={false} aiAvailable onChange={()=>{}} onCreativeAudioChange={()=>{}}/>);assert.match(html,/AI Creative Audio content/);assert.match(html,/Voices, music &amp; effects/);assert.match(html,/no speech/);assert.match(html,/no music or effects/);assert.match(html,new RegExp(`<input(?=[^>]*value="${creativeAudio}")(?=[^>]*checked="")[^>]*>`));assert.doesNotMatch(html,/Veo|Vertex|Google/i);}
 const silent=renderToStaticMarkup(<AnimationAudioReview value="silent" disabled={false} aiAvailable onChange={()=>{}}/>);assert.doesNotMatch(silent,/AI Creative Audio content/);
 const busy=renderToStaticMarkup(<AnimationAudioReview value="ai-creative" disabled aiAvailable onChange={()=>{}} onCreativeAudioChange={()=>{}}/>);assert.match(busy,/<fieldset[^>]*disabled/);
});
