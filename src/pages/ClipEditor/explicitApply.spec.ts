import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./ClipEditor.tsx',import.meta.url),'utf8');
const start=source.indexOf('  const applyEditorChanges=async()=>{');
const implementation=source.slice(start,source.indexOf('  const appendProjectMedia=',start));
function harness(reject=false){
 const calls:string[]=[],pendingAudioEdlRef={current:{audioEdl:[{id:'voice',startMs:1200,endMs:2200}],durationMs:10000} as unknown};
 const deps={id:'owned-clip',manualSavingRef:{current:false},editsLocked:false,t3LayoutBusy:false,t3LayoutError:null,setSavingCheckpoint:()=>{},currentDraftSignatureRef:{current:'draft'},pendingAudioEdlRef,timelinePendingRef:{current:false},timelineDraftRef:{current:null},step:'trim',takeAudioDraftForSave:()=>pendingAudioEdlRef.current,persistAudioDraft:async()=>{calls.push('audio validation');if(reject)throw Error('Commentary exceeds clip');},contentApi:{patchSoundDesignEdl:async()=>{calls.push('audio validation');if(reject)throw Error('Commentary exceeds clip');}},applyManualTimeline:async()=>{},saveEditorDraft:async()=>{calls.push('draft saved');return {updatedAt:'receipt'};},buildClipEditSpec:()=>({}),setAppliedDraftSignature:()=>calls.push('applied'),setHasUnappliedChanges:()=>{},toast:{success:()=>{},error:()=>calls.push('error')}};
 const run=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${implementation};return applyEditorChanges;`)(deps) as ()=>Promise<void>;
 return {run,calls,pendingAudioEdlRef};
}
test('manual audio edits remain staged until Apply validates then persists the draft',async()=>{const h=harness();assert.deepEqual(h.calls,[]);assert.ok(h.pendingAudioEdlRef.current);await h.run();assert.deepEqual(h.calls,['audio validation','draft saved','applied']);assert.equal(h.pendingAudioEdlRef.current,null);});
test('rejected commentary timing retains the staged change without marking it applied',async()=>{const h=harness(true);await h.run();assert.deepEqual(h.calls,['audio validation','error']);assert.ok(h.pendingAudioEdlRef.current);});
