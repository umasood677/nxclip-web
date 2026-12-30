import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {productionPreviewTimeline} from './productionPreviewTimeline';
import {validateTimelineIR} from '@/lib/storyCore/contracts/validation';
import {previewAudioGain,previewProperty,previewSourceTime,previewTransition,previewMediaIdentity,previewPictureIdentity,previewPlacementIdentity} from '@/lib/preparedTimeline';
import {developmentImageSelection} from './DevelopmentImageSelection';
import {VERTEX_IMAGE_MODEL_ORDER} from '@/lib/storyCore/contracts/admin-ai-configuration';

test('preview retains the complete canonical timeline, including still-only shots, without mutating approvals',()=>{
 const direction=createStoryExample('beauty');
 const board={shots:direction.shots.map((shot,index)=>({directionId:direction.id,shotId:shot.id,visual:{kind:'content',id:'still-'+index,version:1,contentHash:'a'.repeat(64),policy:'pinned'},...(index%2?{animation:{kind:'content',id:'clip-'+index,version:1,contentHash:'b'.repeat(64),policy:'pinned'}}:{})})),joins:[]} as StoryProductionWorkspace;
 const before=JSON.stringify({direction,board}),timeline=productionPreviewTimeline(direction,board);
 assert.equal(timeline.tracks[0].items.length,direction.shots.length);
 assert.equal(timeline.output.durationFrames,direction.timeline.output.durationFrames);
 assert.doesNotThrow(()=>validateTimelineIR(timeline));
 assert.ok(timeline.assets.some(asset=>asset.mediaType==='image'));assert.ok(timeline.assets.some(asset=>asset.mediaType==='video'));
 assert.equal(JSON.stringify({direction,board}),before);
 board.shots[0].visual=undefined;assert.throws(()=>productionPreviewTimeline(direction,board),/Preview media is missing/);
});
test('source trims, retiming, absolute keyframes and audio fades/envelopes use timeline frames',()=>{
 const item={id:'one',startFrame:60,durationFrames:90,sourceInFrame:30,sourceDurationFrames:180,keyframes:[{property:'scaleX' as const,frame:60,value:1,easing:'linear' as const},{property:'scaleX' as const,frame:150,value:2,easing:'linear' as const}],audio:{gain:.8,muted:false,fadeInFrames:30,fadeOutFrames:30,gainEnvelope:[{startFrame:60,endFrame:150,gain:.5}]}};
 assert.equal(previewSourceTime(item,75,30),2);assert.equal(previewSourceTime(item,0,30),1);
 assert.equal(previewProperty(item,'scaleX',105,1),1.5);assert.equal(previewAudioGain(item,75),.2);assert.equal(previewAudioGain(item,150),0);
});
test('preserved joins use centered hold handles while overlapping joins retain their explicit start',()=>{
 const timeline={transitions:[{type:'crossfade',atFrame:90,durationFrames:12,preserveDuration:true}]} as Parameters<typeof previewTransition>[0];
 assert.equal(previewTransition(timeline,83),undefined);assert.ok(previewTransition(timeline,84));assert.ok(previewTransition(timeline,95));assert.equal(previewTransition(timeline,96),undefined);
 timeline.transitions[0].preserveDuration=false;assert.equal(previewTransition(timeline,89),undefined);assert.ok(previewTransition(timeline,90));
});
test('local selection respects the shared five-model ceiling and freezes an ordered explicit chain',()=>{
 assert.equal(developmentImageSelection('','us-central1',1,1),undefined);
 for(let limit=1;limit<=5;limit++){const selection=developmentImageSelection(VERTEX_IMAGE_MODEL_ORDER[0],'global',limit,.85)!;assert.equal(selection.maximumSubmissions,limit);assert.deepEqual(selection.fallbackModelIds??[],VERTEX_IMAGE_MODEL_ORDER.slice(1,limit));}
 assert.throws(()=>developmentImageSelection(VERTEX_IMAGE_MODEL_ORDER[4],'global',2,1));assert.throws(()=>developmentImageSelection('unknown','global',1,1));
});

