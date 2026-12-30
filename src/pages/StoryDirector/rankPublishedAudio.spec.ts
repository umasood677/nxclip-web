import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rankPublishedAudio} from './rankPublishedAudio';
const asset={id:'a',category:'music' as const,title:'Track',revision:1,source:{creator:'Test',pageUrl:''},license:{id:'test',evidence:[]},metadata:{manuallyReviewed:{genres:[],moods:['calm'],energy:'low',loopSuitability:'seamless',narrationCompatibility:'compatible'}}};
test('ranks fitting reviewed music and preserves existing continuity with stable ties',()=>{
 const ranked=rankPublishedAudio([{...asset,id:'b'},asset],'calm scene',5000,['b'],true);
 assert.deepEqual(ranked.map(r=>[r.asset.id,r.suggested]),[['b',true],['a',false]]);
});
test('never suggests unreviewed or too short audio or speech conflicts',()=>{
 const items=[{...asset,metadata:{}},{...asset,metadata:{manuallyReviewed:{...asset.metadata.manuallyReviewed,loopSuitability:'unknown'}}},{...asset,metadata:{manuallyReviewed:{...asset.metadata.manuallyReviewed,audibleSpeech:true}}}];
 assert.ok(rankPublishedAudio(items,'calm',2000,[],true).every(r=>!r.suggested));
});

test('prefers reviewed instrumental for speech and natural duration over a loop',()=>{
 const measured={durationMs:6000,sampleRateHz:44100,channels:2,codec:'mp3'};
 const full={...asset,id:'z',metadata:{measured,manuallyReviewed:{...asset.metadata.manuallyReviewed,instrumental:true}}};
 assert.equal(rankPublishedAudio([asset,full],'nature',5000,[],true)[0].asset.id,'z');
 assert.ok(!rankPublishedAudio([{...full,warnings:['SPEECH_PRIVACY_REVIEW']}],'nature',5000,[],true)[0].suggested);
});
test('matches transition action and excludes synthetic documentary ambience',()=>{
 assert.ok(rankPublishedAudio([{...asset,category:'transitions',metadata:{manuallyReviewed:{...asset.metadata.manuallyReviewed,moods:['whoosh']}}}],'whip pan',1000,[],false)[0].suggested);
 assert.ok(!rankPublishedAudio([{...asset,category:'ambience',suggested:{origin:'synthesized'}}],'calm documentary',1000,[],false)[0].suggested);
});

import {pickerRecommendations} from './rankPublishedAudio';
import type {CatalogAudioAsset} from '@/services/audioCatalogApi';
const focus={music:'soft reflective piano and strings',ambience:'rain on a city street',effects:'footsteps',transitions:'whip pan'};
const draft:CatalogAudioAsset={...asset,uatOnly:true,previewPath:'/preview',suggested:{instrumentation:['felt piano','strings']},metadata:{measured:{durationMs:7000,sampleRateHz:44100,channels:2,codec:'mp3'}}};
function suggest(items:CatalogAudioAsset[]){
 return pickerRecommendations(items,focus,'Neon Reflections',5000,[],true);
}
test('pins relevant local previews with reasons, without treating them as reviewed',()=>{
 const picks=suggest([{...draft,id:'b',suggested:{moods:['reflective']}},draft,{...draft,id:'c',suggested:{moods:['energetic']}}]);
 assert.deepEqual(picks.map(p=>p.asset.id),['a','b']);
 assert.equal(picks[0].draft,true);
 assert.match(picks[0].reason,/piano/);
 assert.match(picks[0].reason,/check under speech/);
});
test('skips unavailable, unsafe, short or unauthorized advisory candidates',()=>{
 assert.equal(suggest([{...draft,previewPath:undefined},{...draft,uatOnly:false},{...draft,warnings:['privacy']},
  {...draft,metadata:{measured:{...draft.metadata.measured!,durationMs:1000}}},{...draft,suggested:{genres:['piano'],speech:true}},
  {...draft,metadata:{...draft.metadata,manuallyReviewed:{...asset.metadata.manuallyReviewed,moods:['piano'],narrationCompatibility:'no'} as typeof asset.metadata.manuallyReviewed}}]).length,0);
});
test('matches different roles independently and shows at most three category-diverse picks',()=>{
 const transition:CatalogAudioAsset={...draft,id:'t',category:'transitions',suggested:{subcategory:'whoosh'},metadata:{measured:{...draft.metadata.measured!,durationMs:900}}};
 const picks=suggest([draft,{...draft,id:'b'},transition,{...draft,id:'c',category:'ambience',suggested:{environmentType:'urban traffic'}},{...draft,id:'d',category:'effects'}]);
 assert.equal(picks.length,3);
 assert.deepEqual(new Set(picks.map(p=>p.asset.category)),new Set(['music','ambience','transitions']));
});

test('V2 scenario hints stay local, respect warnings and never override human tags',()=>{
 const meme:CatalogAudioAsset={...draft,category:'effects',title:'Vinyl Stop',suggested:{scenarios:['Memes']},metadata:{measured:{...draft.metadata.measured!,durationMs:410}}};
 const picks=(asset:CatalogAudioAsset)=>pickerRecommendations([asset],focus,'meme',5000,[],false);
 assert.equal(picks(meme)[0].reason,'Memes');
 assert.deepEqual(picks({...meme,warnings:['SILENCE']}),[]);
 assert.deepEqual(picks({...meme,uatOnly:false}),[]);
 assert.deepEqual(picks({...meme,metadata:{...meme.metadata,manuallyReviewed:asset.metadata.manuallyReviewed}}),[]);
});
test('platform cues cannot bypass speech masking or duration checks',()=>{
 const social={...draft,suggested:{scenarios:['Instagram Reels'],narrationCompatibility:'weak'}};
 const matches=(seconds:number,speech:boolean)=>pickerRecommendations([social],focus,'Reels',seconds*1000,[],speech);
 assert.equal(matches(6,false).length,1);
 assert.equal(matches(8,false).length,0);
 assert.equal(matches(6,true).length,0);
});
