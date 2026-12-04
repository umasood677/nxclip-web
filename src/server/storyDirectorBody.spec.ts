import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import express,{type ErrorRequestHandler} from 'express';
import {storyDirectorBody} from './storyDirectorBody';

test('same-origin proxy accepts the larger Story Director snapshot intact and keeps bounded/default rejection',async()=>{
 const app=express();let calls=0;
 app.use('/api/gateway-proxy/content/story-director',...storyDirectorBody());app.use(express.json());
 app.post('/api/gateway-proxy/content/story-director/stories/story/production/direction/refine',(req,res)=>{calls++;res.json({hash:createHash('sha256').update(JSON.stringify(req.body)).digest('hex')});});
 app.post('/unrelated',(_req,res)=>res.json({ok:true}));
 const errors:ErrorRequestHandler=(error,_req,res,_next)=>{res.status(error.status??500).json({statusCode:error.status??500});};app.use(errors);
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));
 try{
  const address=server.address();assert(address&&typeof address==='object');const origin='http://127.0.0.1:'+address.port,route='/api/gateway-proxy/content/story-director/stories/story/production/direction/refine',body=JSON.stringify({directionId:'direction',expectedDirectionHash:'a'.repeat(64),planningRequestId:'retained',document:{directorEdits:Array.from({length:60},(_,index)=>({id:index,before:'Original '.repeat(100),after:'Refined '.repeat(120)})),narrative:{treatment:'Complete plan '.repeat(2000)}}});
  assert(Buffer.byteLength(body)>100*1024);const accepted=await fetch(origin+route,{method:'POST',headers:{'content-type':'application/json'},body});assert.equal(accepted.status,200);assert.equal((await accepted.json()).hash,createHash('sha256').update(body).digest('hex'));assert.equal(calls,1);
  const rejected=await fetch(origin+route,{method:'POST',headers:{'content-type':'application/json','x-correlation-id':'fixture-trace'},body:JSON.stringify({text:'x'.repeat(1024*1024)})});assert.equal(rejected.status,413);assert.deepEqual(await rejected.json(),{statusCode:413,code:'STORY_DIRECTOR_PAYLOAD_TOO_LARGE',message:'This story update exceeds the 1 MB request limit. Your saved story is unchanged.',correlationId:'fixture-trace'});assert.equal(calls,1);
  const unrelated=await fetch(origin+'/unrelated',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'x'.repeat(120*1024)})});assert.equal(unrelated.status,413);
  const malformed=await fetch(origin+route,{method:'POST',headers:{'content-type':'application/json'},body:'{invalid'});assert.equal(malformed.status,400);assert.equal(calls,1);
 }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
