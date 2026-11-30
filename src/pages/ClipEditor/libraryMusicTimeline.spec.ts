import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectLibraryMusic,resizeMusicNote,replaceLibraryMusic,libraryMusicFrame,applyLibraryMusicFrame,musicBeatRequestPath} from './libraryMusicTimeline';
import type {TimelineEdlItem} from './AudioTimelineEditor';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const selection={trackId:'11',durationMs:10000,volume:.5,muted:false,originalVolume:.8,originalMuted:false};
const music=()=>projectLibraryMusic(null,selection).music!;
test('beat requests include the selected catalog track even when an unsaved Music layer already exists',()=>{
 assert.equal(musicBeatRequestPath('clip','11',music()),'/content/clip/transition-music?trackId=11');
 assert.equal(musicBeatRequestPath('clip','13',music()),'/content/clip/transition-music?trackId=13');
});
test('beat requests fall back to the saved asset ID rather than the audio note ID',()=>{
 assert.equal(musicBeatRequestPath('clip',null,music()),'/content/clip/transition-music?trackId=11');
 assert.equal(musicBeatRequestPath('clip','none',music()),undefined);
 assert.equal(musicBeatRequestPath('clip',null),undefined);
});
test('library-only projects expose a real music note and preserve original audio without AI analysis',()=>{
 const result=projectLibraryMusic(null,selection);
 assert.equal(result.music?.assetId,'11');assert.equal(result.music?.metadata?.text,'Beautiful Forest');
 assert.deepEqual(result.snapshot?.audioEdl?.map(row=>(row as TimelineEdlItem).type),['original','music']);assert.equal(result.snapshot?.audioStoryPlan,undefined);
});
test('legacy saved BGM projects get a complete layer without mutating saved state',()=>{
 const state={audioEdl:[]};const before=JSON.stringify(state);const result=projectLibraryMusic(state,selection);
 assert.equal(result.music?.startMs,0);assert.equal(result.music?.endMs,10000);assert.equal(JSON.stringify(state),before);
});
test('music edits retain voice/Foley and selected track timing through projection',()=>{
 const voice={id:'voice',type:'voice',startMs:300,endMs:1000,gainDb:0,enabled:true};
 const edited={...music(),startMs:1500,endMs:7000,fadeInMs:500,fadeOutMs:800};
 const state={audioEdl:[voice,edited]};const result=projectLibraryMusic(state,selection);
 assert.equal(result.snapshot?.audioEdl?.[0],voice);assert.equal(result.music?.startMs,1500);assert.equal(result.music?.endMs,7000);assert.equal(result.music?.fadeOutMs,800);
});
test('changing track replaces rather than doubles music, and None removes music only',()=>{
 const state=projectLibraryMusic(null,selection).snapshot!;
 const changed=projectLibraryMusic(state,{...selection,trackId:'13'});
 assert.equal(changed.snapshot?.audioEdl?.filter(row=>(row as TimelineEdlItem).type==='music').length,1);assert.equal(changed.music?.assetId,'13');
 const removed=projectLibraryMusic(changed.snapshot,{...selection,trackId:null});assert.equal(removed.music,null);assert.deepEqual(removed.snapshot?.audioEdl?.map(row=>(row as TimelineEdlItem).type),['original']);
});
test('mute keeps the saved gain available for unmute and keeps other layers intact',()=>{
 const row=projectLibraryMusic(null,{...selection,muted:true}).music!;assert.equal(row.enabled,false);assert.ok(Math.abs(row.gainDb+6.0206)<.001);
 assert.equal(replaceLibraryMusic([{id:'voice',type:'voice',startMs:0,gainDb:0,enabled:true}],row).length,2);
});
test('full-length music follows timeline length while a deliberately trimmed end remains fixed',()=>{
 const base=projectLibraryMusic(null,selection).snapshot!;
 assert.equal(projectLibraryMusic(base,{...selection,durationMs:15000}).music?.endMs,15000);
 const edited={audioEdl:[{...music(),endMs:6000}]};assert.equal(projectLibraryMusic(edited,{...selection,durationMs:15000}).music?.endMs,6000);
});
test('edge resizing obeys bounds and shortens fades to fit the new span',()=>{
 const row={...music(),startMs:1000,endMs:6000,fadeOutMs:4000};
 assert.equal(resizeMusicNote(row,'start',-9999,10000).startMs,0);
 const end=resizeMusicNote(row,'end',-4990,10000);assert.equal(end.endMs,1034);assert.equal(end.fadeOutMs,34);
 assert.equal(resizeMusicNote(row,'end',99999,10000).endMs,10000);
});
test('music preview starts and ends on the note clock with matching fades',()=>{
 const row={...music(),startMs:2000,endMs:8000,fadeInMs:1000,fadeOutMs:1000};
 assert.equal(libraryMusicFrame(row,1999).active,false);assert.equal(libraryMusicFrame(row,2500).fade,.5);assert.equal(libraryMusicFrame(row,7500).fade,.5);assert.equal(libraryMusicFrame(row,8000).active,false);
 assert.equal(libraryMusicFrame({...row,startMs:0,endMs:1000,fadeInMs:1000,fadeOutMs:1000},500).fade,.25);
});
test('preview seeks relative to the music note, loops short tracks and pauses outside its range',()=>{
 let paused=0;const audio={currentTime:0,duration:3,volume:0,muted:false,loop:false,pause:()=>{paused++;}};
 const row={...music(),startMs:2000,endMs:9000};
 assert.equal(applyLibraryMusicFrame(audio,row,6500,{playing:true,muted:false,master:1}),true);assert.equal(audio.currentTime,1.5);assert.equal(audio.loop,true);assert.ok(Math.abs(audio.volume-.5)<.0001);
 assert.equal(applyLibraryMusicFrame(audio,row,1000,{playing:true,muted:false,master:1}),false);assert.equal(paused,1);assert.equal(audio.muted,true);
});
function editorAction(name:string,context:Record<string,unknown>){
 const file=ts.createSourceFile('editor.tsx',readFileSync('src/pages/ClipEditor/ClipEditor.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let found:ts.Expression|undefined;const visit=(node:ts.Node)=>{if(ts.isVariableDeclaration(node)&&node.name.getText(file)===name)found=node.initializer;ts.forEachChild(node,visit);};visit(file);assert.ok(found);
 return vm.runInNewContext(ts.transpileModule(`const action=${found.getText(file)};action;`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
}
test('save preserves the latest blur-committed music draft instead of replacing it with stale rendered state',()=>{
 const latest={audioEdl:[{...music(),fadeInMs:900}],durationMs:10000};
 const take=editorAction('takeAudioDraftForSave',{isClipStudioV3:true,previewTimelineDraft:null,pendingAudioEdlRef:{current:latest}});
 assert.equal(take(),latest);
});
test('saving audio advances the exact draft receipt used by the subsequent clip save',async()=>{
 const receipt={current:{id:'clip',hash:'before'}};
 const persist=editorAction('persistAudioDraft',{draftReceiptRef:receipt,contentApi:{patchSoundDesignEdl:async(id:string,body:{expectedDraftHash:string})=>{assert.equal(id,'clip');assert.equal(body.expectedDraftHash,'before');return {clipDraftHash:'after'};}}});
 await persist('clip',{audioEdl:[music()],durationMs:10000});assert.equal(receipt.current.hash,'after');
});
