import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {analysisPrerequisite} from './analysisPrerequisite';
test('raw single clips retain direct analysis without a render',()=>{assert.equal(analysisPrerequisite(false,false,false,false),null);});
test('composed footage requires a server-verified current render',()=>{assert.equal(analysisPrerequisite(true,false,false,false),'render');assert.equal(analysisPrerequisite(true,true,false,false),null);});
test('pending edits block analysis until their saved render validity is known',()=>{assert.equal(analysisPrerequisite(true,true,true,false),'apply');assert.equal(analysisPrerequisite(true,false,true,false),'apply');assert.equal(analysisPrerequisite(true,false,false,false),'render');});
test('in-flight rendering stays locked instead of accepting analysis',()=>{assert.equal(analysisPrerequisite(true,true,false,true),'rendering');});
function action(file:string,name:string,context:Record<string,unknown>){const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let fn:ts.Node|undefined;const walk=(node:ts.Node)=>{if(ts.isFunctionDeclaration(node)&&node.name?.text===name)fn=node;if(ts.isVariableDeclaration(node)&&node.name.getText(source)===name&&node.initializer)fn=node.initializer;ts.forEachChild(node,walk);};walk(source);assert.ok(fn);return vm.runInNewContext(ts.transpileModule(`const action=${fn.getText(source)};action;`,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText,context);}
test('Timeline Coach refuses blocked analysis before saving or calling AI',async()=>{const analyze=action('src/pages/ClipEditor/ClipSequenceCoach.tsx','analyze',{busy:false,disabled:false,analysisBlocked:'render'});await analyze();});
test('Sound Engine refuses blocked analyze, plan and reimagine requests',async()=>{for(const name of ['analyze','planAndApply','reimagine']){const fn=action('src/pages/ClipEditor/SoundDesignPanel.tsx',name,{contentId:'owned',analysisBlocked:'render'});await fn('cinematic');}});
