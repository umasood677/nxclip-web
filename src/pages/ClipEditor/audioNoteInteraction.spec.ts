import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audioNoteDragStart} from './audioNoteDrag';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {resolveSfxPreviewUrl,isHttpAudioUrl} from './sfxPreviewCatalog';
const source=readFileSync(new URL('./SoundDesignPanel.tsx',import.meta.url),'utf8');
const start=source.indexOf('  const auditionVolume=');
const code=source.slice(start,source.indexOf('  const voiceSegmentId',start));
const js=ts.transpileModule(code+';auditionVolume;',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
function setup(previewMuted=false){const calls:unknown[][]=[];const fn=vm.runInNewContext(js,{previewMuted,contentId:'owned',originalAudioPreview:{url:'blob:owned-source',startSec:2},musicPreviewUrl:'https://media.test/music.mp3',resolveSfxPreviewUrl,isHttpAudioUrl,buildGatewayProxyUrl:(path:string)=>'/proxy'+path,onBeforeAudition:()=>calls.push(['pause video']),stopClipPreview:()=>calls.push(['stop']),playClipUrl:(...args:unknown[])=>calls.push(args),toast:{message:()=>calls.push(['unavailable'])}}) as (item:unknown)=>void;return {calls,fn};}
test('Foley selection remains stationary until the drag threshold; dragging retains the grab offset',()=>{assert.equal(audioNoteDragStart(4000,450,450,1000,10000,450),null);assert.equal(audioNoteDragStart(4000,450,453,1000,10000,450),null);assert.equal(audioNoteDragStart(4000,450,550,1000,10000,450),5000);assert.equal(audioNoteDragStart(4000,450,-100,1000,10000,450),0);assert.equal(audioNoteDragStart(4000,450,1500,1000,10000,450),9550);});
test('volume audition routes all five track types to existing audio with the adjusted gain',()=>{for(const type of ['voice','foley','ambience','original','music']){const h=setup();h.fn({id:type,type,enabled:true,gainDb:-12,assetId:type==='voice'?'users/owner/sound-design/voice.mp3':type==='music'?undefined:'controller-click'});assert.equal(h.calls[0][0],'pause video');assert.equal(h.calls[1][0],type);assert.equal(h.calls[1][2],type);assert.equal(h.calls[1][3],-12);assert.ok(h.calls[1][1]);}});
test('muted tracks and preview mute do not auto-audition or generate audio',()=>{for(const muted of [false,true]){const h=setup(muted);h.fn({id:'voice',type:'voice',gainDb:0,enabled:!muted?false:true});assert.deepEqual(h.calls,[['stop']]);}});

test('Review identifies every active audio category without an unexplained total',()=>{const begin=source.indexOf('function summaryFromEdl(');const body=source.slice(begin,source.indexOf('function planSummaryFromState(',begin));const compiled=ts.transpileModule(body+';summaryFromEdl;',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;const summary=vm.runInNewContext(compiled,{edlItemInKeepWindow:()=>true}) as (rows:unknown[],duration:number)=>string;assert.equal(summary([{type:'voice'},{type:'foley'},{type:'foley'},{type:'ambience'},{type:'original'},{type:'music',enabled:false}],10000),'1 voice note \u00b7 2 sound effects \u00b7 1 ambience track \u00b7 Original audio');});
