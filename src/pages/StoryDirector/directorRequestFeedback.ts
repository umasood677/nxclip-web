export function directorFailureMessage(error:unknown,fallback:string):string{
 if(error instanceof Error&&error.message)return error.message;
 if(error&&typeof error==='object'&&'message' in error){const value=error.message;if(typeof value==='string')return value;if(Array.isArray(value)&&value.every(item=>typeof item==='string'))return value.join(' ');}
 return fallback;
}
export function directorRequestSettled(status:{status:string;requiresReview?:boolean;result?:unknown}){
 return !!status.result||!!status.requiresReview||['failed','completed','succeeded','cancelled','not-submitted'].includes(status.status);
}
