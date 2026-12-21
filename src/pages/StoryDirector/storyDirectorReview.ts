import {formatStoryDuration,formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {productionStyleLabel,validateProductionStyle} from '@/lib/storyCore/contracts/production-style';
import {normalizeCreativeValue,directorEffectiveProperties} from '@/lib/storyCore/contracts/refinement-policy';
import {canonicalStoryJson,storyFingerprint,validateMasterStory,INITIAL_STORY_LIMITS,type MasterStoryDraft,type StoryDirectorEdit,type StoryReleaseLimits} from '@/lib/storyCore/contracts/planning';
import {synchronizeStory} from '@/lib/storyCore/contracts/planning-lifecycle';
export type DirectorChange={key:string;scope:'story'|'direction'|'scene'|'shot';targetId:string;label:string;field:string;before:unknown;after:unknown};
const same=(a:unknown,b:unknown)=>canonicalStoryJson(normalizeCreativeValue(a))===canonicalStoryJson(normalizeCreativeValue(b));
const title=(key:string)=>key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
export function changeText(value:unknown):string {
 if(value===undefined||value===null)return 'Not specified';
 if(typeof value==='string')return value||'Not specified';
 if(Array.isArray(value))return value.map(changeText).join('\n');
 if(typeof value==='object'&&'selectedId' in value){try{validateProductionStyle(value);return productionStyleLabel(value)+(value.customGuidance?' · '+value.customGuidance:'');}catch{/* Retain strict canonical validation at Apply. */}}
 if(typeof value==='object')return Object.entries(value).map(([key,v])=>title(key)+': '+changeText(v)).join('\n');
 return String(value);
}
 const sequence=(doc:MasterStoryDraft)=>({scenes:doc.scenes.map(s=>({id:s.id,title:s.title,intent:s.narrativeIntent,emotion:s.emotion,environment:s.environment,audio:s.audioIntent,audioPlan:s.audioPlan,transition:s.transitionIntent})),shots:doc.shots.map(q=>({id:q.id,sceneId:q.sceneId,title:q.title,intent:q.intent,characters:q.characters,locationId:q.locationId??'',continuity:q.continuity,cast:q.cast,propIds:q.propIds,narration:q.narration,narrationTiming:q.narrationTiming,dialogue:q.dialogue,dialogueTiming:q.dialogueTiming,cinematography:q.cinematography,production:q.production,soundCues:q.soundCues})),timing:timing(doc),transitions:doc.timeline.transitions});
const timing=(doc:MasterStoryDraft)=>({output:doc.timeline.output,shots:doc.timeline.tracks[0].items.map(i=>({shotId:i.binding.shot.id,start:i.startFrame,frames:i.durationFrames}))});
const structure=(doc:MasterStoryDraft)=>({scenes:doc.scenes.map(s=>s.id),shots:doc.shots.map(q=>[q.id,q.sceneId])});
const transitionAfter=(doc:MasterStoryDraft,shotId:string)=>{const item=doc.timeline.tracks[0].items.find(item=>item.binding.shot.id===shotId),join=doc.timeline.transitions.find(join=>join.fromItemId===item?.id);return !join||join.type==='cut'?'Cut':title(join.type.replaceAll('_',' '))+' · '+formatStoryDuration(join.durationFrames,doc.timeline.output.frameRate);};
export function directorChanges(before:MasterStoryDraft,after:MasterStoryDraft):DirectorChange[]{
 const rows:DirectorChange[]=[];const rootScope=before.upstream.some(ref=>ref.kind==='story-version')?'direction':'story',rootLabel=rootScope==='direction'?'Direction':'Story';
 const add=(scope:DirectorChange['scope'],targetId:string,label:string,field:string,a:unknown,b:unknown)=>{if(!same(a,b))rows.push({key:scope+':'+targetId+':'+field,scope,targetId,label:label+' · '+title(field.split('.').at(-1)!),field,before:a,after:b});};
 for(const field of ['musicDirection','soundDesign','continuityRules','voices'] as const)add(rootScope,before.id,'Story sound','audioPlan.'+field,before.audioPlan?.[field],after.audioPlan?.[field]);
 for(const field of ['title','creativeIntent'] as const)add(rootScope,before.id,rootLabel,field,before[field],after[field]);
 for(const field of Object.keys(before.narrative) as Array<keyof MasterStoryDraft['narrative']>)add(rootScope,before.id,rootLabel,'narrative.'+field,before.narrative[field],after.narrative[field]);
 if(!same(structure(before),structure(after))){add(rootScope,before.id,rootLabel,'sequence',sequence(before),sequence(after));return rows;}
 add(rootScope,before.id,rootLabel,'timing',timing(before),timing(after));
 for(const field of ['style','genre','artisticTheme','productionStyle','productionMedium','characterAppearance','environmentRendering','visualRestrictions','lighting','palette','wardrobe','assumptions'] as const)add(rootScope,before.id,'Visual continuity','continuity.'+field,before.bible.continuity[field],after.bible.continuity[field]);
  before.scenes.forEach((scene,index)=>{const next=after.scenes.find(s=>s.id===scene.id)!;for(const field of ['title','narrativeIntent','emotion','environment','audioIntent','audioPlan','transitionIntent'] as const)add('scene',scene.id,`Scene ${index+1}: ${scene.title}`,field,scene[field],next[field]);});
  before.shots.forEach((shot,index)=>{const next=after.shots.find(q=>q.id===shot.id)!;add('shot',shot.id,`Shot ${index+1}: ${shot.title}`,'transitionAfter',transitionAfter(before,shot.id),transitionAfter(after,shot.id));for(const field of ['title','intent','characters','locationId','production','soundCues','continuity','propIds','narration','narrationTiming','dialogue','dialogueTiming'] as const)add('shot',shot.id,`Shot ${index+1}: ${shot.title}`,field,shot[field],next[field]);for(const member of next.cast??[]){const prior=shot.cast?.find(c=>c.characterId===member.characterId);if(!prior)add('shot',shot.id,`${before.bible.characters.find(c=>c.id===member.characterId)?.name??member.characterId} · Shot ${index+1}`,'castMember.'+member.characterId,undefined,member);else for(const field of ['wardrobe','accessories','position','eyeline','performance','appearance'] as const)add('shot',shot.id,`${before.bible.characters.find(c=>c.id===member.characterId)?.name??member.characterId} · Shot ${index+1}`,'castMember.'+member.characterId+'.'+field,prior[field],member[field]);}for(const field of Object.keys(shot.cinematography) as Array<keyof typeof shot.cinematography>)add('shot',shot.id,`Shot ${index+1}: ${shot.title}`,'cinematography.'+field,shot.cinematography[field],next.cinematography[field]);});
 return rows;
}
function currentValue(doc:MasterStoryDraft,row:DirectorChange):unknown{
 if(row.field==='sequence')return sequence(doc);
 if(row.field==='timing')return timing(doc);
 if(row.field==='transitionAfter')return transitionAfter(doc,row.targetId);
 const [group,field,property]=row.field.split('.');
 if(row.scope==='scene')return doc.scenes.find(s=>s.id===row.targetId)?.[group as keyof MasterStoryDraft['scenes'][number]];
 if(row.scope==='shot'&&group!=='castMember'){const shot=doc.shots.find(q=>q.id===row.targetId);return group==='cinematography'?shot?.cinematography[field as keyof NonNullable<typeof shot>['cinematography']]:shot?.[group as keyof NonNullable<typeof shot>];}
 if(group==='castMember'){const member=doc.shots.find(s=>s.id===row.targetId)?.cast?.find(c=>c.characterId===field);return property?member?.[property as keyof NonNullable<typeof member>]:member;}
 if(group==='audioPlan')return doc.audioPlan?.[field as keyof NonNullable<MasterStoryDraft['audioPlan']>];
 if(group==='narrative')return doc.narrative[field as keyof typeof doc.narrative];
 if(group==='continuity')return doc.bible.continuity[field as keyof typeof doc.bible.continuity];
 return doc[group as 'title'|'creativeIntent'];
}
function journalText(value:unknown,field:string):string{
 if(field==='timing'){const content=value as ReturnType<typeof timing>,rate=content.output.frameRate;return 'Total duration: '+formatStoryDuration(content.output.durationFrames,rate)+'\n'+content.shots.map((shot,i)=>'Shot '+(i+1)+': '+formatStoryDuration(shot.frames,rate)+' · '+formatStoryRange(shot.start,shot.frames,rate)+' · '+shot.frames+' frames').join('\n');}
 if(field==='sequence'){const content=value as ReturnType<typeof sequence>;return `${content.scenes.length} scenes · ${content.shots.length} shots\n`+content.scenes.map((scene,i)=>`Scene ${i+1}: ${scene.title} — ${scene.intent}`).join('\n')+'\n'+content.timing.shots.map((shot,i)=>`Shot ${i+1}: ${shot.frames} frames at ${shot.start}`).join('\n');}
 return changeText(value);
}
export const directorChangeStale=(doc:MasterStoryDraft,row:DirectorChange)=>!same(currentValue(doc,row),row.before);
/** Resume only when saved content is an already-applied subset of this same proposal. */
export function canResumeDirectorProposal(original:MasterStoryDraft,current:MasterStoryDraft,candidate:MasterStoryDraft):boolean{
 if([current,candidate].some(doc=>doc.id!==original.id||doc.ownerId!==original.ownerId||doc.projectId!==original.projectId)||!same(current.upstream,original.upstream))return false;
 const proposed=directorChanges(original,candidate),saved=directorChanges(original,current);
 if(saved.some(row=>!proposed.some(change=>change.key===row.key&&same(change.after,row.after))))return false;
 try{const trial=saved.length?applyDirectorChanges(original,candidate,saved,'Resume reviewed changes',INITIAL_STORY_LIMITS):original;return same(directorEffectiveProperties(trial),directorEffectiveProperties(current));}catch{return false;}
}
/** Spoken copy and its timing must be applied together when either is removed or replaced. */
export function relatedDirectorChanges(doc:MasterStoryDraft,candidate:MasterStoryDraft,rows:DirectorChange[]):DirectorChange[]{
 const selected=new Map(rows.map(row=>[row.key,row])),available=directorChanges(doc,candidate);
 for(const row of rows)if(row.scope==='shot'&&['narration','narrationTiming'].includes(row.field))for(const related of available)if(related.scope==='shot'&&related.targetId===row.targetId&&['narration','narrationTiming'].includes(related.field)&&!selected.has(related.key))selected.set(related.key,related);
 return [...selected.values()];
}
export function applyDirectorChanges(doc:MasterStoryDraft,candidate:MasterStoryDraft,rows:DirectorChange[],instruction:string,limits:StoryReleaseLimits):MasterStoryDraft{
 rows=relatedDirectorChanges(doc,candidate,rows);
 if(!rows.length||doc.id!==candidate.id||doc.ownerId!==candidate.ownerId||rows.some(r=>directorChangeStale(doc,r)))throw Error('The affected detail changed. Request a fresh refinement before applying it.');
 const allowed=new Map(directorChanges(doc,candidate).map(r=>[r.key,r]));if(rows.some(r=>!allowed.has(r.key)||!same(allowed.get(r.key)?.after,r.after)))throw Error('The reviewed change no longer matches this proposal.');
 const next=structuredClone(doc);next.version=doc.version+1;
 for(const row of rows){const [group,field,property]=row.field.split('.');if(group==='sequence'){next.scenes=structuredClone(candidate.scenes);next.shots=structuredClone(candidate.shots);next.timeline=structuredClone(candidate.timeline);next.bible=structuredClone(candidate.bible);}else if(group==='timing'){const transitions=next.timeline.transitions;next.timeline=structuredClone(candidate.timeline);next.timeline.transitions=transitions;}else if(group==='transitionAfter'){const item=next.timeline.tracks[0].items.find(item=>item.binding.shot.id===row.targetId)!;next.timeline.transitions=[...next.timeline.transitions.filter(join=>join.fromItemId!==item.id),...structuredClone(candidate.timeline.transitions.filter(join=>join.fromItemId===item.id))];}else if(group==='castMember'){const shot=next.shots.find(s=>s.id===row.targetId)!;shot.cast??=[];const prior=shot.cast.find(c=>c.characterId===field);if(property&&prior)Object.assign(prior,{[property]:row.after});else if(!property){shot.cast=shot.cast.filter(c=>c.characterId!==field);shot.cast.push(structuredClone(row.after) as NonNullable<typeof shot.cast>[number]);}}else {const target:object=row.scope==='scene'?next.scenes.find(s=>s.id===row.targetId)!:row.scope==='shot'?group==='cinematography'?next.shots.find(q=>q.id===row.targetId)!.cinematography:next.shots.find(q=>q.id===row.targetId)!:group==='audioPlan'?(next.audioPlan??={musicDirection:'',soundDesign:'',continuityRules:[],voices:[]}):group==='narrative'?next.narrative:group==='continuity'?next.bible.continuity:next;if(row.after===undefined)Reflect.deleteProperty(target,field??group);else Object.assign(target,{[field??group]:structuredClone(row.after)});}}
 if(rows.some(row=>row.field==='continuity.productionStyle')&&next.input)next.input.productionStyle=structuredClone(next.bible.continuity.productionStyle);
 if(rows.some(row=>row.field==='continuity.style')&&next.input){next.input.style=next.bible.continuity.style;if(next.input.context?.inferredFields)next.input.context.inferredFields=next.input.context.inferredFields.filter(field=>field!=='style');}
 const appliedAt=new Date().toISOString(),proposalHash=storyFingerprint(candidate);
 const edits:StoryDirectorEdit[]=rows.map(row=>({id:crypto.randomUUID(),appliedAt,appliedRevision:next.version,proposalHash,instruction:instruction.slice(0,12000),scope:row.scope,targetId:row.targetId,label:row.label,field:row.field,before:journalText(row.before,row.field),after:journalText(row.after,row.field)}));
 if(edits.some(e=>e.before.length>12000||e.after.length>12000))throw Error('This change is too large for field review. Refine one scene or shot at a time.');
 next.directorEdits=[...(doc.directorEdits??[]),...edits].slice(-60);
 const durations=new Map(next.timeline.tracks[0].items.map(i=>[i.binding.shot.id,i.durationFrames]));synchronizeStory(next,durations);
 return validateMasterStory(next,next.ownerId,limits,{resolve:(ref,owner)=>owner===next.ownerId?[...doc.sources,...doc.upstream].find(s=>storyFingerprint(s)===storyFingerprint(ref)):undefined});
}
export function recentDirectorEdits(doc:MasterStoryDraft,scope:'story'|'direction'|'scene'|'shot',id:string){return (doc.directorEdits??[]).filter(e=>scope==='story'||(e.scope==='story'||e.scope==='direction')||e.scope===scope&&e.targetId===id||scope==='scene'&&e.scope==='shot'&&doc.shots.some(q=>q.id===e.targetId&&q.sceneId===id)).slice(-12).reverse();}
