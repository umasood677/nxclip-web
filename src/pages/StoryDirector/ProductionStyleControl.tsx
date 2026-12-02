import {useId,useState} from 'react';
import {Check,ChevronDown,Palette,Sparkles} from 'lucide-react';
import {PRODUCTION_STYLES,productionStyleLabel,productionStyleProfile,type ProductionStyleSelection,type ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
import './productionStyle.css';
const photographs:Partial<Record<ProductionStyleId,string>>={'live-action':'/story-engine/brand-character/zoe-artisan-portrait-01.jpg',documentary:'/story-engine/style-3.jpg',commercial:'/story-engine/brand-character/zoe-artisan-campaign.png'};
export const stylePreview=(id:ProductionStyleId)=>photographs[id]??'/story-engine/production-styles/'+productionStyleProfile(id).preview+'.svg';
/** Controlled intent, shared across existing composer/popup/Director surfaces. No request side effects. */
export function ProductionStyleControl({value,onChange,variant='compact',disabled=false,legacy}:{value?:ProductionStyleSelection;onChange?:(value:ProductionStyleSelection)=>void;variant?:'gallery'|'compact'|'contextual'|'readonly';disabled?:boolean;legacy?:string}){
 const [expanded,setExpanded]=useState(variant==='gallery'),[more,setMore]=useState(false),id=useId();
 const selected=value?.selectedId,profile=selected?productionStyleProfile(selected):undefined,label=productionStyleLabel(value,legacy);
 const choose=(next:ProductionStyleId)=>onChange?.({selectedId:next,...(next==='custom'&&value?.customGuidance?{customGuidance:value.customGuidance}:{})});
 const cards=more?PRODUCTION_STYLES:[...PRODUCTION_STYLES.slice(0,5),...PRODUCTION_STYLES.slice(5).filter(style=>style.id===selected)];
 return <section className={'sd-production-style sd-production-style-'+variant} aria-label="Visual Production Style">
  {variant!=='gallery'&&<div className="sd-style-selected"><img src={stylePreview(value?.resolvedId??selected??'custom')} alt="" loading="lazy"/><div><span>Visual production style</span><strong>{label}</strong>{value?.selectedId==='auto'&&value.resolvedId&&<small>Selected: Auto · AI Director resolved this treatment</small>}</div>{variant!=='readonly'&&<button type="button" disabled={disabled} aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)}>{expanded?'Done':'Change'}<ChevronDown size={13}/></button>}</div>}
  {variant==='gallery'&&<header><Palette size={15}/><h3>Visual production style</h3><span>Choose a look · no generation</span></header>}
  {expanded&&variant!=='readonly'&&<div id={id} className="sd-style-gallery-area"><div className="sd-style-gallery" role="group" aria-label="Production styles">{cards.map(style=><button type="button" key={style.id} disabled={disabled} aria-pressed={selected===style.id} onClick={()=>choose(style.id)} className={style.id==='auto'?'sd-style-auto':''}><div className="sd-style-art" data-style={style.id}><img src={stylePreview(style.id)} alt="" loading="lazy"/>{selected===style.id&&<span className="sd-style-check"><Check size={13}/></span>}</div><div className="sd-style-card-copy"><strong>{style.id==='auto'&&<Sparkles size={13}/>} {style.label}</strong><span>{style.description}</span></div></button>)}</div><button className="sd-style-more" type="button" disabled={disabled} onClick={()=>setMore(v=>!v)}>{more?'Show fewer styles':'More styles · 2D, illustration, documentary & more'}<ChevronDown size={13}/></button></div>}
  {(expanded||variant==='gallery')&&selected==='custom'&&<label className="sd-style-custom">Your visual guidance <span>Optional</span><textarea disabled={disabled} rows={2} maxLength={2000} value={value?.customGuidance??''} placeholder="Describe the look you have in mind. The Director will interpret it." onChange={event=>onChange?.({selectedId:'custom',customGuidance:event.target.value})}/></label>}
  {!profile&&legacy&&<small className="sd-style-legacy">Existing treatment is retained until you choose a style.</small>}
 </section>;
}
