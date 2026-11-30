import {TRANSITION_EFFECTS} from '@/lib/storyCore/contracts/transition-catalog';
import type {ManualJoin} from './manualTimeline';
/** Every transition executable by the versioned Clip Timeline IR. */
export const TIMELINE_TRANSITION_OPTIONS:ManualJoin['type'][]=TRANSITION_EFFECTS.map(effect=>effect.id);
export function selectedTransitionDuration(type:string,previous?:number):number {
 return type==='cut'?0:typeof previous==='number'&&Number.isFinite(previous)&&previous>0?Math.min(1200,previous):400;
}
