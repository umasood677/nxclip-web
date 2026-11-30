import {transitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import {clipTransitionPlan,type ClipJoin,type ClipJoinSource} from '@/lib/storyCore/contracts/clip-transitions';
export interface PreviewSequenceSource extends ClipJoinSource {contentId:string;instanceId?:string}
export interface SequenceVideo {currentTime:number;readyState:number;playbackRate:number;play:()=>Promise<void>;pause:()=>void}
export function createSequencePreview(callbacks:{now?:()=>number;switchEveryInstance?:boolean;video:()=>SequenceVideo|null;source:(id:string)=>SequenceVideo|void;clock:(ms:number)=>void;playing:(value:boolean)=>void;error:(message:string)=>void}) {
  let plan:ReturnType<typeof clipTransitionPlan<PreviewSequenceSource>>|null=null;
  let index=-1,position=0,speed=1,wanted=false,pending=false;
  const now=callbacks.now??(()=>performance.now());
  let leadAnchor:{position:number;time:number}|null=null;
  const start=(i:number)=>i?plan!.joins[i-1].offsetFrame*1000/plan!.fps:0;
  const switchStart=(i:number)=>i?plan!.joins[i-1].transitionStartFrame*1000/plan!.fps:0;
  const duration=()=>plan?plan.durationFrames*1000/plan.fps:0;
  const play=()=>{const video=callbacks.video();if(!video||pending||video.readyState<1)return;if(position<start(index)){video.pause();if(wanted&&!leadAnchor)leadAnchor={position,time:now()};return;}leadAnchor=null;video.playbackRate=speed;const startedIndex=index;void video.play().catch(error=>{if(index!==startedIndex||callbacks.video()!==video||pending||error?.name==='AbortError')return;wanted=false;callbacks.playing(false);callbacks.error('The next clip could not play. Try Play again.');});};
  const seek=(ms:number)=>{
    if(!plan?.sources.length)return;
    leadAnchor=null;
    position=Math.max(0,Math.min(duration(),Number.isFinite(ms)?ms:0));callbacks.clock(position);
    let next=0;for(let i=1;i<plan.sources.length;i++)if(position>=switchStart(i))next=i;
    const previousIndex=index,previous=plan.sources[index],source=plan.sources[next];index=next;
    const video=callbacks.video();
    if(!previous||previous.contentId!==source.contentId||(callbacks.switchEveryInstance&&previousIndex!==next)){pending=true;const prepared=callbacks.source(source.contentId);if(prepared&&prepared.readyState>=2)metadata(prepared);return;}
    if(video&&!pending&&video.readyState>=1)metadata(video);
  };
  const pause=()=>{leadAnchor=null;wanted=false;callbacks.playing(false);callbacks.video()?.pause();};
  const metadata=(video:SequenceVideo)=>{if(video!==callbacks.video()||!plan||index<0)return;const source=plan.sources[index];pending=false;video.playbackRate=speed;const target=Math.max(source.inMs/1000,Math.min(source.outMs/1000-0.001,(source.inMs+position-start(index))/1000));if(Math.abs(video.currentTime-target)>.001)video.currentTime=target;if(wanted)play();};
  return {
    configure(sources:PreviewSequenceSource[],joins:ClipJoin[],rate:number){pause();plan=clipTransitionPlan(sources,joins);speed=rate;index=-1;pending=false;seek(0);},
    seek,pause,
    toggle(){if(wanted){pause();return;}wanted=true;callbacks.playing(true);if(position>=duration()-1000/60)seek(0);play();},
    metadata,
    tick(video:SequenceVideo){
      if(video!==callbacks.video()||!plan||index<0||pending)return;
      if(leadAnchor&&wanted){position=Math.min(start(index),leadAnchor.position+(now()-leadAnchor.time)*speed);callbacks.clock(position);if(position>=start(index)){leadAnchor=null;play();}return;}
      const source=plan.sources[index];
      const time=start(index)+Math.max(0,video.currentTime*1000-source.inMs);
      if(wanted&&index<plan.sources.length-1&&time>=switchStart(index+1)-1){seek(time);return;}
      if(wanted&&time>=duration()-1){seek(0);return;}
      position=Math.min(duration(),time);callbacks.clock(position);
    },
    ended(){if(!wanted||!plan||pending||index<0)return;const video=callbacks.video();if(video&&video.currentTime*1000<plan.sources[index].outMs-1000/plan.fps)return;seek(index<plan.sources.length-1?start(index+1):0);},
    fail(){pause();callbacks.error('A clip in this sequence could not load. Reload the project to retry playback.');},
    playing:()=>wanted,
    position:()=>position,
    duration,
    activeIndex:()=>index,
    transition:()=>{const join=plan&&index>0?plan.joins[index-1]:undefined;return join?{...transitionOptions(join),type:join.type,boundaryMs:start(index),preserveDuration:join.preserveDuration,progress:join.durationFrames?Math.max(0,Math.min(1,(position-switchStart(index))*plan!.fps/1000/join.durationFrames)):1}:null;},
    loading:()=>pending,
  };
}
