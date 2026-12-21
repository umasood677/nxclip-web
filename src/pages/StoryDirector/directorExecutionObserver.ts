type Identity={projectId:string;requestId:string;action:string};
type Observation={status:string;requiresReview?:boolean;result?:unknown;execution?:{phase:string}};
type Runtime={read:(request:Identity,signal:AbortSignal)=>Promise<Observation>;schedule:(callback:()=>void,delay:number)=>()=>void;hidden:()=>boolean};
const labels:Record<string,string>={'analyzing-references':'Analyzing reference images',developing:'Developing story',validating:'Validating story structure',repair:'Refining the suggested changes',finalizing:'Finalizing creative directions'};
const terminal=new Set(['completed','succeeded','failed','cancelled','canceled','not-submitted']);

/** Read-only observation. Shared subscribers never submit, recover or retry paid execution. */
export function createDirectorExecutionObserver(runtime:Runtime){
 const active=new Map<string,{listeners:Set<(label:string,phase?:string)=>void>;stop:()=>void}>();
 return (request:Identity,onPhase:(label:string,phase?:string)=>void)=>{
  const key=request.projectId+':'+request.requestId;
  let entry=active.get(key);
  if(!entry){
   const listeners=new Set<(label:string,phase?:string)=>void>();
   const controller=new AbortController();
   let stopped=false,cancelTimer=()=>{},failures=0,polls=0;
   const stop=()=>{if(stopped)return;stopped=true;cancelTimer();controller.abort();active.delete(key);};
   const next=(delay:number)=>{if(!stopped)cancelTimer=runtime.schedule(()=>void poll(),delay);};
   const poll=async()=>{
    if(stopped)return;
    if(runtime.hidden()){next(10000);return;}
    let delay=5000;
    try{
     const result=await runtime.read(request,controller.signal);
     if(stopped)return;
     if(terminal.has(result.status)||result.requiresReview||result.result){stop();return;}
     failures=0;
     const phase=result.execution?.phase,label=phase&&labels[phase];
     if(label)for(const listener of listeners)listener(phase==='developing'&&request.action==='directions'?'Developing three creative treatments':request.action==='refine'&&phase==='developing'?'Refining the selected content':label,phase);
    }catch(error){
     if(stopped)return;
     const status=typeof error==='object'&&error!==null&&'statusCode' in error?Number(error.statusCode):undefined;
     if(status===401||status===403||status===404){stop();return;}
     failures++;
     delay=status===429?60000:Math.min(60000,10000*2**Math.min(failures-1,3));
    }
    // Observation is auxiliary; never keep an abandoned page polling indefinitely.
    if(++polls>=120){stop();return;}
    next(delay);
   };
   entry={listeners,stop};active.set(key,entry);next(5000);
  }
  const subscription=entry;subscription.listeners.add(onPhase);
  return ()=>{subscription.listeners.delete(onPhase);if(!subscription.listeners.size)subscription.stop();};
 };
}
