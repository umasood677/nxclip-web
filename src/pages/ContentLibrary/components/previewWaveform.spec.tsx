import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { previewEnvelope, WaveProgress } from './PreviewWaveform';

test('quiet measured peaks fill the display without losing relative height or silence',()=>{
 const path=previewEnvelope({durationMs:3000,peaks:[0,.01,.02]},3);
 assert.equal(path,previewEnvelope({durationMs:3000,peaks:[0,.5,1]},3));
 assert.match(path,/166.67,22.00 500.00,11.50 833.33,1.00/);
 assert.match(path,/833.33,43.00 500.00,32.50 166.67,22.00/);
});
test('a 30-second preview omits the rest of a longer source before normalization',()=>{
 const path=previewEnvelope({durationMs:60000,peaks:[.01,.02,1,1]},30);
 assert.equal(path,previewEnvelope({durationMs:30000,peaks:[.01,.02]},30));
 assert.equal(previewEnvelope({durationMs:1000,peaks:[0,0]},1),'');
 assert.equal(previewEnvelope({durationMs:1000,peaks:[1]},0),'');
});
test('played fill and playhead follow seek, completion and replay',()=>{
 for(const progress of [0,.25,1,.5,0]){
  const html=renderToStaticMarkup(<WaveProgress path="M0 22H1000" progress={progress}/>);
  assert.ok(html.includes('inset(0 '+(100-progress*100)+'% 0 0)'));
  assert.ok(html.includes('x1="'+progress*1000+'"'));
  assert.ok(html.includes('#797b8c')&&html.includes('#60d6c4'));
 }
});