test('narration document revisions and audio changes preserve picture decoder identity',()=>{
 const direction=createStoryExample('single'),board={shots:[{directionId:direction.id,shotId:direction.shots[0].id,visual:{kind:'content',id:'still',version:1,contentHash:'a'.repeat(64),policy:'pinned'}}]} as StoryProductionWorkspace;
 const timeline=productionPreviewTimeline(direction,board),revised=structuredClone(timeline);revised.version++;
 assert.equal(previewMediaIdentity(timeline),previewMediaIdentity(revised));
 const pictures=previewPictureIdentity(revised);revised.tracks[0].items[0].audio!.gain=.4;
 assert.notEqual(previewMediaIdentity(timeline),previewMediaIdentity(revised));assert.equal(previewPictureIdentity(revised),pictures);
 revised.tracks.push({id:'new-audio',kind:'audio',items:[]});assert.equal(previewPictureIdentity(revised),pictures);
 revised.assets[0].source.contentHash='b'.repeat(64);assert.notEqual(previewPictureIdentity(revised),pictures);
});

test('mute and gain changes keep decoder placement identity while actual trim changes rebuild it',()=>{const doc=createStoryExample('single'),board={shots:doc.shots.map(shot=>({directionId:doc.id,shotId:shot.id,method:'i2v',visual:{kind:'content',id:'still',version:1,contentHash:'a'.repeat(64),policy:'pinned'}})),voiceTracks:[]} as StoryProductionWorkspace,timeline=productionPreviewTimeline(doc,board),changed=structuredClone(timeline);changed.tracks[0].items[0].audio!.muted=true;assert.equal(previewPlacementIdentity(changed),previewPlacementIdentity(timeline));assert.notEqual(previewMediaIdentity(changed),previewMediaIdentity(timeline));changed.tracks[0].items[0].sourceInFrame=1;assert.notEqual(previewPlacementIdentity(changed),previewPlacementIdentity(timeline));});

test('unapproved current speech previews, changed voices are excluded, and previewing never approves them',()=>{const direction=createStoryExample('single'),board={shots:direction.shots.map(shot=>({directionId:direction.id,shotId:shot.id,visual:{kind:'content',id:'still',version:1,contentHash:'a'.repeat(64),policy:'pinned'}})),voiceTracks:[{directionId:direction.id,lineId:`shot:${direction.shots[0].id}:narration`,speakerId:'narrator',voiceId:'calm-female',status:'completed',startFrame:0,endFrame:30,durationMs:1000,audio:{kind:'content',id:'saved-voice',version:1,contentHash:'b'.repeat(64),policy:'pinned'}}]} as StoryProductionWorkspace;const before=JSON.stringify(board);assert.ok(productionPreviewTimeline(direction,board).assets.some(asset=>asset.source.id==='saved-voice'));assert.equal(JSON.stringify(board),before);board.voiceTracks![0].reviewReason='voice-changed';assert.ok(!productionPreviewTimeline(direction,board).assets.some(asset=>asset.source.id==='saved-voice'));assert.equal(board.voiceTracks![0].approval,undefined);});

test('review playback follows the current cut, direction and saved background placements',()=>{
 const direction=createStoryExample('single');
 const source=(id:string)=>({kind:'content' as const,id,version:1,contentHash:'a'.repeat(64),policy:'pinned' as const});
 const shotId=direction.shots[0].id;
 const board={shots:[
  {directionId:'alternate',shotId,animation:source('other-cut')},
  {directionId:direction.id,shotId,animation:source('original-cut')}
 ],audioTracks:['music','ambience'].map(role=>({
  id:role,directionId:direction.id,scope:{kind:'story',id:direction.id},role,audio:source(role),
  startFrame:10,endFrame:70,sourceInFrame:15,sourceDurationFrames:100,volume:.5,muted:false,fadeInFrames:4,fadeOutFrames:6
 }))} as unknown as StoryProductionWorkspace;
 const old=productionPreviewTimeline(direction,board);
 board.shots[1].animation=source('revised-cut');
 board.audioTracks![0].sourceInFrame=20;
 const latest=productionPreviewTimeline(direction,board);
 assert.deepEqual(latest.assets.map(asset=>asset.source.id),['revised-cut','music','ambience']);
 assert.notEqual(previewPictureIdentity(old),previewPictureIdentity(latest));
 assert.deepEqual(latest.tracks.filter(track=>track.kind==='audio').map(track=>track.items[0].sourceInFrame),[20,15]);
});
