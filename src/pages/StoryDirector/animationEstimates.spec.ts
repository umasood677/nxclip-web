import {test} from 'node:test';
import assert from 'node:assert/strict';
import {animationEstimates} from './animationEstimates';

test('an unavailable animation service stops the selection after one quote without retries',async()=>{
 const calls:string[]=[];
 await assert.rejects(animationEstimates(['one','two','three'],async id=>{calls.push(id);throw Error('Service unavailable');}),/Service unavailable/);
 assert.deepEqual(calls,['one']);
});
test('successful estimates retain shot order and quote each selected shot once',async()=>{
 const calls:string[]=[];
 const result=await animationEstimates(['one','two','three'],async id=>{calls.push(id);return {id};});
 assert.deepEqual(result,[{id:'one'},{id:'two'},{id:'three'}]);
 assert.deepEqual(calls,['one','two','three']);
});
