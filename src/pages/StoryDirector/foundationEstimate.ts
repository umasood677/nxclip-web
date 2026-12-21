import {foundationRecoveryGate} from './foundationRecovery';

/** Queue an explicit estimate behind an existing check; never silently drop the click. */
export async function waitForFoundationEstimate<T>(key:string,request:()=>Promise<T>,signal:AbortSignal,onWait:(delay:number)=>void,gate=foundationRecoveryGate,wait:(delay:number,signal:AbortSignal)=>Promise<void>=waitForTurn){
 for(let attempts=0;attempts<24;attempts++){
  if(signal.aborted)throw Error('Estimate cancelled. No artwork was generated.');
  const result=await gate.run(key,request,{manual:true});
  if('value' in result)return result.value;
  onWait(result.wait);await wait(result.wait,signal);
 }
 throw Error('A saved reference check is still running. No new estimate or generation was submitted. Check its progress before trying again.');
}
function waitForTurn(delay:number,signal:AbortSignal){
 return new Promise<void>((resolve,reject)=>{
  if(signal.aborted){reject(Error('Estimate cancelled. No artwork was generated.'));return;}
  const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(Error('Estimate cancelled. No artwork was generated.'));};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},Math.min(60000,delay));signal.addEventListener('abort',abort,{once:true});
 });
}
/** Quotes are provider-free. Abort observation instead of leaving cost approval spinning. */
export async function foundationEstimate<T>(request:(signal:AbortSignal)=>Promise<T>,controller:AbortController,timeoutMs=30000):Promise<T>{
 if(controller.signal.aborted)throw Error('Estimate cancelled. No artwork was generated.');
 let timer:ReturnType<typeof setTimeout>|undefined;
 let abort=()=>{};
 try{return await Promise.race([request(controller.signal),new Promise<never>((_resolve,reject)=>{
  abort=()=>reject(Error('Estimate cancelled. No artwork was generated.'));
  if(controller.signal.aborted){abort();return;}
  controller.signal.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{reject(Error('The reference estimate took too long. Your saved artwork is unchanged. Check the reference selection before requesting another estimate.'));controller.abort();},timeoutMs);
 })]);}finally{clearTimeout(timer);controller.signal.removeEventListener('abort',abort);}
}
