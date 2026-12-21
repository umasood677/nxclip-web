import {Volume2,VolumeX} from 'lucide-react';
import './shotVoiceIndicator.css';

/** Current generated narration only; its presence and mix state come from the plan. */
export function ShotVoiceIndicator({muted=false}:{muted?:boolean}){
 const label=muted?'Narration muted':'Narration available';
 return <div className="sd-shot-voice-indicator" data-muted={muted||undefined} role="img" aria-label={label} title={label}>{muted?<VolumeX size={14} aria-hidden="true"/>:<Volume2 size={14} aria-hidden="true"/>}</div>;
}
