import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
import {sequenceDurationMs} from './automaticTransitionAssistance';
import {musicEvidenceKey} from './beatAlignmentFeedback';
import type {ManualTimeline} from './manualTimeline';
interface Element {type:unknown;props:Record<string,unknown>;children:unknown[]}
test('automatic result plays the proposal, keeps it unsaved, or discards to the exact prior draft',()=>{
 const before:ManualTimeline={sources:[{instanceId:'a',contentId:'one',order:0,inMs:0,outMs:3000},{instanceId:'b',contentId:'two',order:1,inMs:0,outMs:3000}],transitions:[{afterIndex:0,type:'slide',direction:'right',durationMs:400,preserveDuration:true}]};
 const proposal=structuredClone(before);proposal.sources[0].outMs=2900;
 const report={signature:JSON.stringify([proposal.sources,proposal.transitions,1]),mode:'Music beats',changes:[{index:0,beforeMs:3000,afterMs:2900,status:'changed',reason:'Automatically trimmed 0.10 s.'}],before,kept:false};
 const text=readFileSync(new URL('./TransitionAssistance.tsx',import.meta.url),'utf8'),ast=ts.createSourceFile('component.tsx',text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const fn=ast.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='TransitionAssistance')!;
 const code=ts.transpileModule(fn.getText(ast).replace('export function','function'),{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 const calls:string[]=[],reports:unknown[]=[],commits:ManualTimeline[]=[];let hook=0;
 const deps={React:{createElement:(type:unknown,props:Record<string,unknown>,...children:unknown[])=>({type,props,children})},useEffect:()=>{},useRef:(current:unknown)=>({current}),useState:(initial:unknown)=>{const index=hook++;return [index===10?report:initial,(value:unknown)=>{if(index===10)reports.push(value);}];},clipTransitionPlan,musicEvidenceKey,sequenceDurationMs,EditorTooltip:'tooltip',Check:'check',Info:'info',LoaderCircle:'loader',Music2:'music',ScanLine:'scan',WandSparkles:'wand',X:'close',action:'action',autoAction:'auto'};
 const component=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${code};return TransitionAssistance;`)(deps);
 const tree=component({state:proposal,selected:0,speed:1,bounds:{one:3000,two:3000},draftPending:true,onCommit:(state:ManualTimeline)=>commits.push(state),onPlayResult:()=>calls.push('play'),onSeek:()=>{},onReviewJoin:()=>{},onMask:()=>{}});
 const nodes:Element[]=[];const visit=(node:unknown)=>{if(Array.isArray(node)){node.forEach(visit);return;}if(node&&typeof node==='object'&&'children' in node){const element=node as Element;nodes.push(element);element.children.forEach(visit);}};visit(tree);
 const button=(label:string)=>{const node=nodes.find(node=>node.type==='button'&&node.children.includes(label));assert.ok(node,`${label} is visible`);return node.props.onClick as ()=>void;};
 button('Play result')();assert.deepEqual(calls,['play']);assert.equal(commits.length,0);
 button('Keep changes')();assert.equal((reports[0] as typeof report).kept,true);assert.equal(commits.length,0,'Keeping a preview must not save or reapply it.');
 button('Discard')();assert.equal(commits[0],before);assert.equal(reports.at(-1),undefined);assert.equal(before.sources[0].outMs,3000);
});
