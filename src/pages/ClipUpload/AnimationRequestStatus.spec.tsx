import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import type {ContentDto} from '@/services/apiClient';
function fixture(status:NonNullable<ContentDto['animationExecution']>){
 let discarded='',resumed=0,refreshed=0;
 const exports:Record<string,unknown>={};
 vm.runInNewContext(ts.transpileModule(readFileSync('src/pages/ClipUpload/AnimationRequestStatus.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText,{exports,React,require:(name:string)=>{
  if(name==='react')return React;
  if(name==='lucide-react')return Object.fromEntries(['AlertCircle','LoaderCircle','RefreshCw','Trash2'].map(key=>[key,()=>null]));
  if(name.endsWith('/button'))return {Button:({variant:_,size:__,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{variant?:string;size?:string})=><button {...props}/>};
  throw Error(name);
 }});
 const Component=exports.AnimationRequestStatus as (props:Record<string,unknown>)=>React.ReactElement;
 const props={project:{id:'current',animationExecution:status},busy:false,onResume:()=>{resumed++;},onRefresh:()=>{refreshed++;},onOpenSaved:()=>{},onNewDraft:()=>{},onDiscard:async(id:string)=>{discarded=id;}};
 const tree=()=>Component(props),markup=()=>renderToStaticMarkup(tree());
 const click=(label:string)=>{
  const find=(node:React.ReactNode):(()=>void)|undefined=>{if(!React.isValidElement(node))return;const p=node.props as {children?:React.ReactNode;onClick?:()=>void};if(React.Children.toArray(p.children).some(x=>x===label)&&p.onClick)return p.onClick;for(const child of React.Children.toArray(p.children)){const handler=find(child);if(handler)return handler;}};
  const handler=find(tree());assert.ok(handler,`Missing control: ${label}`);handler();
 };
 return {markup,click,state:()=>({discarded,resumed,refreshed})};
}
test('a 409 blocker is explicit and single-click discard targets only the earlier unstarted request',async()=>{
 const f=fixture({phase:'blocked',canResume:false,blockingClipId:'earlier',blockingCanDiscard:true});assert.match(f.markup(),/>Blocked</);assert.doesNotMatch(f.markup(),/animate-spin|Start saved request|Resume saved request|Confirm discard/);
 f.click('Discard earlier request');await Promise.resolve();assert.equal(f.state().discarded,'earlier');assert.equal(f.state().resumed,0);assert.doesNotMatch(f.markup(),/Confirm discard|Keep request/);
});
test('active or ambiguous requests never offer discard and refresh does not start work',()=>{
 for(const phase of ['running','recovery-required']){const f=fixture({phase,canResume:false,canDiscard:false,hasStarted:true});assert.doesNotMatch(f.markup(),/Discard request|Confirm discard/);f.click('Refresh status');assert.deepEqual(f.state(),{discarded:'',resumed:0,refreshed:1});}
});
test('unstarted authorization requires an explicit start and cancelled work can return to prompt editing',()=>{
 const f=fixture({phase:'queued',canResume:true,hasStarted:false,canDiscard:true});assert.match(f.markup(),/>Not started</);assert.equal(f.state().resumed,0);f.click('Start saved request');assert.equal(f.state().resumed,1);
 assert.match(fixture({phase:'cancelled',canResume:false}).markup(),/Edit prompt and start again/);
});

test('a deleted blocking clip offers discard without linking to an unavailable preview',()=>{
 const f=fixture({phase:'blocked',canResume:false,blockingClipId:'deleted',blockingCanDiscard:true,blockingUnavailable:true});assert.match(f.markup(),/deleted clip/);assert.match(f.markup(),/Discard earlier request/);assert.doesNotMatch(f.markup(),/Open earlier request/);
});
