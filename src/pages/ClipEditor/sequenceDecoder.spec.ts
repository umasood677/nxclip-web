import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createSequencePreview} from './sequencePreview';
import {transitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
class Decoder {
 currentTime=0;readyState=2;playbackRate=1;volume=.7;muted=false;paused=true;seeking=false;playsInline=false;preload='';className='';src='';loads=0;removed=false;
 style:Record<string,string>={};dataset:Record<string,string>={};parentElement={clientWidth:640,clientHeight:360,appendChild:()=>{}};
 play=async()=>{this.paused=false;};pause=()=>{this.paused=true;};load=()=>{this.loads++;};
 setAttribute=()=>{};getAttribute=(key:string)=>key==='src'?this.src:null;removeAttribute=()=>{this.src='';};remove=()=>{this.removed=true;};addEventListener=()=>{};removeEventListener=()=>{};
}
function fixture(failDrawing=false){
 const text=readFileSync('src/pages/ClipEditor/useSequencePreview.ts','utf8');
 const ast=ts.createSourceFile('hook.ts',text,ts.ScriptTarget.Latest,true);
 const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='useSequencePreview')!;
 const js=ts.transpileModule(fn.getText(ast).replace('export function','function'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 let now=0;const primary=new Decoder(),spare=new Decoder(),video={current:primary};let cleanup:()=>void=()=>{},frame:(timestamp?:number)=>void=()=>{};let timestamp=0;const step=()=>frame(timestamp+=40);const canvas={width:640,height:360,style:{},remove:()=>{}};const drawn:number[]=[];let attempts=0;const errors:string[]=[];const doc={hidden:false,createElement:(tag:string)=>tag==='video'?spare:canvas};
 const hook=new Function('useEffect','useMemo','useRef','useState','toast','buildGatewayProxyUrl','createSequencePreview','createTransitionCanvas','transitionOptions','document','requestAnimationFrame','cancelAnimationFrame',js+';return useSequencePreview;')(
  (f:()=>()=>void)=>{cleanup=f();},(f:()=>unknown)=>f(),(v:unknown)=>({current:v}),(v:unknown)=>[v,()=>{}],{error:(message:string)=>errors.push(message)},(v:string)=>v,(options:Parameters<typeof createSequencePreview>[0])=>createSequencePreview({...options,now:()=>now}),()=>({draw:(_a:unknown,_b:unknown,p:number)=>{attempts++;if(failDrawing)throw Error('Graphics unavailable');drawn.push(p);},dispose:()=>{}}),transitionOptions,doc,(f:()=>void)=>{frame=f;return 1;},()=>{});
 const preview=hook({enabled:true,projectId:'owned-project',sources:[{contentId:'a',order:0,inMs:0,outMs:2000},{contentId:'b',order:1,inMs:0,outMs:2000}],joins:[{afterIndex:0,type:'crossfade',durationMs:400,preserveDuration:true}],speed:1,video,onClock:()=>{},onPlaying:()=>{}});
 return {preview,primary,spare,video,step,drawn,cleanup,doc,errors,attempts:()=>attempts,setNow:(value:number)=>{now=value;}};
}

test('two-decoder preview preloads the next source and retains outgoing picture through the join',()=>{
 const {preview,primary,spare,video,step,drawn,cleanup,setNow}=fixture();
 step();assert.match(spare.src,/source=b/);const primaryLoads=primary.loads;
 preview.control.toggle();primary.currentTime=1.8;step();
 assert.equal(video.current,spare);assert.equal(primary.loads,primaryLoads);assert.equal(primary.style.opacity,'1');assert.equal(spare.style.opacity,'0');assert.equal(drawn.at(-1),0);
 assert.equal(primary.paused,false);setNow(200);step();assert.equal(drawn.at(-1),.5);assert.equal(primary.paused,true);assert.equal(primary.loads,primaryLoads);
 spare.currentTime=.2;step();assert.equal(spare.style.opacity,'1');assert.equal(primary.style.opacity,'0');
 preview.control.pause();preview.control.seek(1900);step();assert.ok(drawn.at(-1)!<.5);assert.equal(primary.dataset.sequenceSource,'a');
 cleanup();assert.equal(video.current,primary);assert.equal(spare.removed,true);assert.equal(spare.paused,true);
});


test('paused and hidden previews do not upload unchanged transition frames repeatedly',()=>{
 const f=fixture();f.preview.control.seek(1900);f.step();const before=f.attempts();assert.equal(before,1);
 for(let i=0;i<20;i++)f.step();assert.equal(f.attempts(),before);
 f.doc.hidden=true;f.preview.control.seek(1950);f.step();assert.equal(f.attempts(),before);
 f.doc.hidden=false;f.step();assert.equal(f.attempts(),before+1);f.cleanup();
});

test('graphics failure stops frame-by-frame retries and keeps an ordinary video fallback',()=>{
 const f=fixture(true);f.preview.control.seek(1900);for(let i=0;i<20;i++)f.step();
 assert.equal(f.attempts(),1);assert.equal(f.errors.length,1);assert.equal(f.video.current.style.opacity,'1');f.cleanup();
});
