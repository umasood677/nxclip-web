import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manualTimelineFromIR,editManualTimeline, type ManualTimeline } from './manualTimeline';
import { clipTransitionPlan } from '@/lib/storyCore/contracts/clip-transitions';
import { clipOutputDurationMs, clipTempoFilters, normalizeClipVideoSettings, DEFAULT_CLIP_VIDEO } from '@/lib/storyCore/contracts/clip-video';
const original:ManualTimeline={sources:[{instanceId:'a',contentId:'source-a',order:0,inMs:0,outMs:2000}],transitions:[]};
test('manual split, duplicate, reorder, delete and trim retain original media identity',()=>{
  const split=editManualTimeline(original,{type:'split',id:'a',atMs:1000,newId:'b'});
  assert.equal(split.sources.length,2);assert.equal(split.sources[1]!.inMs,1000);assert.equal(split.sources[1]!.contentId,'source-a');
  assert.equal(clipTransitionPlan(split.sources,split.transitions).durationFrames,60);
  const duplicate=editManualTimeline(split,{type:'duplicate',id:'a',newId:'c'});
  const moved=editManualTimeline(duplicate,{type:'move',id:'c',delta:1});
  assert.deepEqual(moved.sources.map(s=>s.instanceId),['a','b','c']);
  const deleted=editManualTimeline(moved,{type:'delete',id:'b'});
  const trimmed=editManualTimeline(deleted,{type:'trim',id:'c',inMs:300,outMs:900});
  assert.equal(trimmed.sources[1]!.inMs,300);assert.equal(original.sources.length,1);
  assert.throws(()=>editManualTimeline(original,{type:'delete',id:'a'}));
});
test('joins survive only when their original adjacent source instances survive',()=>{
  const state:ManualTimeline={sources:[...original.sources,{...original.sources[0]!,instanceId:'b',order:1},{...original.sources[0]!,instanceId:'c',order:2}],transitions:[{afterIndex:0,type:'crossfade',durationMs:300}]};
  const moved=editManualTimeline(state,{type:'move',id:'a',delta:1});
  assert.ok(moved.transitions.every(join=>join.type==='cut'));
});
test('speed uses a shared frame clock and rejects invalid settings',()=>{
  assert.equal(clipOutputDurationMs(0,5208,2),2600);
  assert.equal(clipTempoFilters(4),'atempo=2,atempo=2');
  assert.throws(()=>normalizeClipVideoSettings({...DEFAULT_CLIP_VIDEO,zoom:NaN}));
});
test('saved Timeline IR restores stable clip instances and rejects changed duration contracts',()=>{
  const ir={schemaVersion:'1.0',type:'timeline',id:'timeline',projectId:'project',version:1,origin:'user',upstream:[],approvals:[],
    output:{width:1080,height:1920,aspectRatio:'9:16',frameRate:{numerator:30,denominator:1},durationFrames:60},
    assets:[{id:'asset',source:{kind:'content',id:'source-a',version:1,contentHash:'a'.repeat(64),policy:'pinned'},mediaType:'video',hasAudio:true,frameRate:{numerator:30,denominator:1},durationFrames:90}],
    tracks:[{id:'video',kind:'video',items:[{id:'stable-instance',assetId:'asset',startFrame:0,durationFrames:60,sourceInFrame:30,sourceDurationFrames:60,keyframes:[]}]}],transitions:[]};
  const restored=manualTimelineFromIR(JSON.parse(JSON.stringify(ir)));
  assert.deepEqual(restored.sources,[{instanceId:'stable-instance',contentId:'source-a',order:0,inMs:1000,outMs:3000}]);
  assert.throws(()=>manualTimelineFromIR({...ir,output:{...ir.output,durationFrames:61}}));
  assert.throws(()=>manualTimelineFromIR({...ir,tracks:[...ir.tracks,{id:'extra',kind:'audio',items:[{id:'audio',assetId:'asset',startFrame:0,durationFrames:60,keyframes:[]}]}]}));
});
