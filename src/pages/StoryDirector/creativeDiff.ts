import type {MasterStoryDraft, StoryDirectorEdit} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {formatStoryDuration,formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {cleanCreativeText, creativeTarget} from './directorPresentation';
import type {DirectorChange} from './storyDirectorReview';

type Value = Record<string, unknown>;
export type CreativeDiffDomain = 'Narration'|'Dialogue'|'Narration timing'|'Dialogue timing'|'Emotional delivery'|'Voice treatment'|'Music'|'Environmental ambience'|'Sound effects'|'Visual treatment'|'Cinematography'|'Character performance'|'Motion and pacing'|'Creative direction';
export interface CreativeDiffEntry {domain:CreativeDiffDomain;target:string;label:string;before:string;after:string;spoken?:boolean}
type Row = Pick<DirectorChange, 'scope'|'targetId'|'field'|'before'|'after'>;
const object=(v:unknown):Value=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Value:{};
const key=(v:string)=>v.replace(/[^a-z\d]/gi,'').toLowerCase();
const empty=(v:unknown)=>v==null||v===''||typeof v==='string'&&/^(not specified|none planned|unspecified)$/i.test(v.trim());
const internal=/^(id|characterId|shotIds?|sceneId|lineId|requestId|proposalHash|contentHash|schemaVersion|version|upstream|approvals|provider.*|modelId|assetId|sourceUrl|storageKey|voiceStatus)$/i;
const aliases:Record<string,string>={speakerid:'speakerId',startoffsetframes:'startOffsetFrames',endoffsetframes:'endOffsetFrames',emotionaldelivery:'emotionalDelivery',emotionalarc:'emotionalArc',musicdirection:'musicDirection',environmentdirection:'environmentDirection',audiodirection:'audioDirection',voicestatus:'voiceStatus',shotids:'shotIds'};
const displayLabels:Record<string,string>={pace:'Speaking pace',speakingRate:'Speaking rate',characteristics:'Voice character',language:'Language',speakerId:'Speaker',emotionalArc:'Emotional progression',emotionalDelivery:'Delivery',musicDirection:'Music direction',environmentDirection:'Environment',audioDirection:'Sound direction',soundDesign:'Sound design',continuityRules:'Continuity',startFrame:'Start',endFrame:'End',durationFrames:'Duration',selectedId:'Production style',resolvedId:'Resolved style',customGuidance:'Creative guidance'};
const label=(v:string)=>displayLabels[v]??v.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());

