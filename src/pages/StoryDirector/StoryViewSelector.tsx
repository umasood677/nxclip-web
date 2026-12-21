import {useId} from 'react';
import {BookOpen,LoaderCircle} from 'lucide-react';

/** This switches saved creative views; it is not a revision-history control. */
export function StoryViewSelector({documents,selected,loading,onSelect}:{documents:readonly {id:string;title:string}[];selected:string;loading:boolean;onSelect:(id:string)=>void}){
 const id=useId(),hasDirections=documents.length>0;
 return <header className="sv-selector"><div className="sv-view-control"><BookOpen size={14} aria-hidden="true"/>
  {hasDirections?<><label htmlFor={id}>Story view</label><select id={id} value={selected} onChange={event=>onSelect(event.target.value)}><option value="master">Master Story</option>{documents.map((document,index)=><option key={document.id} value={document.id}>Creative Direction {index+1} &middot; {document.title}</option>)}</select></>:<><span>Story view</span><strong>Master Story</strong></>}
 </div>{loading?<span className="sv-view-loading" role="status"><LoaderCircle size={12} aria-hidden="true" className="animate-spin motion-reduce:animate-none"/>Loading story views...</span>:hasDirections?<span>{selected==='master'?'Creative directions follow this Master Story.':'This creative direction follows the Master Story.'}</span>:null}</header>;
}
