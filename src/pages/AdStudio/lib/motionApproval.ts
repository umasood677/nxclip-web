interface MotionApprovalState {currentVersion:number;status:string}
interface MotionApprovalApi {
  getAnimated(id:string):Promise<MotionApprovalState>;
  updateAnimated(id:string,body:{expectedVersion:number;status:'ready'}):Promise<MotionApprovalState>;
}
/** Approve the displayed saved revision, never flush edits and approve a different revision implicitly. */
export async function approveSavedMotionVersion(api:MotionApprovalApi,id:string,version:number):Promise<MotionApprovalState> {
  const saved=await api.getAnimated(id);
  if(saved.currentVersion!==version)throw new Error('Motion version changed. Reload and review the saved revision before approving.');
  return api.updateAnimated(id,{expectedVersion:version,status:'ready'});
}
