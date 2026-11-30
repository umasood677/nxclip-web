import {test} from 'node:test';import assert from 'node:assert/strict';
import {sourceWaveformsFromMedia,waveformPath} from './audioWaveform';
test('waveforms use validated saved audio and crop to the exact source trim',()=>{
  const peaks=Array.from({length:256},(_,index)=>index<128?.25:.75);
  const waveforms=sourceWaveformsFromMedia([{contentId:'owned',durationMs:2000,hasAudio:true,waveform:peaks}]);
  const first=waveformPath(waveforms.owned,0,1000),second=waveformPath(waveforms.owned,1000,2000);
  assert.match(first,/38V62/);assert.match(second,/14V86/);assert.notEqual(first,second);
  assert.deepEqual(sourceWaveformsFromMedia(null),{});
  assert.equal(sourceWaveformsFromMedia([{contentId:'bad',durationMs:2000,hasAudio:true,waveform:[NaN]}]).bad.peaks.length,0);
  assert.equal(waveformPath({durationMs:1000,hasAudio:false,peaks:[]},0,1000),'');
});

test('quiet original audio remains visible without modifying measured volume',()=>{
 const peaks=Array(256).fill(.01);const source={durationMs:1000,hasAudio:true,peaks};
 assert.match(waveformPath(source,0,1000),/11.599999999999994V88.4/);
 assert.equal(peaks[0],.01);
 assert.match(waveformPath({...source,peaks:Array(256).fill(0)},0,1000),/50V50/);
});
