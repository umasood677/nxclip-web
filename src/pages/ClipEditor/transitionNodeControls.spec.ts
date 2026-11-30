import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {dragTimelineRange,transitionRangeAtBoundary} from './timelineDrag';
function fixture(){
 const source=readFileSync('src/pages/ClipEditor/TimelineRange.tsx','utf8'),ast=ts.createSourceFile('node.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='TimelineRange')!;
 const js=ts.transpileModule(fn.getText(ast).replace('export function','function'),{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 const React={createElement:(type:unknown,props:Record<string,unknown>,...children:unknown[])=>({type,props,children})};
 const component=new Function('React','Blend','useRef','useState','useEffect','dragTimelineRange','transitionRangeAtBoundary',js+';return TimelineRange;')(React,()=>null,(v:unknown)=>({current:v}),(v:unknown)=>[v,()=>{}],()=>{},dragTimelineRange,transitionRangeAtBoundary);
 const changes:number[][]=[];let focused=false,stopped=false;
 const node=component({label:'Flash transition',marker:true,anchor:5200,start:5000,end:5400,total:15600,onSelect:()=>{},onCommit:(a:number,b:number)=>changes.push([a,b])});
 const target={parentElement:{getBoundingClientRect:()=>({width:1000})},focus:()=>{focused=true;},setPointerCapture:()=>{},hasPointerCapture:()=>true,releasePointerCapture:()=>{}};
 const event=(x:number,edge?:string)=>({button:0,clientX:x,pointerId:1,target:{closest:()=>edge?{getAttribute:()=>edge}:null},currentTarget:target,preventDefault:()=>{},stopPropagation:()=>{stopped=true;}});
 return {node,changes,event,state:()=>({focused,stopped})};
}
test('selecting a transition focuses it and its arrows adjust duration without moving the playhead',()=>{
 const f=fixture();f.node.props.onPointerDown(f.event(0));assert.equal(f.state().focused,true);
 let keyStopped=false;f.node.props.onKeyDown({key:'ArrowRight',preventDefault:()=>{},stopPropagation:()=>{keyStopped=true;},shiftKey:false});assert.equal(keyStopped,true);
 assert.equal(f.changes.length,1);assert.ok(f.changes[0][0]<=5000);assert.ok(f.changes[0][1]>5400);assert.equal(f.state().stopped,true);
 assert.match(f.node.props.title,/adjust its duration/);assert.doesNotMatch(f.node.props.title,/trim|move it/);
});
test('dragging the body selects the transition without moving it or changing source trims',()=>{
 const f=fixture();f.node.props.onPointerDown(f.event(0));f.node.props.onPointerMove(f.event(100));f.node.props.onPointerUp(f.event(100));assert.deepEqual(f.changes,[]);
});
