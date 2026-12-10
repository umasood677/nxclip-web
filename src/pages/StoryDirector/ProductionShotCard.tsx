import {Check,Clapperboard,Film,MoreHorizontal,Play,RefreshCw,Sparkles} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {MasterStoryDraft,PlanningShot} from '@/lib/storyCore/contracts/planning';
import type {StoryProducedShot} from '@/lib/storyCore/contracts/production';
import {formatStoryClock,formatStoryDuration} from '@/lib/storyCore/contracts/timing';
import {AnimationBakingProgress,type AnimationProgressDisplay} from './AnimationBakingProgress';
import {ANIMATION_METHODS,type AnimationMethod} from './AnimationMethodReview';
import {productionMethodLabel,productionShotPresentation,recommendedAnimationMethod} from './productionShotPresentation';
import {StoryboardArtwork} from './StoryboardArtwork';

type Props={direction:MasterStoryDraft;shot:PlanningShot;row?:StoryProducedShot;index:number;startFrame:number;durationFrames:number;active:boolean;checked:boolean;busy:boolean;generationBlocked:boolean;method:AnimationMethod;progress?:AnimationProgressDisplay;onSelect:()=>void;onCheck:()=>void;onMethod:(method:AnimationMethod)=>void;onGenerate:()=>void;onApprove:()=>void;onPreview:()=>void;onSource:()=>void;onRefine:()=>void;onRecover:()=>void;onFootage:()=>void};
export function ProductionShotCard(p:Props){
 const {direction,shot,row}=p,state=productionShotPresentation(row,p.progress),rate=direction.timeline.output.frameRate,recommendation=recommendedAnimationMethod(shot);
 const unresolved=!!row?.animationRequest&&row.animationRequest.status!=='completed';
 return <article className={'pw-shot'+(p.active?' is-active':'')+(p.checked?' is-checked':'')} data-state={state.state} data-shot-id={shot.id}>
  <div className="pw-shot-picture" style={{aspectRatio:direction.timeline.output.aspectRatio.replace(':','/')}}>
   <button type="button" className="pw-shot-art-button" aria-label={(row?.animation?'Preview animation: ':'Inspect shot: ')+shot.title} onClick={row?.animation?p.onPreview:p.onSelect}>
    {row?.visual?<StoryboardArtwork id={row.visual.id} assetKey={[row.visual.id,row.visual.version,row.visual.contentHash].join(':')} title={shot.title} interactive={false}/>:<Clapperboard size={22}/>}
    {row?.animation&&<span className="pw-thumbnail-play"><Play size={18}/><span className="sr-only">Play saved animation</span></span>}
   </button>
   <span className="pw-shot-number">{String(p.index+1).padStart(2,'0')}</span>
   <label className="pw-shot-check"><input type="checkbox" aria-label={'Select production shot '+shot.title} checked={p.checked} onChange={p.onCheck}/></label>
   {state.state==='generating'&&<span className="pw-shot-processing" aria-label="Animation processing"/>}
  </div>
  <div className="pw-shot-body">
   <button type="button" className="pw-shot-title" onClick={p.onSelect}>{shot.title}</button>
   <div className="pw-shot-time"><b>{formatStoryDuration(p.durationFrames,rate)}</b><small>{formatStoryClock(p.startFrame,rate)} – {formatStoryClock(p.startFrame+p.durationFrames,rate)}</small></div>
   <span className="pw-shot-status" role="status" data-state={state.state}>{state.state==='approved'&&<Check size={11}/>} {state.label}</span>
   {p.progress&&unresolved&&<AnimationBakingProgress compact value={p.progress}/>}
   {(state.state==='failed'||state.state==='reconcile')&&<small className="pw-shot-recovery">Check the saved result before retrying. Original artwork is kept.</small>}
   {!unresolved&&!row?.animation?<label className="pw-shot-method"><span className="sr-only">Animation method for {shot.title}</span><select aria-label={'Animation method for '+shot.title} value={p.method} disabled={p.busy} onChange={e=>p.onMethod(e.target.value as AnimationMethod)}>{ANIMATION_METHODS.map(option=><option key={option.id} value={option.id}>{productionMethodLabel(option.id)}</option>)}</select></label>:<small className="pw-shot-method-label">{productionMethodLabel(row?.method??p.method)}</small>}
   {!row?.animation&&!unresolved&&recommendation.method!==p.method&&<small className="pw-method-suggestion" title={recommendation.reason}>Suggested: {productionMethodLabel(recommendation.method)}</small>}
   <div className="pw-shot-actions">
    {unresolved?<Button size="sm" variant="outline" disabled={p.busy} onClick={p.onRecover}><RefreshCw size={12}/><span>Check request</span></Button>:state.canApprove?<Button size="sm" className="pw-gold" disabled={p.busy} onClick={p.onApprove}><Check size={12}/><span>Approve animation</span></Button>:row?.animation?<Button size="sm" className="pw-neutral" onClick={p.onPreview}><Play size={12}/><span>Preview animation</span></Button>:<Button size="sm" className="pw-gold" disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><Film size={12}/><span>Animate</span></Button>}
    <details className="pw-shot-more"><summary aria-label={'More actions for '+shot.title}><MoreHorizontal size={15}/></summary><div>
     {row?.animation&&<Button size="sm" variant="ghost" onClick={p.onPreview}><Play size={12}/>Preview animation</Button>}
     {row?.visual&&<Button size="sm" variant="ghost" onClick={p.onSource}>Preview storyboard visual</Button>}
     <Button size="sm" variant="ghost" className="pw-ai-action" disabled={p.busy} onClick={p.onRefine}><Sparkles size={12}/>Refine motion</Button>
     {row?.animation&&!unresolved&&<><label>Next animation method<select aria-label={'Regeneration method for '+shot.title} value={p.method} disabled={p.busy} onChange={e=>p.onMethod(e.target.value as AnimationMethod)}>{ANIMATION_METHODS.map(option=><option key={option.id} value={option.id}>{productionMethodLabel(option.id)}</option>)}</select></label><Button size="sm" variant="ghost" disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><RefreshCw size={12}/>Regenerate</Button></>}
     <Button size="sm" variant="ghost" disabled={p.busy||unresolved} onClick={p.onFootage}>Use existing clip</Button>
    </div></details>
   </div>
   <div className="pw-shot-secondary">{state.state==='review'&&<Button size="sm" variant="ghost" onClick={p.onPreview}><Play size={11}/>Preview</Button>}{row?.animation&&!unresolved?<Button size="sm" variant="ghost" disabled={p.busy||p.generationBlocked||!state.canGenerate} onClick={p.onGenerate}><RefreshCw size={11}/>Regenerate</Button>:<Button size="sm" variant="ghost" className="pw-ai-action" disabled={p.busy} onClick={p.onRefine}><Sparkles size={11}/>Refine</Button>}</div>
  </div>
 </article>;
}
