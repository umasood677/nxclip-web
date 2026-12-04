import {json,type ErrorRequestHandler,type RequestHandler} from 'express';

/** Story snapshots include bounded review history; match the existing gateway envelope. */
export function storyDirectorBody():[RequestHandler,ErrorRequestHandler]{
 const oversized:ErrorRequestHandler=(error,req,res,next)=>{
  if(error?.type!=='entity.too.large'){next(error);return;}
  res.status(413).json({statusCode:413,code:'STORY_DIRECTOR_PAYLOAD_TOO_LARGE',message:'This story update exceeds the 1 MB request limit. Your saved story is unchanged.',...(typeof req.headers['x-correlation-id']==='string'?{correlationId:req.headers['x-correlation-id']}: {})});
 };
 return [json({limit:'1mb'}),oversized];
}
