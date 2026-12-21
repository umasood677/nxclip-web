import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {FoundationSubject,FoundationCandidate} from '@/lib/storyCore/contracts/visual-continuity';
import {lookbookCharacterImages} from './lookbookCharacterImages';
const image=(key:string,purpose:FoundationCandidate['purpose'],shotIds:string[],approved:boolean):FoundationCandidate=>({key,label:key,purpose,shotIds,reference:{kind:'content',id:key,version:1,contentHash:'a'.repeat(64),policy:'pinned'},authorityId:key,established:approved,...(purpose!=='facial_identity'?{generated:true,...(!approved?{foundationId:key}:{})}:{})});
test('Lookbook includes both prepared appearances independently from the facial identity',()=>{
 const subject:FoundationSubject={id:'actor',name:'Actor',kind:'character',description:'Approved protagonist',shotIds:['one','two'],required:false,missing:[],variants:[{key:'one',label:'First look',shotIds:['one']},{key:'two',label:'Second look',shotIds:['two']}],candidates:[image('face','facial_identity',['one','two'],true),image('first','wardrobe_only',['one'],true),image('second','full_character_appearance',['two'],false)]};
 const before=JSON.stringify(subject),result=lookbookCharacterImages([subject]);
 assert.deepEqual(result.map(item=>item.title),['Facial reference','Appearance 1','Appearance 2']);assert.deepEqual(result.filter(item=>item.appearance).map(item=>item.reference.id),['first','second']);assert.deepEqual(result[2].focus.shotIds,['two']);assert.equal(result[1].approved,true);assert.equal(result[2].approved,false);assert.equal(JSON.stringify(subject),before);
});
