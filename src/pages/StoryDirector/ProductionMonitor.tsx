import {ArrowRight,Camera,Check,Film,MonitorPlay} from 'lucide-react';
import type {productionProgress} from './productionProgress';

type Progress=ReturnType<typeof productionProgress>;
export function ProductionProgressStrip({progress}:{progress:Progress}){
 return <div className="pw-production-progress" aria-label="Animation production progress">
  <span data-done={progress.source.length===progress.total}><Camera size={12}/><span>Sources</span><b>{progress.source.length}/{progress.total}</b></span><ArrowRight size={11}/>
  <span data-done={progress.animated.length===progress.total}><Film size={12}/><span>Animated</span><b>{progress.animated.length}/{progress.total}</b></span><ArrowRight size={11}/>
  <span data-done={progress.approved.length===progress.total}><Check size={12}/><span>Approved</span><b>{progress.approved.length}/{progress.total}</b></span>
 </div>;
}

export function ProductionMonitorBar({mode,onMode,hasAnimation,scene,shot}:{mode:'source'|'animation';onMode:(mode:'source'|'animation')=>void;hasAnimation:boolean;scene:number;shot:number}){
 const current=hasAnimation?mode:'source';
 return <header className="pw-monitor-bar"><span className="pw-monitor-title"><MonitorPlay size={13}/>Animation monitor <small>Scene {scene} &middot; Shot {shot}</small></span>
  <div className="pw-monitor-views" role="group" aria-label="Production preview comparison">
   <button type="button" aria-pressed={current==='source'} onClick={()=>onMode('source')}><Camera size={12}/>Source</button>
   <button type="button" disabled={!hasAnimation} aria-pressed={current==='animation'} onClick={()=>onMode('animation')} title={hasAnimation?'Review the saved animation':'Generate this shot’s animation to preview it here'}><Film size={12}/>Animation</button>
  </div>
 </header>;
}

export function ProductionQueue({progress,onSelect}:{progress:Progress;onSelect:(ids:string[])=>void}){
 return <div className="pw-production-queue" aria-label="Animation review queue"><span>Shot queue</span>
  <button type="button" disabled={!progress.waiting.length} onClick={()=>onSelect(progress.waiting)}><i className="pw-queue-dot"/>To animate <b>{progress.waiting.length}</b></button>
  {!!progress.active.length&&<button type="button" onClick={()=>onSelect(progress.active)}><i className="pw-queue-dot is-active"/>Check requests <b>{progress.active.length}</b></button>}
  <button type="button" disabled={!progress.review.length} onClick={()=>onSelect(progress.review)}><i className="pw-queue-dot is-review"/>To review <b>{progress.review.length}</b></button>
  <button type="button" disabled={!progress.approved.length} onClick={()=>onSelect(progress.approved)}><i className="pw-queue-dot is-approved"/>Approved <b>{progress.approved.length}</b></button>
 </div>;
}
