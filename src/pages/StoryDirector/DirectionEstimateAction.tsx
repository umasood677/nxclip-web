import {LoaderCircle} from 'lucide-react';
import {AIProcessingIndicator} from '@/components/ai/AIProcessing';
import {Button} from '@/components/ui/button';
import {StoryEngineNotice} from './StoryEngineNotice';
export function DirectionEstimateAction({busy,disabled,notice,onEstimate}:{busy:boolean;disabled:boolean;notice:string;onEstimate:()=>void}){
 return <>{busy?<AIProcessingIndicator label="Preparing your estimate" context="Creative Directions"/>:notice?<StoryEngineNotice>{notice}</StoryEngineNotice>:<p>Get the total estimate before authorizing generation.</p>}<Button aria-busy={busy} disabled={busy||disabled} onClick={onEstimate}>{busy&&<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>}{busy?'Preparing estimate...':'Get estimate'}</Button></>;
}
