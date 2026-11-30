import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {transformSync} from 'esbuild';

function analysisHarness(optedIn:boolean,fail=false){
 const file=readFileSync(new URL('./SoundDesignPanel.tsx',import.meta.url),'utf8');
 const start=file.indexOf('  const analyze = async () => {'),end=file.indexOf('  const notifyOriginalLevel',start);
 const code=transformSync(file.slice(start,end),{loader:'ts',target:'es2022'}).code;
 const calls:string[]=[];
 const noop=()=>{};
 const deps={contentId:'owned',analysisBlocked:null,setBusy:noop,beforeAction:async()=>{calls.push('save existing draft');},contentApi:{analyzeSoundDesign:async()=>{calls.push('analyze');if(fail)throw Error('Unavailable');return {recommendation:{summary:'Measured analysis'},visualEvents:[]};}},creatorContext:'Context',mode:'auto',durationSec:10,setRecommendation:noop,setVisualMoments:noop,setAnalyzed:noop,setLastPreset:noop,setPlanSummary:noop,setTimeline:noop,setTtsInfo:noop,setComponents:noop,setMode:noop,toast:{success:noop,error:noop},autoTransitions:optedIn,onAutomaticTransitions:()=>calls.push('stage automatic timeline edits')};
 const analyze=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${code};return analyze;`)(deps) as ()=>Promise<void>;
 return {analyze,calls};
}
test('Sound Engine starts automatic transitions only after successful opted-in analysis',async()=>{
 const off=analysisHarness(false);await off.analyze();assert.deepEqual(off.calls,['save existing draft','analyze']);
 const on=analysisHarness(true);await on.analyze();assert.deepEqual(on.calls,['save existing draft','analyze','stage automatic timeline edits']);
 const failed=analysisHarness(true,true);await failed.analyze();assert.deepEqual(failed.calls,['save existing draft','analyze']);
});

test('failed automatic suggestions do not restart on repeated Polish/Enhance renders',()=>{
 const text=readFileSync(new URL('./ClipEditor.tsx',import.meta.url),'utf8'),ast=ts.createSourceFile('editor.tsx',text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const effects:ts.CallExpression[]=[];
 const visit=(node:ts.Node)=>{if(ts.isCallExpression(node)&&node.expression.getText(ast)==='useEffect'&&node.arguments[0]?.getText(ast).includes('generateTransitionSuggestions'))effects.push(node);ts.forEachChild(node,visit);};visit(ast);
 assert.equal(effects.length,1,'One automatic owner prevents failed requests from becoming an effect loop.');
 const effect=transformSync(`const effect=${effects[0].arguments[0].getText(ast)};`,{loader:'ts'}).code;
 const receipt={current:null as string|null};let requests=0;
 const run=(id:string)=>new Function('deps',`const {step,id,coachViralApplied,transitionSuggestions,isGeneratingTransitions,transitionsAutoForIdRef,generateTransitionSuggestions}=deps;${effect};effect();`)({step:'polish',id,coachViralApplied:false,transitionSuggestions:[],isGeneratingTransitions:false,transitionsAutoForIdRef:receipt,generateTransitionSuggestions:()=>{requests++;return Promise.resolve();}});
 for(let i=0;i<100;i++)run('clip-one');assert.equal(requests,1);
 run('clip-two');assert.equal(requests,2);
});
