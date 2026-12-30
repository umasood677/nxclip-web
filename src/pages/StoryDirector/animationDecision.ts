import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';

type Operation='approve'|'unapprove';
type Pending=ReadonlyMap<string,Operation>;
type Writes={current:Promise<void>};

export function animationDecisionKey(directionId:string,shotId:string){
 return directionId+'/'+shotId;
}

/** Changes to separate shots still share one optimistic workspace version. */
export function queueAnimationDecision(
 writes:Writes,inFlight:Map<string,Operation>,notify:(pending:Pending)=>void,
 reviewed:StoryProductionWorkspace,current:()=>StoryProductionWorkspace|null,
 directionId:string,shotId:string,operation:Operation,
 save:(version:number)=>Promise<StoryProductionWorkspace>,accept:(board:StoryProductionWorkspace)=>void
):Promise<boolean>{
 const key=animationDecisionKey(directionId,shotId);
 if(inFlight.has(key))return Promise.resolve(false);
 const find=(board:StoryProductionWorkspace)=>board.shots.find(row=>row.directionId===directionId&&row.shotId===shotId);
 const original=find(reviewed);
 inFlight.set(key,operation);
 notify(new Map(inFlight));
 const request=writes.current.then(async()=>{
  const board=current();
  const row=board&&find(board);
  if(!board||board.id!==reviewed.id||!original?.animation||!row?.animation||
    row.animation.id!==original.animation.id||row.animation.version!==original.animation.version||
    row.animation.contentHash!==original.animation.contentHash||
    row.animationApproval?.approvalId!==original.animationApproval?.approvalId||
    (row.animationRequest&&row.animationRequest.status!=='completed'&&!row.animationRequest.notSubmitted)){
   throw Error('This shot changed. Review its animation again.');
  }
  if(!!row.animationApproval===(operation==='approve'))return;
  accept(await save(board.version));
 });
 writes.current=request.catch(()=>{});
 return request.then(()=>true).finally(()=>{
  inFlight.delete(key);
  notify(new Map(inFlight));
 });
}
