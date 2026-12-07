import type {CSSProperties,InputHTMLAttributes} from 'react';
import './storyTimingSlider.css';

type Props=Omit<InputHTMLAttributes<HTMLInputElement>,'type'|'min'|'max'|'value'> & {min:number;max:number;value:number};

/** Native keyboard/touch behavior, with a track aligned to the thumb's travel. */
export function StoryTimingSlider({min,max,value,className='',style,...props}:Props){
 const progress=max>min?Math.max(0,Math.min(100,(value-min)/(max-min)*100)):0;
 return <input {...props} type="range" min={min} max={max} value={value} step={props.step??1} className={`sd-timing-slider ${className}`} style={{...style,'--timing-progress':`${progress}%`} as CSSProperties}/>;
}
