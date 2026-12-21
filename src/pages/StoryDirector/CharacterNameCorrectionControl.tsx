import {normalizeCharacterNames} from '@/lib/storyCore/contracts/character-names';
import {useId,useMemo,useState} from 'react';
import {ChevronDown,PencilLine} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {StoryEngineNotice} from './StoryEngineNotice';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {prepareCharacterNameCorrection,type CharacterNameCorrection} from './characterNameCorrection';

export function CharacterNameCorrectionControl({story,disabled,onReview}:{story:MasterStoryDraft;disabled:boolean;onReview:(change:CharacterNameCorrection)=>void}){
 const [open,setOpen]=useState(false),[characterId,setCharacterId]=useState(''),[newName,setNewName]=useState(''),[error,setError]=useState('');
 const id=useId(),characters=story.bible.characters;
 const selected=characters.find(value=>value.id===characterId)??characters[0];
 const consistencyCount=useMemo(()=>selected?normalizeCharacterNames(story,story,selected.id).changes.length:0,[story,selected?.id]);
 if(!characters.length||story.upstream.some(ref=>ref.kind==='story-version'))return null;
 return <section className="dc-name-control" aria-label="Character name correction">
  <button type="button" className="dc-name-toggle" aria-expanded={open} aria-controls={id} disabled={disabled} onClick={()=>setOpen(value=>!value)}><PencilLine size={13}/><span>Change character name</span><small>No AI charge</small><ChevronDown size={12}/></button>
  {open&&<div id={id} className="dc-name-fields"><small>Applies across the Master Story. Review before applying.</small>
   <label htmlFor={id+'-character'}>Character<select id={id+'-character'} value={selected.id} disabled={disabled} onChange={event=>{setCharacterId(event.target.value);setError('');}}>{characters.map(character=><option key={character.id} value={character.id}>{character.name}</option>)}</select></label>
   <label htmlFor={id+'-name'}>New name<input id={id+'-name'} value={newName} maxLength={60} autoComplete="off" disabled={disabled} placeholder="Enter the new name" onChange={event=>{setNewName(event.target.value);setError('');}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();review();}}}/></label>
   {consistencyCount>0&&<><StoryEngineNotice tone="info">{consistencyCount} written {consistencyCount===1?'description uses':'descriptions use'} an earlier name for {selected.name}.</StoryEngineNotice><Button variant="ghost" disabled={disabled} onClick={()=>review(selected.name)}>Review name consistency</Button></>}
   {error&&<StoryEngineNotice>{error}</StoryEngineNotice>}
   <Button variant="outline" disabled={disabled||!newName.trim()} onClick={()=>review()}>Review name change</Button>
  </div>}
 </section>;
 function review(value=newName){if(disabled)return;try{onReview(prepareCharacterNameCorrection(story,selected.id,value));setError('');}catch(failure){setError(failure instanceof Error?failure.message:'Review the character and new name.');}}
}
