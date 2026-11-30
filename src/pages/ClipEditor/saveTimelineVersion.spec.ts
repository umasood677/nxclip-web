import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import {clipTransitionPlan} from '@/lib/storyCore/contracts/clip-transitions';
const source=readFileSync(new URL('./ClipEditor.tsx',import.meta.url),'utf8');
const start=source.indexOf('  const applyManualTimeline=async(');
const implementation=transformSync(source.slice(start,source.indexOf('  const applyEditorChanges=',start)),{loader:'ts',target:'es2022'}).code;
function harness(options:{failVersion?:boolean;editDuringSave?:boolean}={}){
 const calls:string[]=[],values:Record<string,unknown>={};
 const state={sources:[{instanceId:'source',contentId:'owned',order:0,inMs:0,outMs:10000}],transitions:[]};
 const currentDraftSignatureRef={current:'submitted'},timelinePendingRef={current:true},timelineDraftRef={current:state};
 const pendingAudioEdlRef={current:null};
 const setter=(name:string)=>(value:unknown)=>{values[name]=value;};
 const deps={id:'owned',step:'trim',clipAspect:'9:16',currentDraftSignatureRef,clipTransitionPlan,buildClipEditSpec:()=>({inMs:0,outMs:10000}),coachViralApplied:false,pendingAudioEdlRef,takeAudioDraftForSave:()=>null,persistAudioDraft:async()=>{},
 contentApi:{checkpointClipEdit:async()=>{calls.push('checkpoint');if(options.failVersion)throw Error('Checkpoint failed');if(options.editDuringSave)currentDraftSignatureRef.current='newer edit';return {clipEditSpec:{extras:{clipEditorRevisions:[{version:2,contentHash:'hash',createdAt:'today'}]}}};},applyClipCoach:async()=>{},patchSoundDesignEdl:async()=>{}},
 saveEditorDraft:async()=>{calls.push('save');return {updatedAt:'receipt'};},
 setClipCheckpoints:setter('versions'),timelineSaveSyncRef:{current:null},setComposeSources:setter('sources'),setComposeTransitions:setter('transitions'),setComposeEnabled:setter('compose'),setManualCompose:setter('manual'),setCoachViralApplied:setter('coach'),setTrimStart:setter('in'),setTrimEnd:setter('out'),setFinalTrim:setter('trim'),setAppliedTimeline:setter('acknowledged'),timelinePendingRef,setTimelinePendingEdits:setter('timelinePending'),timelineDraftRef,setAppliedDraftSignature:setter('signature'),setHasUnappliedChanges:setter('unapplied'),setCheckpointSaved:setter('saved'),setIsDirty:setter('needsRender'),clearRenderPreview:()=>calls.push('invalidate export'),searchParams:new URLSearchParams('manual=1'),mergeSearchParams:()=>calls.push('route'),toast:{success:()=>calls.push('toast')},
 window:{location:{reload:()=>{throw Error('Saving must not reload the app');}}},navigate:()=>{throw Error('Saving must not remount the editor');}};
 const run=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${implementation};return applyManualTimeline;`)(deps) as (timeline:typeof state,nextStep?:string)=>Promise<void>;
 return {run,state,calls,values,timelinePendingRef,timelineDraftRef};
}
test('Save Version checkpoints pending timeline edits without reload, navigation or losing the acknowledged draft',async()=>{
 const h=harness();await h.run(h.state);
 assert.deepEqual(h.calls,['save','checkpoint','invalidate export','toast']);assert.equal(h.values.acknowledged,h.state);assert.equal(h.values.saved,true);assert.equal(h.values.unapplied,false);assert.equal(h.timelinePendingRef.current,false);assert.equal(h.timelineDraftRef.current,null);
});
test('failed checkpoint leaves timeline edits pending for retry',async()=>{
 const h=harness({failVersion:true});await assert.rejects(h.run(h.state),/Checkpoint failed/);assert.equal(h.timelinePendingRef.current,true);assert.equal(h.timelineDraftRef.current,h.state);assert.equal(h.values.acknowledged,undefined);
});
test('a newer edit stays unsaved and prevents the optional step change after saving a version',async()=>{
 const h=harness({editDuringSave:true});await h.run(h.state,'polish');assert.equal(h.values.saved,false);assert.equal(h.values.unapplied,true);assert.equal(h.calls.includes('route'),false);
});
