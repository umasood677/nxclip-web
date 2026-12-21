import {useState} from 'react';
import {AudioLines,Globe2,Gauge,Mic,Drama} from 'lucide-react';
import {AuthenticatedImage} from '@/components/AuthenticatedImage';
import type {PlannedVoiceProfile} from '@/lib/storyCore/contracts/planning';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import './voiceProfileCard.css';

/** A read-only voice identity. The waveform is decorative; narration playback lives below. */
export function VoiceProfileCard({name,voice,role,portrait}:{name:string;voice:PlannedVoiceProfile;role?:string;portrait?:StoryReference}){
 const [failedPortrait,setFailedPortrait]=useState<string>();
 const traits=voice.characteristics.split(/[,;·]+/).map(value=>value.trim()).filter(Boolean).map(value=>value.charAt(0).toLocaleUpperCase()+value.slice(1)).join(' · ');
 return <article className="vp-card" aria-label={`Voice profile for ${name}`}>
  <div className="vp-identity">
   <div className="vp-portrait">{portrait&&failedPortrait!==portrait.id?<AuthenticatedImage key={portrait.id} src={`/content/${encodeURIComponent(portrait.id)}/media`} alt={`${name} approved character portrait`} disableRemoteFallback loadingCompact placeholderAspectRatio="1" className="vp-portrait-image" onError={()=>setFailedPortrait(portrait.id)}/>:<div className="vp-mic-avatar" role="img" aria-label={`${name} voice avatar`}><Mic size={26} strokeWidth={1.4}/></div>}</div>
   <div className="vp-introduction"><div className="vp-name-row"><strong>{name}</strong><AudioLines className="vp-waveform" size={28} strokeWidth={1.2} aria-hidden="true"/></div><div className="vp-subtitle"><Mic size={13} aria-hidden="true"/><span>Voice Profile</span>{role&&<span className="vp-role">{role}</span>}</div>{traits&&<p className="vp-characteristics">{traits}</p>}</div>
  </div>
  {(voice.language||voice.pace||voice.emotionalArc)&&<dl className="vp-attributes">
   {voice.language&&<div className="vp-attribute"><Globe2 size={16} aria-hidden="true"/><div><dt>Language</dt><dd lang={voice.language}>{voice.language}</dd></div></div>}
   {voice.pace&&<div className="vp-attribute"><Gauge size={16} aria-hidden="true"/><div><dt>Speaking pace</dt><dd className="vp-pace">{voice.pace}</dd></div></div>}
   {voice.emotionalArc&&<div className="vp-attribute vp-emotion"><Drama size={16} aria-hidden="true"/><div><dt>Emotional delivery</dt><dd>{voice.emotionalArc}</dd></div></div>}
  </dl>}
 </article>;
}
