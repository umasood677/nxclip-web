import {RotateCw} from 'lucide-react';
import {AIProcessingIndicator} from '@/components/ai/AIProcessing';
import {StoryEngineNotice,storyNoticeTone} from './StoryEngineNotice';
import {Button} from '@/components/ui/button';

export function StoryRefinementFeedback({phase,phaseLabel,context,message,ready=false,onCheck,busy}:{phase:'quote'|'execute'|'check'|null;phaseLabel?:string;context:string;message:string;ready?:boolean;onCheck?:()=>void;busy:boolean}){
 return <>{phase&&<AIProcessingIndicator label={phase==='quote'?'Preparing refinement estimate':phase==='check'?'Checking saved refinement':phaseLabel||'Refining your story'} context={context}/>}
  {message&&<StoryEngineNotice tone={storyNoticeTone(message,ready?'info':'warning')}>{message}</StoryEngineNotice>}
  {onCheck&&<Button variant="ghost" className="dc-check-request" disabled={busy} onClick={onCheck}><RotateCw size={13}/>Check saved request</Button>}
 </>;
}
