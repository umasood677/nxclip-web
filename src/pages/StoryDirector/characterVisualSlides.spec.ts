import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {FoundationCandidate,FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import {characterVisualSlides} from './characterVisualSlides';
const image=(key:string,extra:Partial<FoundationCandidate>):FoundationCandidate=>({key,label:key,reference:{kind:'content',id:key,version:1,contentHash:'a'.repeat(64),policy:'pinned'},established:false,...extra});
const subject:FoundationSubject={id:'actor',name:'Actor',description:'Approved character',kind:'character',shotIds:['one','two'],required:false,missing:[],variants:[{key:'coat',label:'Blue coat',shotIds:['one']},{key:'suit',label:'Evening suit',shotIds:['two']}],candidates:[]};
test('showcases the selected face and each available appearance without changing saved authority or scope',()=>{
 const saved=structuredClone(subject);saved.candidates=[image('face',{purpose:'facial_identity',authorityId:'chosen-face',established:true}),image('coat-image',{purpose:'wardrobe_only',authorityId:'coat-authority',generated:true,established:true,shotIds:['one']}),image('suit-image',{purpose:'full_character_appearance',authorityId:'suit-authority',foundationId:'suit-authority',generated:true,shotIds:['two']})];
 const before=JSON.stringify(saved),slides=characterVisualSlides(saved);
 assert.deepEqual(slides.map(slide=>slide.label),['Facial reference','Appearance 1','Appearance 2']);assert.equal(slides[0].candidate?.reference.id,'face');assert.equal(slides[1].candidate?.established,true);assert.equal(slides[2].candidate?.established,false);assert.deepEqual(slides[2].variant?.shotIds,['two']);assert.equal(JSON.stringify(saved),before);
});
test('unselected suggestions and unprepared looks are never inserted as rotating reference images',()=>{
 const saved=structuredClone(subject);saved.candidates=[image('suggestion',{sourceType:'reference'}),image('look',{generated:true,purpose:'wardrobe_only',authorityId:'look',established:true,shotIds:['two']})];
 const slides=characterVisualSlides(saved);assert.deepEqual(slides.map(slide=>slide.label),['Appearance 2']);assert.equal(slides[0].candidate?.reference.id,'look');
 assert.deepEqual(characterVisualSlides(subject),[{key:'face-empty',label:'Facial reference'}]);
});
