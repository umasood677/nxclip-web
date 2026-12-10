import {Camera,Film,Image} from 'lucide-react';

export type AnimationMethod='camera'|'i2v'|'composition';
export const ANIMATION_METHODS=[
 {id:'camera',label:'Camera Motion',description:'Gentle camera movement over the approved still. No AI video-provider charge.',icon:Camera},
 {id:'i2v',label:'AI Image-to-Video',description:'AI-generated subject and environment movement. Provider cost is estimated below.',icon:Film},
 {id:'composition',label:'Still Composition',description:'Hold the approved image for the shot duration. No AI video-provider charge.',icon:Image},
] as const;
export const animationMethodLabel=(method:AnimationMethod)=>ANIMATION_METHODS.find(option=>option.id===method)!.label;

export function AnimationMethodReview({value,disabled,onChange}:{value:AnimationMethod;disabled:boolean;onChange:(method:AnimationMethod)=>void}){
 return <fieldset className="pw-cost-methods" disabled={disabled}><legend>Animation method</legend><div role="radiogroup" aria-label="Animation method">{ANIMATION_METHODS.map(({id,label,description,icon:Icon})=><label key={id} data-selected={value===id}><input type="radio" name="animation-cost-method" value={id} checked={value===id} onChange={()=>onChange(id)}/><Icon size={15}/><span><strong>{label}</strong><small>{description}</small></span></label>)}</div></fieldset>;
}
