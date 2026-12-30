import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {sharedAudioPlacements} from '@/lib/storyCore/contracts/audio-placement';
import {audioSelection,toggleAudioShots} from './audioSelection';

function fixture(){
 const doc=createStoryExample('beauty');
 doc.scenes=[0,1,2].map(index=>({...doc.scenes[0],id:'scene-'+index,title:'Scene '+(index+1)}));
 doc.timeline.tracks[0].items.forEach((item,index)=>{
   item.startFrame=index*60;
   item.durationFrames=60;
   item.binding.sceneId=doc.scenes[Math.floor(index/2)].id;
 });
 const fallback={kind:'story' as const,id:doc.id};
 const select=(ids:string[])=>audioSelection(doc,fallback,ids);
 const [first,second,third]=select([]).scenes;
 return {doc,select,first,second,third,fallback};
}
test('out-of-order scene selection creates a single continuous span across cuts',()=>{
 const {doc,select,first,second}=fixture();
 const result=select(toggleAudioShots(second.shots,first.shots,true));
 assert.equal(result.summary,'2 scenes');
 assert.deepEqual(sharedAudioPlacements(doc,result.scope),[{startFrame:0,endFrame:240,sourceInFrame:0,shotIds:[...first.shots,...second.shots]}]);
 assert.equal(sharedAudioPlacements(doc,result.scope,'restart').length,4);
});
test('skipped scenes consume no audio and custom offsets continue after the gap',()=>{
 const {doc,select,first,third}=fixture();
 const result=select([...first.shots,...third.shots]);
 for(const offset of [0,24]){
   const spans=sharedAudioPlacements(doc,result.scope,offset?'custom':'continue',offset);
   assert.deepEqual(spans.map(p=>[p.startFrame,p.endFrame,p.sourceInFrame]),[[0,120,offset],[240,360,offset+120]]);
 }
});
test('individual shots synchronize with scene selections and clearing restores the tab scope',()=>{
 const {select,first,fallback}=fixture();
 const partial=select(toggleAudioShots(first.shots,[first.shots[0]],false));
 assert.equal(partial.scenes[0].partial,true);
 assert.equal(partial.summary,'1 shot');
 const complete=select(toggleAudioShots(partial.shotIds,first.shots,true));
 assert.equal(complete.summary,'1 scene');
 assert.equal(complete.scenes[0].checked,true);
 assert.deepEqual(complete.shotIds,first.shots);
 assert.deepEqual(select(toggleAudioShots(complete.shotIds,first.shots,false)).scope,fallback);
});
test('scene preselects its shots and preserves its original placement for replacement',()=>{
 const {doc,second,third}=fixture();
 const scope={kind:'scene' as const,id:second.id};
 const initial=audioSelection(doc,scope);
 assert.deepEqual(initial.shotIds,second.shots);
 assert.deepEqual(initial.scenes.map(scene=>scene.checked),[false,true,false]);
 assert.deepEqual(initial.scope,scope);
 const extended=audioSelection(doc,scope,toggleAudioShots(initial.shotIds,third.shots,true));
 assert.deepEqual(extended.shotIds,[...second.shots,...third.shots]);
 assert.equal(extended.scope.kind,'shots');
 assert.deepEqual(audioSelection(doc,scope,toggleAudioShots(extended.shotIds,third.shots,false)).scope,scope);
});
test('shot defaults to only the active shot and shows the scene as partially selected',()=>{
 const {doc,second}=fixture();
 const scope={kind:'shot' as const,id:second.shots[1]};
 const result=audioSelection(doc,scope);
 assert.deepEqual(result.shotIds,[scope.id]);
 assert.equal(result.scenes[1].partial,true);
 assert.equal(result.scenes[1].checked,false);
 assert.deepEqual(result.scope,scope);
});
test('full story selects all scenes and an explicit clear remains empty until reset',()=>{
 const {doc,fallback}=fixture();
 const all=audioSelection(doc,fallback);
 assert.ok(all.scenes.every(scene=>scene.checked));
 assert.equal(all.summary,'Full Story');
 assert.deepEqual(all.scope,fallback);
 const empty=audioSelection(doc,fallback,[]);
 assert.equal(empty.shotIds.length,0);
 assert.equal(empty.isDefault,false);
 assert.equal(empty.summary,'No selection');
});
