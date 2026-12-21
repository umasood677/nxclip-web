import {useEffect,useId,useState} from 'react';
import {Check,ChevronDown,X} from 'lucide-react';
import {DIRECTOR_CATEGORIES,directorCategory,directorObjectiveLabel,type DirectorCategory} from './directorFocus';
export function DirectorCreativeFocus({objectives,selected,onChange,disabled,entryCategory,focusRequest=0}:{objectives:string[];selected:string[];onChange:(selected:string[])=>void;disabled:boolean;entryCategory?:DirectorCategory;focusRequest?:number}){
 const categories=DIRECTOR_CATEGORIES.filter(category=>objectives.some(action=>directorCategory(action)===category));
 const [category,setCategory]=useState<DirectorCategory>(()=>entryCategory??(selected[0]?directorCategory(selected[0]):categories[0])),[expanded,setExpanded]=useState(false),id=useId();
 useEffect(()=>{if(entryCategory&&categories.includes(entryCategory)){setCategory(entryCategory);setExpanded(false);}},[focusRequest,entryCategory,objectives.join('|')]);
 const active=categories.includes(category)?category:categories[0],options=objectives.filter(action=>directorCategory(action)===active),visible=expanded?options:options.slice(0,6);
 return <section className="dc-focus" aria-label="Creative focus"><header><h3>Creative focus</h3><small>{selected.length?`${selected.length} selected`:'Choose an objective'}</small></header>
  <div className="dc-categories" role="tablist" aria-label="Creative categories">{categories.map(value=><button type="button" role="tab" id={`${id}-${value}`} key={value} aria-selected={active===value} aria-controls={`${id}-options`} disabled={disabled} onClick={()=>{setCategory(value);setExpanded(false);}}>{value}</button>)}</div>
  <div className="dc-objectives" role="tabpanel" id={`${id}-options`} aria-labelledby={`${id}-${active}`}>{visible.map(action=><button type="button" key={action} disabled={disabled} aria-pressed={selected.includes(action)} onClick={()=>onChange(selected.includes(action)?selected.filter(value=>value!==action):[...selected,action])}>{selected.includes(action)&&<Check size={11}/>} {directorObjectiveLabel(action)}</button>)}</div>
  {options.length>6&&<button type="button" className="dc-more" disabled={disabled} aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded?'Fewer':`More ${active.toLowerCase()}`} options <ChevronDown size={11}/></button>}
  {selected.length>0&&<div className="dc-selected" aria-label="Selected creative objectives"><small>Selected creative objectives</small><ul>{selected.map(action=><li key={action}><span>{directorObjectiveLabel(action)}</span><button type="button" disabled={disabled} aria-label={`Remove ${directorObjectiveLabel(action)}`} onClick={()=>onChange(selected.filter(value=>value!==action))}><X size={11}/></button></li>)}</ul></div>}
 </section>;
}
