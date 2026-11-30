import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import type {ContentDto} from '@/services/apiClient';

function fixture(){
 let view='animation';const exports:Record<string,unknown>={};
 vm.runInNewContext(ts.transpileModule(readFileSync('src/pages/ClipUpload/GeneratedAnimationPreview.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText,{exports,React,require:(name:string)=>{
  if(name==='react')return {...React,useState:()=>[view,(next:string)=>{view=next;}]};
  if(name==='lucide-react')return Object.fromEntries(['ArrowRight','Check','Film','Image','LoaderCircle','Video'].map(key=>[key,()=>null]));
  if(name.endsWith('AuthenticatedMediaPreview'))return {AuthenticatedMediaPreview:({src,alt,className}:{src:string;alt:string;className:string})=><img src={src} alt={alt} className={className}/>};
  if(name.endsWith('/button'))return {Button:({variant:_,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{variant?:string})=><button {...props}/>};
  if(name.endsWith('/skeleton'))return {Skeleton:()=>null};
  if(name.endsWith('authenticatedMediaUrl'))return {buildGatewayProxyUrl:(src:string)=>src};
  throw Error('Unexpected dependency: '+name);
 }});
 const Component=exports.GeneratedAnimationPreview as (props:Record<string,unknown>)=>React.ReactElement;
 const project:ContentDto={userId:'owner',description:'',contentType:'clip',thumbnailUrl:'',createdAt:'2026-11-29T00:00:00Z',id:'saved-clip',title:'cover-1792344225968.jpg',status:'draft',renderStatus:'completed',storageKey:'generated/clip.mp4',cdnUrl:'/content/saved-clip/media',clipEditSpec:{inMs:0,outMs:6000,aspect:'16:9',animate:{durationSec:6},extras:{stillExecution:{sourceStorageKey:'immutable-source.png'}}}};
 const props={project,source:{...project,id:'current-image',title:'Changed image',contentType:'image'},busy:false,onOpen:()=>{},onRecover:()=>{},onRefresh:()=>{}};
 return {Component,props,markup:()=>renderToStaticMarkup(<Component {...props}/>)};
}
test('generated view has one status and concise metadata instead of repeated headings and file names',()=>{
 const {markup}=fixture(),html=markup();assert.equal((html.match(/role="status"/g)||[]).length,1);assert.match(html,/Animation preview/);assert.match(html,/Animated clip/);assert.match(html,/16:9/);assert.match(html,/6s/);assert.doesNotMatch(html,/>Saved animation<|>Animation ready<|>cover-179/);assert.match(html,/<video/);
});
test('source switch uses the immutable source image, fits it without cropping and stops the video view',()=>{
 const {Component,props,markup}=fixture();
 function find(node:React.ReactNode):(()=>void)|undefined{
  if(!React.isValidElement(node))return;
  const p=node.props as {children?:React.ReactNode;onClick?:()=>void};
  if(node.type==='button'&&React.Children.toArray(p.children).some(child=>child==='Source image'))return p.onClick;
  for(const child of React.Children.toArray(p.children)){const found=find(child);if(found)return found;}
 }
 const select=find(Component(props));assert.ok(select);select();const html=markup();
 assert.match(html,/src="\/content\/saved-clip\/media\?variant=animation-source"/);assert.match(html,/object-contain/);assert.doesNotMatch(html,/<video|current-image\/media/);
});
test('processing and failed states cannot open an incomplete editing project',()=>{
 const {props,markup}=fixture();props.project.status='processing';assert.match(markup(),/>Generating<.*disabled=""/s);
 props.project.status='generation_failed';props.project.renderStatus='failed';assert.match(markup(),/>Failed</);assert.match(markup(),/Recover request/);
});
test('queued handoff errors show waiting and explicit resume instead of a blank processing preview',()=>{
 const {props,markup}=fixture();delete props.project.storageKey;props.project.status='processing';props.project.renderStatus='processing';
 props.project.animationExecution={phase:'queued',canResume:true};
 const html=markup();assert.match(html,/>Waiting</);assert.match(html,/Resume saved request/);assert.match(html,/Generation has not started/);assert.doesNotMatch(html,/Open Clip Editor|<video|animate-spin/);
});
test('blocked or ambiguous requests never offer generation or an empty editor',()=>{
 const {Component,props}=fixture();delete props.project.storageKey;props.project.status='processing';props.project.renderStatus='processing';
 props.project.animationExecution={phase:'blocked',canResume:false,blockingClipId:'earlier-owned-clip'};
 let html=renderToStaticMarkup(<Component {...props} onOpenSaved={()=>{}}/>);assert.match(html,/Open saved animation/);assert.doesNotMatch(html,/Open Clip Editor|Resume saved request|animate-spin/);
 props.project.animationExecution={phase:'recovery-required',canResume:false};html=renderToStaticMarkup(<Component {...props}/>);assert.match(html,/Needs review/);assert.doesNotMatch(html,/Open Clip Editor|Resume saved request|animate-spin/);
});
