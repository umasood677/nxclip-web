import {ShotVoiceIndicator} from './ShotVoiceIndicator';
import {LoaderCircle,Check,Clapperboard,Film,MoreHorizontal,Play,RefreshCw,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import type {MasterStoryDraft,PlanningShot} from '@/lib/storyCore/contracts/planning';
import type {StoryProducedShot} from '@/lib/storyCore/contracts/production';
import {formatStoryClock,formatStoryDuration} from '@/lib/storyCore/contracts/timing';
import {AnimationBakingProgress,type AnimationProgressDisplay} from './AnimationBakingProgress';
import type {AnimationMethod} from './AnimationMethodReview';
import {productionMethodLabel,productionShotPresentation,recommendedAnimationMethod} from './productionShotPresentation';
import {StoryboardArtwork} from './StoryboardArtwork';

type Props={direction:MasterStoryDraft;shot:PlanningShot;row?:StoryProducedShot;index:number;startFrame:number;durationFrames:number;active:boolean;checked:boolean;voiceReady?:boolean;voiceMuted?:boolean;busy:boolean;decision?:'approve'|'unapprove';generationBlocked:boolean;method:AnimationMethod;progress?:AnimationProgressDisplay;onSelect:()=>void;onCheck:()=>void;onGenerate:()=>void;onApprove:()=>void;onUnapprove?:()=>void;onPreview:()=>void;onSource:()=>void;onRefine:()=>void;onRecover:()=>void;onFootage:()=>void};
export function ProductionShotCard(p:Props){
 const {direction,shot,row}=p,state=productionShotPresentation(row,p.progress),rate=direction.timeline.output.frameRate,recommendation=recommendedAnimationMethod(shot);
 const unresolved=!!row?.animationRequest&&row.animationRequest.status!=='completed'&&!row.animationRequest.notSubmitted;
 return <article className={'pw-shot'+(p.active?' is-active':'')+(p.checked?' is-checked':'')} data-state={state.state} data-shot-id={shot.id}>
  <div className="pw-shot-picture" style={{aspectRatio:direction.timeline.output.aspectRatio.replace(':','/')}}>
   {row?.visual&&<StoryboardArtwork key={[row.visual.id,row.visual.version,row.visual.contentHash].join(':')} id={row.visual.id} assetKey={[row.visual.id,row.visual.version,row.visual.contentHash].join(':')} title={shot.title}/>}
   <button type="button" className="pw-shot-art-button" aria-label={(row?.animation?'Preview animation: ':'Inspect shot: ')+shot.title} onClick={row?.animation?p.onPreview:p.onSelect}>
    {!row?.visual&&<Clapperboard size={22}/>}
    {row?.animation&&<span className="pw-thumbnail-play"><Play size={18}/><span className="sr-only">Play saved animation</span></span>}
   </button>
   <span className="pw-shot-number">{String(p.index+1).padStart(2,'0')}</span>
   <label className="pw-shot-check"><input type="checkbox" aria-label={'Select production shot '+shot.title} checked={p.checked} onChange={p.onCheck}/></label>
   {p.voiceReady&&<ShotVoiceIndicator muted={p.voiceMuted}/>}
   {state.state==='generating'&&<span className="pw-shot-processing" aria-label="Animation processing"/>}
  </div>
  <div className="pw-shot-body">
   <button type="button" className="pw-shot-title" onClick={p.onSelect}>{shot.title}</button>
   <div className="pw-shot-time"><b>{formatStoryDuration(p.durationFrames,rate)}</b><small>{formatStoryClock(p.startFrame,rate)} – {formatStoryClock(p.startFrame+p.durationFrames,rate)}</small></div>
   <span className="pw-shot-status" role="status" data-state={state.state}>{state.state==='approved'&&<Check size={11}/>} {state.label}</span>
   {p.progress&&unresolved&&<AnimationBakingProgress compact value={p.progress}/>}
   {(state.state==='failed'||state.state==='reconcile')&&<small className="pw-shot-recovery">Check the saved result before retrying. Original artwork is kept.</small>}
   <small className="pw-shot-method-label">{row?.animation?productionMethodLabel(row.method):!unresolved?`Suggested · ${productionMethodLabel(recommendation.method)}`:''}</small>
   <div className="pw-shot-actions">
    {unresolved?<Button size="sm" variant="outline" disabled={p.busy} onClick={p.onRecover}><RefreshCw size={12}/><span>Check request</span></Button>:p.decision?<Button size="sm" className="pw-gold pw-approving" disabled aria-busy="true"><LoaderCircle size={12} className="animate-spin motion-reduce:animate-none"/><span>{p.decision==='approve'?'Approving…':'Undoing…'}</span></Button>:state.canApprove?<Button size="sm" className="pw-gold" disabled={p.busy} onClick={p.onApprove}><Check size={12}/><span>Approve</span></Button>:row?.animation?<Button size="sm" className="pw-neutral" onClick={p.onPreview}><Play size={12}/><span>Preview</span></Button>:<Button size="sm" className="pw-gold" disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><Film size={12}/><span>Animate</span></Button>}
    <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="pw-shot-more-trigger" aria-label={'More actions for '+shot.title}><MoreHorizontal size={15}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" side="top" sideOffset={5} className="pw-shot-more-menu">
     {row?.animation&&<DropdownMenuItem onClick={p.onPreview}><Play size={12}/>Preview</DropdownMenuItem>}
     {row?.animationApproval&&p.onUnapprove&&<DropdownMenuItem disabled={p.busy||unresolved} onClick={p.onUnapprove}>Unapprove</DropdownMenuItem>}
     {row?.visual&&<DropdownMenuItem onClick={p.onSource}>Preview storyboard visual</DropdownMenuItem>}
     <DropdownMenuItem className="pw-ai-action" disabled={p.busy} onClick={p.onRefine}><Sparkles size={12}/>Refine motion</DropdownMenuItem>
     {row?.animation&&!unresolved&&<DropdownMenuItem disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><RefreshCw size={12}/>Regenerate</DropdownMenuItem>}
     <DropdownMenuItem disabled={p.busy||unresolved} onClick={p.onFootage}>Use existing clip</DropdownMenuItem>
    </DropdownMenuContent></DropdownMenu>
   </div>
   <div className="pw-shot-secondary">{state.state==='review'&&<Button size="sm" variant="ghost" onClick={p.onPreview}><Play size={11}/>Preview</Button>}{row?.animation&&!unresolved?<Button size="sm" variant="ghost" disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><RefreshCw size={11}/>Regenerate</Button>:<Button size="sm" variant="ghost" className="pw-ai-action" disabled={p.busy} onClick={p.onRefine}><Sparkles size={11}/>Refine</Button>}</div>
  </div>
 </article>;
}
