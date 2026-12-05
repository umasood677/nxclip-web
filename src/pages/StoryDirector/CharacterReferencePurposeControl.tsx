import {ScanFace,Shirt,UserRound,Check} from 'lucide-react';
import {CHARACTER_REFERENCE_PURPOSES,type CharacterReferencePurpose} from '@/lib/storyCore/contracts/character-reference';
import type {StoryComposerContext} from '@/lib/storyCore/contracts/planning';
type Binding=StoryComposerContext['referenceRoles'][number];
export function CharacterReferencePurposeControl({binding,disabled,onChange}:{binding:Binding;disabled:boolean;onChange:(binding:Binding)=>void}){
 const icons={facial_identity:ScanFace,wardrobe_only:Shirt,full_character_appearance:UserRound},purpose=CHARACTER_REFERENCE_PURPOSES.find(value=>value.id===binding.characterPurpose);
 const choose=(characterPurpose:CharacterReferencePurpose)=>onChange({...binding,characterPurpose,characterPurposeRequired:true,characterName:binding.characterName??'Main character'});
 return <div className="sd-character-reference-purpose"><label>Character<input aria-label="Character associated with reference" disabled={disabled} maxLength={80} value={binding.characterName??'Main character'} onChange={e=>onChange({...binding,characterName:e.target.value||'Main character'})}/></label><div role="group" aria-label="Character reference purpose">{CHARACTER_REFERENCE_PURPOSES.map(option=>{const Icon=icons[option.id];return <button key={option.id} type="button" disabled={disabled} aria-pressed={binding.characterPurpose===option.id} onClick={()=>choose(option.id)} title={option.preserve+' '+option.allow}><Icon size={16}/><span>{option.label}</span>{binding.characterPurpose===option.id&&<Check size={12}/>}</button>;})}</div><small role="status">{purpose?purpose.allow:binding.characterPurposeRequired?'Choose what this image should preserve.':'Existing reference · purpose unspecified. Choose one to clarify it.'}</small></div>;
}
