import {test} from 'node:test';import assert from 'node:assert/strict';import {clipPreviewGains} from './clipPreviewAudio';
const base={rendered:false,previewMuted:false,master:.8,clip:.4,music:.6,masterMuted:false,clipMuted:false,musicMuted:false,hasMusic:true};
test('preview mute silences the whole preview and unmute restores the authored mix',()=>{assert.equal(clipPreviewGains({...base,previewMuted:true}).master,0);assert.deepEqual(clipPreviewGains(base),{master:.8,clip:.4,music:.6,musicOn:true});});
test('rendered playback does not apply source mutes twice and preview mute remains effective',()=>{assert.deepEqual(clipPreviewGains({...base,rendered:true,clipMuted:true,clip:0}),{master:1,clip:1,music:0,musicOn:false});assert.equal(clipPreviewGains({...base,rendered:true,previewMuted:true}).master,0);});
test('preview unmute preserves intentionally muted authored source tracks',()=>{assert.equal(clipPreviewGains({...base,clipMuted:true}).clip,0);assert.equal(base.master,.8);});
