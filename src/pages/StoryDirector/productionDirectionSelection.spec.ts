import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {readProductionDirection,rememberProductionDirection,resolveProductionDirection,loadProductionDirection} from './productionDirectionSelection';

function fixture(){
  const first=createStoryExample('single'),second=structuredClone(first);second.id='second-treatment';
  const directions=[first,second];
  const board={ownerId:'owner',selectedDirectionIds:directions.map(doc=>doc.id),directions:directions.map(doc=>({id:doc.id,version:doc.version,contentHash:storyFingerprint(doc)})),shots:directions.flatMap(doc=>doc.shots.map(shot=>{
    const visual={kind:'content',id:doc.id+'-'+shot.id,version:1,contentHash:'artwork-hash',policy:'pinned'};
    return {directionId:doc.id,shotId:shot.id,visual,...(doc.id===second.id?{visualApproval:{contentHash:storyFingerprint({visual,shotId:shot.id,directionId:doc.id})}}:{})};
  }))} as unknown as StoryProductionWorkspace;
  return {board,directions,first,second};
}
function storage(){const entries=new Map<string,string>();return {getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>{entries.set(key,value);}};}

test('switching directions reads the requested document even when titles, characters and shot IDs are shared',async()=>{
 const {board,first,second}=fixture();board.ownerId=first.ownerId;board.projectId=first.projectId;second.shots[0].intent='A distinct treatment intention';
 const before=JSON.stringify(board),reads:string[]=[];
 const document=await loadProductionDirection(board,second.id,async id=>{reads.push(id);return second;});
 assert.equal(document,second);assert.equal(document.shots[0].id,first.shots[0].id);assert.notEqual(document.shots[0].intent,first.shots[0].intent);assert.deepEqual(reads,[second.id]);assert.equal(JSON.stringify(board),before);
});
test('switching rejects an unselected, wrong-direction or cross-owner document instead of displaying another plan',async()=>{
 const {board,first,second}=fixture();board.ownerId=first.ownerId;board.projectId=first.projectId;let reads=0;
 await assert.rejects(loadProductionDirection(board,'not-selected',async()=>{reads++;return first;}),/not selected/);assert.equal(reads,0);
 await assert.rejects(loadProductionDirection(board,second.id,async()=>first),/does not match/);
 await assert.rejects(loadProductionDirection(board,second.id,async()=>({...second,ownerId:'other-owner'})),/does not match/);
 await assert.rejects(loadProductionDirection(board,second.id,async()=>({...second,projectId:'other-project'})),/does not match/);
});

test('fresh browser session reopens the fully reviewed treatment without changing artwork or approvals',()=>{
  const {board,directions,second}=fixture(),before=JSON.stringify(board);
  assert.equal(resolveProductionDirection(board,directions),second.id);
  assert.equal(resolveProductionDirection(JSON.parse(before),directions),second.id);
  assert.equal(JSON.stringify(board),before);
});
test('explicit treatment choice persists across sessions and remains scoped to owner and story',()=>{
  const {board,directions,first}=fixture(),disk=storage();
  rememberProductionDirection('owner','story',first.id,disk);
  assert.equal(resolveProductionDirection(board,directions,readProductionDirection('owner','story',disk,storage())),first.id);
  assert.equal(readProductionDirection('other-owner','story',disk,storage()),undefined);
  assert.equal(readProductionDirection('owner','other-story',disk,storage()),undefined);
});
test('legacy session choices migrate without broadening authorized direction selection',()=>{
  const {board,directions,first,second}=fixture(),session=storage();
  session.setItem('nxclip.production.direction.story',first.id);
  assert.equal(readProductionDirection('owner','story',storage(),session),first.id);
  board.selectedDirectionIds=[second.id];
  assert.equal(resolveProductionDirection(board,directions,first.id),second.id);
  assert.equal(resolveProductionDirection(board,directions,'removed-treatment'),second.id);
});
test('fallback uses current approvals, respects partial progress and keeps new stories stable',()=>{
  const {board,directions,first,second}=fixture();
  board.shots.forEach(row=>{delete row.visualApproval;delete row.visual;});
  assert.equal(resolveProductionDirection(board,directions),first.id);
  board.shots.find(row=>row.directionId===second.id)!.visual={kind:'content',id:'saved-artwork',version:1,contentHash:'hash',policy:'pinned'};
  assert.equal(resolveProductionDirection(board,directions),second.id);
  assert.equal(resolveProductionDirection({...board,selectedDirectionIds:[]},directions),'');
});
test('blocked browser storage cannot prevent loading the saved reviewed treatment',()=>{
  const broken={getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}};
  assert.equal(readProductionDirection('owner','story',broken,broken),undefined);
  assert.doesNotThrow(()=>rememberProductionDirection('owner','story','direction',broken));
  const {board,directions,second}=fixture();assert.equal(resolveProductionDirection(board,directions),second.id);
});
