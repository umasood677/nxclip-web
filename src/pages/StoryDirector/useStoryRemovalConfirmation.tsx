import './storyRemovalConfirmation.css';
import {useRef,useState} from 'react';
import {LoaderCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {StoryEngineNotice} from './StoryEngineNotice';

type Removal={title:string;description:string;action?:string;run:()=>void|Promise<void>};
/** No mutation runs until explicit confirmation. Cancel, Escape and outside dismissal keep data. */
export function useStoryRemovalConfirmation(){
 const [pending,setPending]=useState<Removal>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),locked=useRef(false);
 const request=(value:Removal)=>{if(locked.current)return;setError('');setPending(value);};
 const confirm=async()=>{if(!pending||locked.current)return;locked.current=true;setBusy(true);try{await pending.run();setPending(undefined);}catch(reason){setError(reason instanceof Error?reason.message:'The item could not be removed. Please try again.');}finally{locked.current=false;setBusy(false);}};
 const dialog=<Dialog open={!!pending} onOpenChange={open=>{if(!open&&!busy)setPending(undefined);}}><DialogContent className="se-removal-confirmation"><DialogTitle>{pending?.title}</DialogTitle><DialogDescription>{pending?.description}</DialogDescription>{error&&<StoryEngineNotice>{error}</StoryEngineNotice>}<div className="se-removal-actions"><Button variant="outline" disabled={busy} onClick={()=>setPending(undefined)}>Cancel</Button><Button variant="destructive" disabled={busy} aria-busy={busy} onClick={()=>void confirm()}>{busy&&<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>}{busy?'Removing…':pending?.action??'Remove'}</Button></div></DialogContent></Dialog>;
 return {request,dialog};
}
