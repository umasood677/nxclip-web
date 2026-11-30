export function validVideoWorkspaceIntent(value:string|null):value is string{return !!value&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);}
/** The URL is the recovery handle. Accepted inputs are frozen server-side;
 * changing an accepted method requires a deliberate new creation workspace. */
export function videoWorkspaceRequestId(intent:string):string{
  if(!validVideoWorkspaceIntent(intent))throw new Error('Reopen this creation workspace before generating.');
  return intent;
}
