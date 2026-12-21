/** An uncertain paid execution must never be replayed against another environment. */
export function isStoryDirectorExecution(method:string,path:string):boolean{
 const normalized='/'+path.split('?')[0].replace(/^\/+/, '');
 return method.toUpperCase()==='POST'&&(
  /^\/content\/story-director\/execute\/?$/.test(normalized)||
  /^\/content\/story-director\/stories\/[^/]+\/production(?:\/|$)/.test(normalized)
 );
}
