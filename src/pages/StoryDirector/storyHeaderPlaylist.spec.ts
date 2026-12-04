import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HEADER_ITEMS,shuffledHeaderPlaylist,type HeaderItem} from './storyHeaderPlaylist';
test('every mixed playlist retains all original footage, seven stills and three film excerpts',()=>{
 for(let seed=1;seed<30;seed++){let state=seed;const random=()=>{state=(state*16807)%2147483647;return state/2147483647;};const rows=shuffledHeaderPlaylist(random);assert.equal(rows.length,14);assert.deepEqual(rows.map(r=>r.id).sort(),HEADER_ITEMS.map(r=>r.id).sort());for(let i=1;i<rows.length;i++)assert.notEqual(rows[i].kind,rows[i-1].kind);}
 const original=HEADER_ITEMS.filter((r):r is Extract<HeaderItem,{kind:'video'}>=>r.kind==='video'&&r.id.startsWith('original'));assert.deepEqual(original.map(r=>[r.start,r.end]),[[0,5],[5,10],[10,16],[16,22]]);
});
test('refresh changes its opening, even with identical random input',()=>{
 const first=shuffledHeaderPlaylist(()=>.4),next=shuffledHeaderPlaylist(()=>.4,first[0].id);assert.notEqual(first[0].id,next[0].id);assert.equal(new Set(next.map(r=>r.id)).size,14);
});
