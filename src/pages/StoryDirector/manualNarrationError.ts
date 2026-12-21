/** API errors may be plain response objects rather than Error instances. */
export function manualNarrationSaveError(reason:unknown):string {
 const message=reason&&typeof reason==='object'&&'message' in reason?reason.message:undefined;
 if(typeof message==='string'&&message.trim())return message;
 if(Array.isArray(message)&&message.every(value=>typeof value==='string')&&message.length)return message.join(' ');
 return 'Narration could not save. Your wording is kept here.';
}
