import {ChevronLeft,Sparkles} from 'lucide-react';
import './directorRail.css';
export function DirectorRail({onExpand,panelId}:{onExpand:()=>void;panelId:string}){
 return <button type="button" className="sd-director-rail" aria-label="Expand AI Story Director" aria-expanded={false} aria-controls={panelId} title="Click to expand AI Story Director" onClick={onExpand}><Sparkles size={16} aria-hidden="true"/><span>AI Story Director</span><ChevronLeft size={14} aria-hidden="true"/></button>;
}
