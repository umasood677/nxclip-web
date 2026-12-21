type Lane={active:boolean;after:number;failures:number};
/** Shared across mounted inspectors: only one recovery/batch request per story at a time. */
export function createFoundationRecoveryGate(now:()=>number=Date.now){
 const lanes=new Map<string,Lane>();
 return {async run<T>(key:string,action:()=>Promise<T>,options?:{manual?:boolean}):Promise<{value:T}|{wait:number}>{
  let lane=lanes.get(key);if(!lane){lane={active:false,after:0,failures:0};lanes.set(key,lane);}
  // An explicit owner action need not wait behind a successful background-read cooldown.
  // In-flight calls and error/429 cooldowns remain protected for every caller.
  if(lane.active||lane.after>now()&&(!options?.manual||lane.failures>0))return {wait:Math.max(5000,lane.after-now())};
  lane.active=true;
  try{const value=await action();lane.failures=0;lane.after=now()+5000;return {value};}
  catch(error){lane.failures++;const status=typeof error==='object'&&error!==null&&'statusCode' in error?Number(error.statusCode):0;
   lane.after=now()+(status===429?60000:Math.min(60000,10000*2**Math.min(lane.failures-1,3)));throw error;
  }finally{lane.active=false;}
 }};
}
export const foundationRecoveryGate=createFoundationRecoveryGate();
export function canAutomaticallyRecoverFoundation(status:string,attempts:number){return status!=='completed'&&attempts<(status==='review-required'?4:12);}
export function foundationRecoveryMessage(error:unknown){
 if(error&&typeof error==='object'&&'message' in error){const value=error.message;return Array.isArray(value)?value.join(' '):String(value);}
 return error instanceof Error?error.message:'This action could not finish. Your saved artwork is kept.';
}

/** Background checks should not leave a permanent warning after a successful read. */
export function foundationObservationWarning(status:number,failures:number,hasActiveRequest:boolean){
 if(!hasActiveRequest||failures<2)return '';
 return status===429?'Reference status checks are temporarily paused. Check AI Activity for the active request.':'The active reference status could not be confirmed. Check AI Activity; saved artwork is retained.';
}
