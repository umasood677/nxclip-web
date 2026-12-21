import {useMemo,useState,type ReactNode} from 'react';
import {Image,MoreHorizontal,PencilLine,Plus,Expand,Minimize2,Trash2} from 'lucide-react';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';

export function creativeIdeaWordCount(text:string):number {
 return [...new Intl.Segmenter(undefined,{granularity:'word'}).segment(text)].filter(part=>part.isWordLike).length;
}

/** Presentation only: the controlled prompt and reference bindings stay owned by the shared composer. */
export function CinematicCreativeComposer({idea,onChange,disabled,modeControl,draftAction,discardDisabled,referenceCount,references,onAddReference,onDevelop,ready,preparation}:{
 idea:string;onChange:(idea:string)=>void;disabled:boolean;modeControl:ReactNode;
 draftAction?:()=>void;discardDisabled:boolean;referenceCount:number;references:ReactNode;
 onAddReference:()=>void;onDevelop:()=>void;ready:boolean;preparation?:ReactNode;
}) {
 const [expanded,setExpanded]=useState(false),words=useMemo(()=>creativeIdeaWordCount(idea),[idea]);
 return <div className="cc-composer">
  <header className="cc-header"><div className="cc-title"><Image size={19} aria-hidden="true"/><div><h1>Image to Story</h1><p>Turn your visual inspiration into a cinematic story.</p></div></div><div className="cc-header-actions">{modeControl}{draftAction&&<DropdownMenu><DropdownMenuTrigger render={<button type="button" className="cc-draft-menu" aria-label="Draft actions" disabled={discardDisabled}><MoreHorizontal size={17}/></button>}/><DropdownMenuContent align="end"><DropdownMenuItem disabled={discardDisabled} onClick={draftAction}><Trash2 size={14}/>Discard draft</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}</div></header>
  {preparation}
  <section className="cc-inspiration" aria-label="Visual inspiration"><div className="cc-inspiration-heading"><h2>Visual inspiration</h2><span>{referenceCount} {referenceCount===1?'reference':'references'}</span></div><div className="cc-reference-strip">{references}<button type="button" className="cc-add-reference" disabled={disabled} onClick={onAddReference}><Plus size={19}/><span>Add reference</span></button></div></section>
  <div className="cc-idea-heading"><label htmlFor="story-creative-idea"><PencilLine size={14} aria-hidden="true"/>Creative idea</label><span>Optional</span></div>
  <div className={`cc-editor${expanded?' is-expanded':''}`}><textarea id="story-creative-idea" disabled={disabled} value={idea} maxLength={12000} placeholder="What story do you see in these images?" onChange={event=>onChange(event.target.value)} onKeyDown={event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&ready){event.preventDefault();onDevelop();}}}/><footer><span aria-live="off">{words} {words===1?'word':'words'}</span><button type="button" aria-expanded={expanded} aria-controls="story-creative-idea" onMouseDown={event=>event.preventDefault()} onClick={()=>setExpanded(value=>!value)}>{expanded?<Minimize2 size={13}/>:<Expand size={13}/>} {expanded?'Collapse editor':'Expand editor'}</button></footer></div>
 </div>;
}
