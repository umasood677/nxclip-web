import type {CSSProperties} from 'react';
import {Sparkles} from 'lucide-react';
import {Progress} from '@/components/ui/progress';
import {Skeleton} from '@/components/ui/skeleton';
/** One structured response creates the three directions together. Progress is workflow-wide. */
export function DirectionGenerationCards({progress}:{progress:number}){
 const value=Math.max(0,Math.min(100,progress));
 return <><div className="sd-direction-workflow"><div><span>Workflow progress</span><strong>{value}%</strong></div><Progress value={value} aria-label="Creative Directions workflow progress"/></div>
 <div className="sd-cinematic-directions sd-generating-directions" aria-label="Preparing three creative directions">{[1,2,3].map(number=><article key={number} className="sd-direction-loading" aria-label={`Preparing Direction ${number}`} aria-busy="true" style={{'--direction-delay':`${(number-1)*.3}s`} as CSSProperties}>
  <div className="sd-direction-generating-art"><div className="sd-direction-orbit" aria-hidden="true"/><div className="sd-direction-creative-mark"><Sparkles size={28} aria-hidden="true"/></div><strong>Direction {number}</strong><span>Developing a creative treatment</span></div>
  <div className="sd-direction-copy"><span className="sd-direction-loading-label">Story, visuals, motion &amp; sound</span><Skeleton className="sd-direction-title-skeleton"/><Skeleton className="sd-direction-summary-skeleton"/><Skeleton className="sd-direction-detail-skeleton"/></div>
 </article>)}</div></>;
}
