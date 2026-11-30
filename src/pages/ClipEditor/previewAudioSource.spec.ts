import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setPreviewAudioSource} from './previewAudioSource';
test('relative Foley and owned commentary sources are assigned once across playback frames',()=>{
 for(const url of ['/sfx/impact_hit.wav','/api/gateway-proxy/content/owned/sound-design/audio/voice']){
  let attribute:string|null=null,assignments=0;
  const audio={get src(){return attribute?`http://localhost:3000${attribute}`:'';},getAttribute:()=>attribute,setAttribute:(_name:string,value:string)=>{attribute=value;assignments++;}};
  assert.equal(setPreviewAudioSource(audio,url),true);
  for(let frame=0;frame<600;frame++)assert.equal(setPreviewAudioSource(audio,url),false);
  assert.equal(assignments,1);assert.notEqual(audio.src,url);
 }
});
test('a changed signed source is replaced once and an absolute URL stays stable',()=>{let attribute:string|null=null,count=0;const audio={getAttribute:()=>attribute,setAttribute:(_name:string,url:string)=>{attribute=url;count++;}};const first='https://media.example/audio?signature=old',next='https://media.example/audio?signature=new';setPreviewAudioSource(audio,first);setPreviewAudioSource(audio,first);assert.equal(setPreviewAudioSource(audio,next),true);assert.equal(setPreviewAudioSource(audio,next),false);assert.equal(count,2);});
