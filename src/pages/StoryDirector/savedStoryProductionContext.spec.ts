import test from 'node:test';
import assert from 'node:assert/strict';
import {createSavedStoryProductionReader} from './savedStoryProductionContext';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {createStoryExample} from '@/lib/storyCore/contracts/planning-lifecycle';

const master={id:'new-master',ownerId:'owner'};
test('generated but unsaved Master Story never requests production, including repeated review visits',async()=>{
 let calls=0;const read=createSavedStoryProductionReader({productionGet:async()=>{calls++;throw Error('Draft IDs must not reach production');},get:async()=>{throw Error('No directions exist');}});
 for(let visit=0;visit<8;visit++)assert.equal(await read(master,false),null);
 assert.equal(calls,0);
});

test('saved Master Story without directions is a normal empty context, and later reads refresh',async()=>{
 let calls=0;const read=createSavedStoryProductionReader({productionGet:async()=>{calls++;return null;},get:async()=>{throw Error('No directions exist');}});
 assert.equal(await read(master,true),null);assert.equal(await read(master,true),null);assert.equal(calls,2);
});

test('simultaneous Story completion and direction views share one request without retaining a stale cache',async()=>{
 let calls=0,release:(board:StoryProductionWorkspace|null)=>void=()=>{};
 const read=createSavedStoryProductionReader({productionGet:()=>{calls++;return new Promise(resolve=>{release=resolve;});},get:async()=>{throw Error('Empty production has no direction documents');}});
 const first=read(master,true),second=read(master,true);assert.equal(first,second);assert.equal(calls,1);
 release(null);await first;await read(master,false);assert.equal(calls,1);
 const refresh=read(master,true);assert.equal(calls,2);release(null);await refresh;
});

test('production errors are propagated and a later explicit visit can recover',async()=>{
 let calls=0;const read=createSavedStoryProductionReader({productionGet:async()=>{if(!calls++)throw Error('Network interrupted');return null;},get:async()=>{throw Error('No directions');}});
 await assert.rejects(read(master,true),/Network interrupted/);assert.equal(await read(master,true),null);assert.equal(calls,2);
});

test('concurrent owner sessions never share a production context',async()=>{
 let calls=0;const read=createSavedStoryProductionReader({productionGet:async()=>{calls++;return null;},get:async()=>{throw Error('No directions');}});
 await Promise.all([read(master,true),read({...master,ownerId:'another-owner'},true)]);assert.equal(calls,2);
});

test('saved creative directions and production assets are returned unchanged to both readers',async()=>{
 const document=createStoryExample('beauty'),reference={kind:'story-version' as const,id:document.id,version:document.version,contentHash:'saved-direction-hash',policy:'pinned' as const};
 const board:StoryProductionWorkspace={schemaVersion:'1.1',type:'storyboard',phase:'production-workspace',id:'board',projectId:document.projectId,ownerId:document.ownerId,version:4,master:reference,directions:[reference],selectedDirectionIds:[document.id],shots:[],handoffs:[]};
 let directionReads=0;const read=createSavedStoryProductionReader({productionGet:async()=>board,get:async id=>{assert.equal(id,document.id);directionReads++;return {document};}});
 const before=structuredClone(board),[first,second]=await Promise.all([read(master,true),read(master,true)]);
 assert.equal(first,second);assert.equal(first?.board,board);assert.equal(first?.documents[0],document);assert.equal(directionReads,1);assert.deepEqual(board,before);
});
