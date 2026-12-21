import type {MasterStoryDraft,StoryDirectorEdit} from '@/lib/storyCore/contracts/planning';
import type {DirectorChange} from './storyDirectorReview';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {formatStoryDuration,formatStoryRange} from '@/lib/storyCore/contracts/timing';

const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const technical=/^(id|shotIds?|sceneId|lineId|requestId|contentHash|proposalHash|version|upstream|approvals|schemaVersion|assetId|sourceUrl|generatedAssetId)$/i;
export function cleanCreativeText(value:string){return value.replace(/\b(?:scene|shot):[a-f\d-]{36}(?::[a-f\d-]{36})?/gi,'selected narration').replace(/\b[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\b/gi,'linked reference').replace(/\b(?:Line|Shot|Speaker) Id:\s*[^\n.]+\.?/gi,'').trim();}
const fieldName=(field:string)=>({audioPlan:'Narration and sound',narration:'Narration',narrationTiming:'Narration timing',dialogueTiming:'Dialogue timing',soundCues:'Sound effects',audioIntent:'Sound direction',production:'Production approach',sequence:'Scene and shot structure',timing:'Story timing',voices:'Voice direction',musicDirection:'Music',environmentDirection:'Atmosphere',emotionalArc:'Emotional progression',voiceStatus:'Voice planning',startOffsetFrames:'Starts',endOffsetFrames:'Ends',characteristics:'Voice character',speakerId:'Speaker'} as Record<string,string>)[field]??field.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
export function creativeFieldName(field:string,story?:MasterStoryDraft){const parts=field.split('.');if(parts[0]==='castMember'&&parts.length===2){const name=story?.bible.characters.find(character=>character.id===parts[1])?.name;return name?name+' · Character performance':'Character performance';}return fieldName(parts.at(-1)!);}
export function creativeTarget(story:MasterStoryDraft,scope:string,id:string){return scope==='scene'?story.scenes.find(value=>value.id===id)?.title??'Scene':scope==='shot'?story.shots.find(value=>value.id===id)?.title??'Shot':story.title;}
function speaker(story:MasterStoryDraft,id:unknown){return id==='narrator'?'Narrator':story.bible.characters.find(value=>value.id===id)?.name??'Speaker';}
/** View projection only. Canonical values and immutable audit records remain untouched. */
export function creativeValue(value:unknown,field:string,story:MasterStoryDraft):string{
 if(value===undefined||value===null||value==='')return 'None planned';
 if(field==='speakerId')return speaker(story,value);
 if(field==='locationId'&&typeof value==='string')return story.bible.locations.find(location=>location.id===value)?.name??'Selected location';
 if(typeof value==='string')return value==='Not specified'?'None planned':cleanCreativeText(value)||'None planned';
 if(typeof value==='number')return /OffsetFrames$/.test(field)?`+${formatStoryDuration(value,story.timeline.output.frameRate)}`:String(value);
 if(typeof value==='boolean')return value?'Yes':'No';
 if(Array.isArray(value))return value.map(entry=>creativeValue(entry,field,story)).filter(Boolean).join('\n\n')||'None planned';
 return Object.entries(record(value)).filter(([key,entry])=>!technical.test(key)&&entry!==undefined&&entry!==''&&!(Array.isArray(entry)&&!entry.length)).map(([key,entry])=>key==='speakerId'?`Speaker: ${speaker(story,entry)}`:key==='text'?`“${cleanCreativeText(String(entry))}”`:`${fieldName(key)}: ${creativeValue(entry,key,story)}`).join('\n')||'None planned';
}
export function creativeComparison(row:DirectorChange,story:MasterStoryDraft,candidate:MasterStoryDraft){
 if(row.field==='audioPlan'){
  const before=record(row.before),after=record(row.after),keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>!technical.test(key)&&storyFingerprint(before[key]??null)!==storyFingerprint(after[key]??null));
  return {before:keys.map(key=>`${fieldName(key)}\n${creativeValue(before[key],key,story)}`).join('\n\n'),after:keys.map(key=>`${fieldName(key)}\n${creativeValue(after[key],key,candidate)}`).join('\n\n')};
 }
 if(row.field==='narrationTiming'){
  const time=(doc:MasterStoryDraft,value:unknown)=>{const timing=record(value),item=doc.timeline.tracks[0].items.find(entry=>entry.binding.shot.id===row.targetId);return item&&typeof timing.startOffsetFrames==='number'&&typeof timing.endOffsetFrames==='number'?formatStoryRange(item.startFrame+timing.startOffsetFrames,timing.endOffsetFrames-timing.startOffsetFrames,doc.timeline.output.frameRate)+'\n'+['pace','emotionalDelivery'].filter(key=>timing[key]).map(key=>`${fieldName(key)}: ${String(timing[key])}`).join('\n'):creativeValue(value,row.field,doc);};
  return {before:time(story,row.before),after:time(candidate,row.after)};
 }
 return {before:creativeValue(row.before,row.field,story),after:creativeValue(row.after,row.field,candidate)};
}
export function historyCreativeValue(value:string,field:string,story:MasterStoryDraft){
 return value.split('\n').flatMap(line=>{
  const match=line.match(/^([^:]+):\s*(.*)$/);if(!match)return line.trim()&&line!=='Not specified'?[cleanCreativeText(line)]:[];
  const raw=match[1].replace(/\s/g,''),text=match[2].trim();if(['Narration','Voices','Dialogue'].includes(raw)&&/^Id:/i.test(text))return [];if(raw==='Voices'&&/^Pace:/i.test(text))return [`Speaking pace: ${text.replace(/^Pace:\s*/i,'')}`];if(technical.test(raw)||!text||text==='Not specified')return [];
  if(raw==='SpeakerId')return [`Speaker: ${speaker(story,text)}`];
  if(raw==='Text')return [`“${cleanCreativeText(text)}”`];
  if(/^(Start|End)OffsetFrames$/.test(raw)&&/^\d+$/.test(text))return [`${raw.startsWith('Start')?'Starts':'Ends'}: +${formatStoryDuration(Number(text),story.timeline.output.frameRate)}`];
  return [`${fieldName(raw[0].toLowerCase()+raw.slice(1))}: ${cleanCreativeText(text)}`];
 }).filter(Boolean).join('\n')||(value==='Not specified'?'None planned':creativeValue(value,field,story));
}
export function creativeOutcome(fields:string[]){
 const narration=fields.some(value=>value==='narration'||value==='audioPlan'),timing=fields.some(value=>/Timing$|^timing$/.test(value));
 return narration&&timing?'Narration and timing refined':narration?'Narration and sound refined':timing?'Timing refined':fields.some(value=>value.startsWith('cinematography'))?'Shot direction refined':fields.some(value=>value.startsWith('continuity'))?'Visual direction refined':'Creative direction refined';
}
export function groupedDirectorHistory(story:MasterStoryDraft){
 const groups=new Map<string,StoryDirectorEdit[]>();for(const edit of story.directorEdits??[]){if(edit.before===edit.after)continue;const key=edit.proposalHash||edit.appliedAt;groups.set(key,[...(groups.get(key)??[]),edit]);}
 return [...groups.values()].reverse().slice(0,12).map(entries=>{const values=new Map<string,StoryDirectorEdit>();for(const edit of entries){const key=`${edit.scope}:${edit.targetId}:${edit.field}`,prior=values.get(key);values.set(key,prior?{...edit,before:prior.before}:edit);}const changes=[...values.values()],latest=entries.at(-1)!;return {key:latest.proposalHash||latest.id,changes,latest,title:creativeOutcome(changes.map(value=>value.field)),target:[...new Set(changes.map(value=>creativeTarget(story,value.scope,value.targetId)))].join(' · ')};});
}
