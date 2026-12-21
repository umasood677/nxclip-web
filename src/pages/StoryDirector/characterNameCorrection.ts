import {normalizeCharacterNames} from '@/lib/storyCore/contracts/character-names';
import {synchronizeStory} from '@/lib/storyCore/contracts/planning-lifecycle';
import {storyFingerprint,validateMasterStory,type MasterStoryDraft,type StoryReleaseLimits} from '@/lib/storyCore/contracts/planning';

export type CharacterNameCorrection={characterId:string;before:string;after:string;baseHash:string;consistency?:number};
export function prepareCharacterNameCorrection(doc:MasterStoryDraft,characterId:string,newName:string):CharacterNameCorrection{
 if(doc.upstream.some(ref=>ref.kind==='story-version'))throw Error('Change the character name in the Master Story.');
 const character=doc.bible.characters.find(value=>value.id===characterId),after=newName.trim();
 if(!character)throw Error('Choose an existing story character.');
 if(!/^[\p{L}][\p{L}\p{M} .’'-]{0,59}$/u.test(after)||after.split(/\s+/).length>4)throw Error('Enter a name of up to 60 characters, using letters, spaces, apostrophes or hyphens.');
 if(character.name===after){const changes=normalizeCharacterNames(doc,doc,characterId).changes.length;if(changes)return {characterId,before:character.name,after,baseHash:storyFingerprint(doc),consistency:changes};throw Error('Enter a different character name. This name is already consistent across the story.');}
 if(doc.bible.characters.some(value=>value.id!==character.id&&value.name.toLocaleLowerCase()===after.toLocaleLowerCase()))throw Error('Another character already uses this name.');
 return {characterId:character.id,before:character.name,after,baseHash:storyFingerprint(doc)};
}
/** Only an explicit name-only instruction qualifies; broader creative requests retain the AI flow. */
export function characterNameCorrection(doc:MasterStoryDraft,instruction:string):CharacterNameCorrection|null{
 const text=instruction.trim().replace(/\s+(?:the\s+)?rest of (?:the\s+)?story (?:is fine|should (?:stay|remain) (?:the same|unchanged))[.!]?$/i,'').replace(/[.!]+$/,'').trim();
 const match=text.match(/^(?:please\s+)?(?:change\s+(?:the\s+)?name of (?:the\s+)?(?:woman|man|character|protagonist)\s+from|rename(?:\s+the character)?)\s+["“']?([\p{L}][\p{L}\p{M} .’'-]{0,59}?)["”']?\s+to\s+["“']?([\p{L}][\p{L}\p{M} ’'-]{0,59})["”']?$/iu);
 if(!match||doc.upstream.some(ref=>ref.kind==='story-version'))return null;
 const before=match[1].trim(),after=match[2].trim(),characters=doc.bible.characters.filter(character=>character.name.toLocaleLowerCase()===before.toLocaleLowerCase());
 if(after.split(/\s+/).length>4||/\b(?:and|then|also|change|rewrite|ending|story|rest|please)\b/i.test(after)||characters.length!==1||characters[0].name===after||doc.bible.characters.some(character=>character.id!==characters[0].id&&character.name.toLocaleLowerCase()===after.toLocaleLowerCase()))return null;
 return {characterId:characters[0].id,before:characters[0].name,after,baseHash:storyFingerprint(doc)};
}

export function applyCharacterNameCorrection(doc:MasterStoryDraft,change:CharacterNameCorrection,limits:StoryReleaseLimits):MasterStoryDraft{
 if(storyFingerprint(doc)!==change.baseHash||doc.bible.characters.find(character=>character.id===change.characterId)?.name!==change.before)throw Error('The story changed. Review the name correction again.');
 const next=structuredClone(doc),escaped=change.before.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),name=new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`,'giu');
 const protectedKey=/^(?:id|.*Ids?|sources?|references?|upstream|approvals|input|directorEdits|visual|animation|assets|contentHash|policy|version|kind|speakerId|characterId|products|protectedCopy)$/i;
 const protectedCopy=new Set([...(doc.input?.protectedCopy??[]),...doc.bible.continuity.approvedCopy]);
 const replace=(value:unknown,key=''):unknown=>{
  if(protectedKey.test(key))return value;
  if(typeof value==='string')return protectedCopy.has(value)?value:value.replace(name,()=>change.after);
  if(Array.isArray(value))return key==='characters'&&value.every(item=>typeof item==='string')?value:value.map(item=>replace(item));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([field,item])=>[field,replace(item,field)]));
  return value;
 };
 // Rewrite authored display text only. Authority IDs, original creative input, journals and media bindings are immutable.
 for(const key of ['title','creativeIntent','narrative','bible','scenes','shots','audioPlan','conceptMoment'] as const){
  if(next[key]!==undefined)Object.assign(next,{[key]:replace(next[key])});
 }
 next.bible.characters.find(character=>character.id===change.characterId)!.name=change.after;
 if(change.before!==change.after)next.directorEdits=[...(next.directorEdits??[]),{id:crypto.randomUUID(),appliedAt:new Date().toISOString(),proposalHash:change.baseHash,instruction:'User-reviewed character name correction',appliedRevision:doc.version+1,scope:'story' as const,targetId:doc.id,label:'Character name updated',field:'characterName.'+change.characterId,before:change.before,after:change.after}].slice(-60);
 Object.assign(next,normalizeCharacterNames(next,next,change.characterId).document);
 next.version++;
 synchronizeStory(next,new Map(doc.timeline.tracks[0].items.map(item=>[item.binding.shot.id,item.durationFrames])));
 // Canonical synchronization refreshes hashes, but a name edit must retain authored item IDs,
 // transitions, keyframes and all media. Only the shot document references change here.
 const refreshed=new Map(next.timeline.tracks[0].items.map(item=>[item.binding.shot.id,item.binding.shot]));
 const timeline=structuredClone(doc.timeline);timeline.version=next.version;
 for(const item of timeline.tracks[0].items)item.binding.shot=refreshed.get(item.binding.shot.id)!;
 next.timeline=timeline;
 return validateMasterStory(next,doc.ownerId,limits,{resolve:(ref,owner)=>owner===doc.ownerId?doc.sources.find(source=>storyFingerprint(source)===storyFingerprint(ref)):undefined});
}
