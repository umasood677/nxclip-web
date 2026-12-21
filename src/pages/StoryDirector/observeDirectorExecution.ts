import {contentApi} from '@/services/apiClient';
import type {StoryDirectorRequest} from '@/lib/storyCore/contracts/director';
import {createDirectorExecutionObserver} from './directorExecutionObserver';
const observe=createDirectorExecutionObserver({
 read:(request,signal)=>contentApi.storyDirector.status({projectId:request.projectId,requestId:request.requestId,observeOnly:true},signal),
 schedule:(callback,delay)=>{const timer=setTimeout(callback,delay);return()=>clearTimeout(timer);},
 hidden:()=>typeof document!=='undefined'&&document.hidden,
});
/** Observation cannot fence, submit or retry a provider request. */
export function observeDirectorExecution(request:StoryDirectorRequest,onPhase:(label:string,phase?:string)=>void){
 return observe(request,onPhase);
}
