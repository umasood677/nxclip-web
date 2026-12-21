import {Sparkles} from 'lucide-react';
export function MotionBriefCaption({status}:{status:string}){return <div className="pw-brief-label"><span className="pw-brief-caption"><Sparkles size={12}/>MOTION BRIEF</span><span className="sb-status pw-brief-status" role="status">{status}</span></div>;}
