import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { importClipEditorSnapshot, importFootageStorySnapshot, importAnimatedAdSnapshot, importStaticAdSnapshot, restoreEditorSnapshot } from './editorCompatibility';
import type { LegacyTimelineOptions } from './contracts';

const context:LegacyTimelineOptions={projectId:'existing-project',timelineId:'new-timeline',version:1,source:{kind:'content',id:'clip',version:1,contentHash:'a'.repeat(64),policy:'pinned'},assets:{clip:{id:'clip',source:{kind:'content',id:'clip',version:1,contentHash:'a'.repeat(64),policy:'pinned'},mediaType:'video',durationFrames:180,frameRate:{numerator:30,denominator:1},hasAudio:false}}};
test('browser contract export matches its canonical content hashes',()=>{
  const manifest=JSON.parse(readFileSync('src/lib/storyCore/contracts/manifest.json','utf8')) as {files:Record<string,string>};
  for(const [name,hash] of Object.entries(manifest.files)) {
    const body=readFileSync('src/lib/storyCore/contracts/'+name,'utf8').replace(/\r\n/g,'\n').split('\n').slice(1).join('\n');
    assert.equal(createHash('sha256').update(body).digest('hex'),hash);
  }
});
test('Clip and footage compatibility are opt-in and preserve their original saved specs',()=>{
  const clip={inMs:0,outMs:6000,aspect:'9:16'};
  const imported=importClipEditorSnapshot(clip,context);assert.equal(imported.renderable,true);assert.deepEqual(restoreEditorSnapshot(imported),clip);
  const footage={enabled:true,preset:'teaser',aspect:'9:16',sources:[{contentId:'clip',order:0,inMs:0,outMs:6000}],storyPlan:{context:'Original story'}};
  assert.deepEqual(restoreEditorSnapshot(importFootageStorySnapshot(footage,context)),footage);
});
test('static and animated import do not mutate approved originals',()=>{
  const staticGraph={schemaVersion:'1.0',canvas:{width:1080,height:1350},layers:[]};
  assert.deepEqual(restoreEditorSnapshot(importStaticAdSnapshot(staticGraph,context)),staticGraph);
  const motion={schemaVersion:'2.0',kind:'animated',canvas:{width:1080,height:1920,fps:30,durationMs:6000},layers:[],audioTracks:[],transitions:[]};
  assert.deepEqual(restoreEditorSnapshot(importAnimatedAdSnapshot(motion,context)),motion);
});
test('unsupported effects stay available for the legacy editor and cannot become silent render loss',()=>{
  const spec={inMs:0,outMs:6000,captions:{topText:'Keep this exact caption'},extras:{enhance:{noiseReduced:true}}};
  const imported=importClipEditorSnapshot(spec,context);assert.equal(imported.renderable,false);assert.deepEqual(restoreEditorSnapshot(imported),spec);
});