/** Read the existing immutable text journal. IDs are used only to align entries, never rendered. */
export function readCreativeJournal(text:string,field:string):unknown {
 if(empty(text))return undefined;
 try{if(/^[\[{]/.test(text.trim()))return JSON.parse(text);}catch{/* Older records use the original changeText journal, not JSON. */}
 if(!/^(audioPlan(?:\.|$)|narrationTiming|dialogueTiming|production|continuity|castMember|cinematography)/.test(field))return text;
 const root:Value={},rootKeys=new Set(['pauses','treatment','voicestatus','audiodirection','musicdirection','environmentdirection','sounddesign','continuityrules']);
 let section='',current:Value=root;
 if(field==='audioPlan.voices'){section='voices';current={};root.voices=[current];}
 for(const line of text.split('\n')){
  const match=line.match(/^([^:]+):\s*(.*)$/);if(!match)continue;
  let raw=key(match[1]),value=match[2].trim();
  if(['voices','narration','dialogue'].includes(raw)){
   section=raw;const list=(root[section]??=[]) as Value[];current={};list.push(current);
   const nested=value.match(/^([^:]+):\s*(.*)$/);if(!nested)continue;raw=key(nested[1]);value=nested[2];
  }else if(rootKeys.has(raw)){section='';current=root;}
  else if(section&&(raw==='id'||section==='voices'&&raw==='pace'&&current.pace!==undefined)){
   current={};(root[section] as Value[]).push(current);
  }
  const name=aliases[raw]??raw;
  if(name==='shotIds')current[name]=value.split(/[,\s]+/).filter(Boolean);
  else current[name]=/^(startOffsetFrames|endOffsetFrames)$/.test(name)&&/^\d+$/.test(value)?Number(value):empty(value)?undefined:value;
 }
 return field==='audioPlan.voices'&&root.voices?root.voices:Object.keys(root).length?root:text;
}

function person(doc:MasterStoryDraft,id:unknown){
 const name=doc.bible.characters.find(c=>c.id===id||c.name===id)?.name;
 return name??(id==='narrator'?'Narrator':typeof id==='string'&&!/[a-f\d]{8}-/i.test(id)?cleanCreativeText(id):'Speaker');
}
function textValue(value:unknown,field:string,doc:MasterStoryDraft):string {
 if(empty(value))return '';
 if(field==='speakerId')return person(doc,value);
 if(field==='locationId')return doc.bible.locations.find(v=>v.id===value)?.name??'Selected location';
 if(typeof value==='string')return cleanCreativeText(value).replace(/\b(?:https?:\/\/|gs:\/\/|file:\/\/)[^\s]+/g,'linked asset');
 if(typeof value==='number')return String(value);
 if(typeof value==='boolean')return value?'Yes':'No';
 if(Array.isArray(value)&&value.every(v=>typeof v==='string'||typeof v==='number'))return value.map(v=>textValue(v,field,doc)).filter(Boolean).join(' · ');
 return '';
}
function domain(field:string):CreativeDiffDomain {
 if(/audioPlan.*treatment/i.test(field))return 'Voice treatment';
 if(/emotionalDelivery|emotionalArc|emotion/i.test(field))return 'Emotional delivery';
 if(/voice|pace|language|characteristics|speakerId/i.test(field))return /pace/i.test(field)&&!/audio|voice|narration|dialogue/i.test(field)?'Motion and pacing':'Voice treatment';
 if(/music/i.test(field))return 'Music';
 if(/environmentDirection|audioIntent|ambience|atmosphere/i.test(field))return 'Environmental ambience';
 if(/sound|audioDirection|audioTransition/i.test(field))return 'Sound effects';
 if(/performance/i.test(field))return 'Character performance';
 if(/motion|pacing|transition|production/i.test(field))return 'Motion and pacing';
 if(/cinematography/i.test(field))return 'Cinematography';
 if(/continuity|appearance|wardrobe|palette|lighting/i.test(field))return 'Visual treatment';
 return 'Creative direction';
}
function startFrame(doc:MasterStoryDraft,row:Row){
 const items=doc.timeline.tracks[0].items;
 return row.scope==='shot'?items.find(i=>i.binding.shot.id===row.targetId)?.startFrame:
  row.scope==='scene'?Math.min(...items.filter(i=>i.binding.sceneId===row.targetId).map(i=>i.startFrame)):0;
}
function range(doc:MasterStoryDraft,row:Row,value:unknown){
 const v=object(value),origin=startFrame(doc,row);
 if(!Number.isFinite(origin)||typeof v.startOffsetFrames!=='number'||typeof v.endOffsetFrames!=='number')return '';
 return formatStoryRange(origin!+v.startOffsetFrames,v.endOffsetFrames-v.startOffsetFrames,doc.timeline.output.frameRate);
}
function pairArray(a:unknown,b:unknown){
 const before=Array.isArray(a)?a:[],after=Array.isArray(b)?b:[],used=new Set<number>();
 const identity=(v:unknown)=>object(v).id??object(v).speakerId??object(v).characterId;
 const pairs=before.map((v,i)=>{const id=identity(v);const j=id===undefined?(i<after.length?i:-1):after.findIndex((x,n)=>!used.has(n)&&identity(x)===id);if(j>=0)used.add(j);return [v,j>=0?after[j]:undefined] as const;});
 after.forEach((v,i)=>{if(!used.has(i))pairs.push([undefined,v]);});return pairs;
}

/** Semantic view projection of canonical diff rows, never an Apply/revision engine. */
export function creativeDiffEntries(rows:Row[],story:MasterStoryDraft,candidate=story):CreativeDiffEntry[]{
 const result:CreativeDiffEntry[]=[];
 const add=(d:CreativeDiffDomain,target:string,name:string,a:string,b:string,spoken=false)=>{
  if(a.trim()===b.trim()||!a&&!b)return;
  const entry={domain:d,target,label:name,before:a,after:b,spoken};
  if(!result.some(v=>v.domain===d&&v.target===target&&v.label===name&&v.before===a&&v.after===b))result.push(entry);
 };
 const compare=(a:unknown,b:unknown,field:string,target:string,name:string,forced?:CreativeDiffDomain)=>{
  if(Array.isArray(a)&&Array.isArray(b)&&[...a,...b].every(v=>typeof v==='string')){
   const before=a.filter(v=>!b.includes(v)),after=b.filter(v=>!a.includes(v));
   add(forced??domain(field),target,name,textValue(before,field,story),textValue(after,field,candidate));return;
  }
  const before=textValue(a,field.split('.').at(-1)!,story),after=textValue(b,field.split('.').at(-1)!,candidate);
  if(before||after){add(forced??domain(field),target,name,before,after);return;}
  if(Array.isArray(a)||Array.isArray(b)){
   for(const [x,y] of pairArray(a,b)){
    const member=object(y).speakerId??object(x).speakerId??object(y).characterId??object(x).characterId;
    compare(x,y,field,member?`${target} · ${person(story,member)}`:target,name,forced);
   }return;
  }
  const av=object(a),bv=object(b),keys=[...new Set([...Object.keys(av),...Object.keys(bv)])].filter(k=>!internal.test(k));
  for(const k of keys)compare(av[k],bv[k],`${field}.${k}`,target,label(k),forced);
  if(!keys.length&&JSON.stringify(a??null)!==JSON.stringify(b??null)&&(!empty(a)||!empty(b)))add(forced??domain(field),target,name,empty(a)?'':'Existing creative setting',empty(b)?'':'Updated creative setting');
 };
 const timed=(a:unknown,b:unknown,row:Row,target:string,kind:'Narration'|'Dialogue')=>{
  add(`${kind} timing`,target,'Speaking window',range(story,row,a),range(candidate,row,b));
  const av=object(a),bv=object(b);for(const name of ['emotionalDelivery','pace','speakerId'])compare(av[name],bv[name],`audio.${name}`,target,label(name));
 };
 const audio=(a:unknown,b:unknown,row:Row)=>{
  const av=object(a),bv=object(b),target=creativeTarget(story,row.scope,row.targetId);
  for(const kind of ['narration','dialogue'] as const)for(const [x,y] of pairArray(av[kind],bv[kind])){
   const old=object(x),next=object(y),ids=next.shotIds??old.shotIds;
   const bound=Array.isArray(ids)&&ids.length===1?story.shots.find(s=>s.id===ids[0]):undefined;
   const context=bound?.title??target,spokenKind=kind==='narration'?'Narration':'Dialogue';
   add(spokenKind,context,'',textValue(old.text,'text',story),textValue(next.text,'text',candidate),true);
   timed(old,next,row,context,spokenKind);
  }
  for(const name of [...new Set([...Object.keys(av),...Object.keys(bv)])])if(!['narration','dialogue'].includes(name)&&!internal.test(name))compare(av[name],bv[name],`audioPlan.${name}`,target,['voices'].includes(name)?'':label(name));
 };
 for(const row of rows){
  const target=creativeTarget(story,row.scope,row.targetId);
  if(row.field==='timing'){
   const summaries=(value:unknown,doc:MasterStoryDraft)=>{
    if(typeof value==='string')return new Map(value.split('\n').flatMap(line=>{const match=line.match(/^(Total duration|Shot (\d+)):\s*(.*)$/);return match?[[match[1],match[3].replace(/ · \d+ frames$/,'')]]:[];}));
    const v=object(value),output=object(v.output),rate=object(output.frameRate),fps=typeof rate.numerator==='number'&&typeof rate.denominator==='number'?{numerator:rate.numerator,denominator:rate.denominator}:doc.timeline.output.frameRate;
    const values=new Map<string,string>();
    if(typeof output.durationFrames==='number')values.set('Total duration',formatStoryDuration(output.durationFrames,fps));
    if(Array.isArray(v.shots))v.shots.forEach((item,i)=>{const s=object(item);if(typeof s.start==='number'&&typeof s.frames==='number')values.set(`Shot ${i+1}`,`${formatStoryDuration(s.frames,fps)} · ${formatStoryRange(s.start,s.frames,fps)}`);});return values;
   };
   const a=summaries(row.before,story),b=summaries(row.after,candidate);
   for(const name of new Set([...a.keys(),...b.keys()])){
    const number=name.match(/^Shot (\d+)$/),shot=number?story.shots[Number(number[1])-1]:undefined;
    add('Motion and pacing',shot?.title??target,name==='Total duration'?'Story duration':'Shot timing',a.get(name)??'',b.get(name)??'');
   }continue;
  }
  if(row.field==='audioPlan'){audio(row.before,row.after,row);continue;}
  let after=row.after;
  // Legacy transactions sometimes moved a shot narration into the scene plan at Apply.
  // Compare its final creative value instead of showing a second apparent deletion.
  if(row.scope==='shot'&&['narration','narrationTiming'].includes(row.field)&&empty(after)){
   const moved=rows.filter(r=>r.field==='audioPlan').flatMap(r=>{
    const line=(object(r.after).narration as Value[]|undefined)?.find(n=>Array.isArray(n.shotIds)&&n.shotIds.includes(row.targetId));return line?[{line,row:r}]:[];
   })[0];
   if(moved){
    if(row.field==='narration')after=moved.line.text;
    else{
     const old=object(row.before),next=moved.line;
     add('Narration timing',target,'Speaking window',range(story,row,old),range(candidate,moved.row,next));
     for(const name of ['emotionalDelivery','pace','speakerId'])compare(old[name],next[name],`audio.${name}`,target,label(name));
     continue;
    }
   }
  }
  if(row.field==='narration'||row.field==='dialogue'&&typeof row.before==='string'&&typeof after==='string'){
   add(row.field==='narration'?'Narration':'Dialogue',target,'',textValue(row.before,'text',story),textValue(after,'text',candidate),true);
  }else if(row.field==='narrationTiming'||row.field==='dialogueTiming'){
   if(Array.isArray(row.before)||Array.isArray(after))for(const [a,b] of pairArray(row.before,after))timed(a,b,row,target,'Dialogue');
   else timed(row.before,after,row,target,row.field==='narrationTiming'?'Narration':'Dialogue');
  }
  else if(row.field==='dialogue'){
   for(const [a,b] of pairArray(row.before,after)){
    const av=object(a),bv=object(b),who=bv.characterId??av.characterId;
    add('Dialogue',who?`${target} · ${person(story,who)}`:target,'',textValue(av.text,'text',story),textValue(bv.text,'text',candidate),true);
    for(const k of ['emotion','delivery'])compare(av[k],bv[k],`audio.emotionalDelivery`,target,label(k));
   }
  }else compare(row.before,after,row.field,target,label(row.field.split('.').at(-1)!));
 }
 return result;
}

export function historyCreativeDiff(edits:StoryDirectorEdit[],story:MasterStoryDraft){
 return creativeDiffEntries(edits.map(edit=>({...edit,before:readCreativeJournal(edit.before,edit.field),after:readCreativeJournal(edit.after,edit.field)})),story);
}

/** Present current production evidence, not inferred claims about a historical execution. */
export function currentCreativeImpact(story:MasterStoryDraft,rows:Pick<Row,'scope'|'targetId'>[],workspace?:StoryProductionWorkspace):string[]{
 if(!workspace)return [];
 const ids=new Set(rows.flatMap(row=>row.scope==='shot'?[row.targetId]:story.shots.filter(s=>row.scope!=='scene'||s.sceneId===row.targetId).map(s=>s.id)));
 const shots=workspace.shots.filter(s=>s.directionId===story.id&&ids.has(s.shotId));
 const visuals=shots.filter(s=>s.visual).length,animations=shots.filter(s=>s.animation).length;
 const review=workspace.voiceTracks?.filter(t=>t.directionId===story.id&&t.shotIds.some(id=>ids.has(id))&&t.status==='review-required').length??0;
 return [...(visuals?[`${visuals} existing ${visuals===1?'visual':'visuals'} available`]:[]),...(animations?[`${animations} existing ${animations===1?'animation':'animations'} available`]:[]),...(review?[`${review} voice ${review===1?'recording requires':'recordings require'} review`]:[])];
}
