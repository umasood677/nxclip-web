/** These commands recover exact retained identities; they never create fresh authorization. */
export function bypassProductionCircuitBreaker(action:string){
 return ['animation/recover','visual/recover','visual/request-status','visual/batch/resume'].includes(action);
}
