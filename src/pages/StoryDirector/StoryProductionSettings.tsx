import {millisecondsToFrame,frameToMilliseconds} from '@/lib/storyCore/contracts/timing';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Clock3,RectangleHorizontal,Check} from 'lucide-react';
import type {StoryCreativeInput,StoryReleaseLimits} from '@/lib/storyCore/contracts/planning';

/** Uses only release-supported output formats and the existing frame-based duration contract. */
export function StoryProductionSettings({input,limits,disabled,onChange}:{input:StoryCreativeInput;limits:StoryReleaseLimits;disabled:boolean;onChange:(value:StoryCreativeInput)=>void}){
 const rate=limits.frameRate,maximum=frameToMilliseconds(limits.maxDurationFrames,rate)/1000,seconds=Number((frameToMilliseconds(input.durationFrames,rate)/1000).toFixed(2));
 const presets=[5,10,15,30].filter(value=>value<=maximum);
 const [customEditing,setCustomEditing]=useState(false),customField=useRef<HTMLInputElement>(null);
 const custom=customEditing||!presets.includes(seconds);
 useEffect(()=>{if(customEditing){customField.current?.focus();customField.current?.select();}},[customEditing]);
 const valid=Number.isSafeInteger(input.durationFrames)&&seconds>=1&&seconds<=maximum;
 return <section className="sd-production-settings" aria-label="Production Settings">
  <header><RectangleHorizontal size={16}/><h2>Production settings</h2></header>
  <div className="sd-production-settings-grid">
   <fieldset className="sd-duration-settings"><legend><Clock3 size={14}/>Duration</legend>
    <div className="sd-duration-presets" role="group" aria-label="Story duration presets">{presets.map(value=><button key={value} type="button" disabled={disabled} aria-pressed={!custom&&seconds===value} onClick={()=>{setCustomEditing(false);onChange({...input,durationFrames:millisecondsToFrame(value*1000,rate)});}}>{value}<small> sec</small></button>)}<button type="button" disabled={disabled} aria-pressed={custom} aria-expanded={custom} aria-controls="sd-custom-duration-field" onClick={()=>setCustomEditing(true)}>Custom</button></div>
    {custom&&<label id="sd-custom-duration-field" className="sd-custom-duration"><span>Duration</span><input ref={customField} disabled={disabled} type="number" min={1} max={maximum} step={1} aria-label="Story duration in seconds" aria-invalid={!valid} value={Number.isFinite(seconds)?seconds:''} onChange={event=>onChange({...input,durationFrames:millisecondsToFrame(Math.max(0,Math.min(86400,Number(event.target.value)||0))*1000,rate)})}/><span>seconds</span></label>}
    {!valid&&<p className="sd-duration-validation" role="alert">Choose a duration from 1 to {maximum} seconds.</p>}
   </fieldset>
   <fieldset className="sd-format-settings"><legend>Output format</legend><div className="sd-aspect-options" role="group" aria-label="Story output format">{limits.formats.map(format=>{
    const name=format.aspect==='16:9'?'Landscape':format.aspect==='9:16'?'Portrait':format.aspect==='1:1'?'Square':'Format';
    const scale=36/Math.max(format.width,format.height),width=Math.max(8,format.width*scale),height=Math.max(8,format.height*scale);
    return <button key={format.aspect} type="button" disabled={disabled} aria-pressed={input.aspect===format.aspect} aria-label={name+' '+format.aspect} onClick={()=>onChange({...input,aspect:format.aspect})}><span className="sd-aspect-symbol" aria-hidden="true"><span style={{width,height} as CSSProperties}/></span><span className="sd-aspect-copy"><strong>{name}</strong><small>{format.aspect}</small></span>{input.aspect===format.aspect&&<Check size={13} className="sd-aspect-check" aria-hidden="true"/>}</button>;
   })}</div></fieldset>
  </div>
 </section>;
}
