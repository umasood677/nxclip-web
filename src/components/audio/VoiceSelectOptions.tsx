import {COMMENTARY_VOICE_PERSONAS} from '@/lib/storyCore/contracts/voice-catalog';

/** One catalog for narrator/character selectors; retain exact legacy saved IDs. */
export function VoiceSelectOptions({value,quality='standard',locale,gender}:{value:string;quality?:'standard'|'premium';locale?:string;gender?:'female'|'male'}){
 const saved=COMMENTARY_VOICE_PERSONAS.find(voice=>[voice.id,voice.googleVoiceId,voice.elevenLabsVoiceId,...voice.legacyIds].includes(value));
 const argumentsGender=gender;
 const filteredOut=!!saved&&(!!locale&&saved.languageCode!==locale||!!gender&&saved.gender!==gender);
 const legacy=!!value&&!COMMENTARY_VOICE_PERSONAS.some(voice=>voice.id===value);
 return <>
  {(legacy||filteredOut)&&<option value={value} disabled={!saved}>{saved?`${saved.label} · saved`:'Saved voice — choose a supported voice'}</option>}
  {(['female','male'] as const).map(gender=><optgroup key={gender} label={gender==='female'?'Female voices':'Male voices'}>{COMMENTARY_VOICE_PERSONAS.filter(voice=>voice.gender===gender&&(!locale||voice.languageCode===locale)&&(!argumentsGender||voice.gender===argumentsGender)).map(voice=><option key={voice.id} value={voice.id} disabled={quality==='premium'&&!voice.elevenLabsVoiceId}>{voice.label}{quality==='premium'&&!voice.elevenLabsVoiceId?' · Standard only':''}</option>)}</optgroup>)}
 </>;
}
