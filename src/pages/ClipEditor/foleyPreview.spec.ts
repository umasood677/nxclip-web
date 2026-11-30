import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {isOverlayActiveAtKeepMs,voiceOverlayStartOffsetSec} from './lib/voiceOverlayTiming';
import {setPreviewAudioSource} from './previewAudioSource';
import {clipAudioEnvelope} from './clipAudioEnvelope';
const source=readFileSync(new URL('./ClipEditor.tsx',import.meta.url),'utf8');
const tree=ts.createSourceFile('ClipEditor.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let expression:ts.Expression|undefined;
function visit(node:ts.Node){if(ts.isVariableDeclaration(node)&&node.name.getText(tree)==='syncSoundOverlays'&&node.initializer&&ts.isCallExpression(node.initializer))expression=node.initializer.arguments[0];ts.forEachChild(node,visit);}
visit(tree);assert.ok(expression);
const js=ts.transpileModule(`(${expression.getText(tree)})`,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
for(const ambienceEnabled of [false,true])test(`short Foley starts audibly at its cue with Ambience ${ambienceEnabled?'enabled':'muted'}`,()=>{
 const starts:number[]=[],volumes:number[]=[];
 class AudioStub {attr:string|null=null;preload='';duration=.08;ended=false;paused=true;volume=0;currentTime=0;getAttribute(){return this.attr;}setAttribute(_key:string,value:string){this.attr=value;}play(){starts.push(this.currentTime);volumes.push(this.volume);this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const audios=new Map<string,AudioStub>(),fired=new Set<string>();
 const fn=vm.runInNewContext(js,{isOverlayActiveAtKeepMs,voiceOverlayStartOffsetSec,setPreviewAudioSource,clipAudioEnvelope,showingFinalRenderRef:{current:false},soundOverlayClips:[{id:'click',type:'foley',startMs:4198,endMs:4648,url:'/sfx/controller-click.wav',gain:.7}],isPreviewMuted:false,isMasterMuted:false,masterVolume:1,trimStart:0,editorVideo:{speed:1},soundOverlayAudiosRef:{current:audios},soundOverlayFiredRef:{current:fired},stopSoundOverlays:()=>{},Audio:AudioStub,soundDesignOwnsAmbience:ambienceEnabled,isMusicMuted:!ambienceEnabled}) as (time:number,playing:boolean)=>void;
 fn(4.14,true);assert.equal(starts.length,0,'do not consume a short click during silent pre-roll');
 fn(4.203,true);assert.deepEqual(starts,[0]);assert.equal(volumes[0],.7);
 for(let n=1;n<4;n++)fn(4.203+n/60,true);
 assert.equal(starts.length,1,'do not restart an already playing Foley');
 fn(4.7,true);assert.equal(audios.get('click')?.paused,true);
});
