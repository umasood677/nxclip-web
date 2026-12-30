import {useEffect,useRef,useState} from 'react';
import {StoryTimingSlider} from './StoryTimingSlider';

type Props={showPercentage?:boolean;value:number;onCommit:(value:number)=>void;disabled?:boolean;'aria-label':string};

/** Keep volume feedback local during a gesture; persist once it finishes. */
export function StoryAudioSlider({value,onCommit,disabled,showPercentage,...props}:Props){
 const [draft,setDraft]=useState(value),committed=useRef(value);
 useEffect(()=>{setDraft(value);committed.current=value;},[value]);
 const commit=(next:number)=>{if(next!==committed.current){committed.current=next;onCommit(next);}};
 const percent=Math.round(draft*100)+"%";
 const slider=<StoryTimingSlider {...props} aria-valuetext={percent} min={0} max={1} step={.05} value={draft} disabled={disabled}
  onChange={event=>setDraft(Number(event.currentTarget.value))}
  onPointerUp={event=>commit(Number(event.currentTarget.value))}
  onKeyUp={event=>{if(event.key.startsWith('Arrow')||['Home','End','PageUp','PageDown'].includes(event.key))commit(Number(event.currentTarget.value));}}
  onBlur={event=>commit(Number(event.currentTarget.value))}/>;
 return showPercentage ? <span className="vpc-mix-level">{slider}<span aria-hidden="true">{percent}</span></span> : slider;
}
