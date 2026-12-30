import type {CatalogAudioAsset} from '@/services/audioCatalogApi';

// Rank only the accessible catalog response. Never expand it with handover IDs.
const cues = [
  [/science fiction|sci.fi|spacecraft/, 'electronic atmospheric'],
  [/introspective|reflective|emotional storytelling/, 'tender reflective piano'],
  [/adventure|playful|animated commercial/, 'playful acoustic'],
  [/luxury|product reveal/, 'minimal relaxed'],
  [/documentary|naturalistic/, 'sparse understated'],
  [/suspense|ominous/, 'tension restrained'],
  [/nature|landscape/, 'calm expansive'],
  [/whip pan|swipe/, 'whoosh'],
  [/hard cut|title slam|impact/, 'hit impact'],
] as const;
function tokens(text:string){return text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)}

function reviewedFit(asset:CatalogAudioAsset,brief:string,duration:number,speech:boolean){
   const tags=asset.metadata.manuallyReviewed as (NonNullable<CatalogAudioAsset['metadata']['manuallyReviewed']>&{
     cinematicTags?:string[];narrationCompatibility?:string;audibleSpeech?:boolean;atmosphere?:string;
     environment?:string;pacing?:string;crossfadeMs?:number;
   })|undefined;
   if(!tags||asset.warnings?.length||!Number.isFinite(duration)||duration<=0)return undefined;
   const bed=asset.category==='music'||asset.category==='ambience';
   const length=asset.metadata.measured?.durationMs??0;
   const loop=tags.loopSuitability==='seamless'||(tags.loopSuitability==='needs-crossfade'&&
     (tags.crossfadeMs??0)>0&&(tags.crossfadeMs??0)<length);
   if(bed&&length<duration&&!loop)return undefined;
   if(speech&&(tags.audibleSpeech||tags.instrumental===false||
      (bed&&!/^(yes|compatible|good|suitable)$/i.test(tags.narrationCompatibility??''))))return undefined;
   if(asset.category==='ambience'&&/documentary|authentic location/.test(brief)&&
     (asset.suggested as {origin?:string}|null)?.origin==='synthesized')return undefined;
   return {tags,bed,length};
}

export function rankPublishedAudio(items:CatalogAudioAsset[],context:string,duration:number,current:string[],speech:boolean){
 const brief=context.toLowerCase();
 const words=new Set(tokens(brief));
 for(const [pattern,terms] of cues)if(pattern.test(brief))tokens(terms).forEach(term=>words.add(term));
 const energetic=/fast cuts|rapid|chase|energetic|high energy/.test(brief);
 const quiet=/slow|long takes|reflective|calm|low energy/.test(brief);
 const desired=energetic===quiet?undefined:energetic?'high':'low';
 return items.map(asset=>{
   const skip={asset,score:0};
   const eligible=reviewedFit(asset,brief,duration,speech);
   if(!eligible)return skip;
   const {tags,bed,length}=eligible;
   const labels=[...tags.moods,...tags.genres,...tags.cinematicTags??[],tags.atmosphere,tags.environment,tags.pacing];
   const matches=new Set(labels.flatMap(v=>typeof v==='string'?tokens(v):[]).filter(v=>v.length>2&&words.has(v))).size;
   if(!matches)return skip;
   const score=matches*3+(current.includes(asset.id)?5:0)+(desired===tags.energy?2:0)+
      (bed&&length>=duration?1:0)+(speech&&tags.instrumental?2:0);
   return {asset,score};
 }).sort((a,b)=>b.score-a.score||a.asset.id.localeCompare(b.asset.id)).map((entry,i)=>({...entry,suggested:i===0&&entry.score>0}));
}

type Focus = Record<CatalogAudioAsset['category'], string>;
const related = [
  'city urban metropolitan downtown traffic street',
  'rain rainfall rainy raindrops storm drizzle',
  'noir mysterious suspense dark tension ominous',
  'introspective reflective melancholy melancholic tender emotional',
  'atmospheric ambient synth electronic synthesizer',
  'gentle soft subtle quiet calm restrained',
  'swipe whip whoosh swoosh swish',
  'impact slam hit hits thud',
  'dissolve crossfade swell fade',
  'footsteps heels walking footstep',
] as const;
// Match complete scenario cues, not a single generic word such as 'product'.
function matchesScenario(label:string,brief:string){
 const aliases:Record<string,RegExp>={
  'Instagram Reels':/\breels?\b/i, 'TikTok videos':/\btik\s?tok\b/i,
  'YouTube Shorts':/\byoutube shorts?\b/i, 'Memes':/\bmemes?\b/i,
  'ASMR product demonstrations':/\basmr\b|satisfying (?:sounds?|taps?)/i,
  'Beat-synchronized montages':/beat[- ]sync|cut to (?:the )?beat/i
 };
 if(Object.hasOwn(aliases,label))return aliases[label].test(brief);
 const terms=tokens(label).filter(term=>!['and','modern','advertisements','videos'].includes(term));
 const words=new Set(tokens(brief).map(term=>term.replace(/s$/,'')));
 return terms.length>0&&terms.every(term=>words.has(term.replace(/s$/,'')));
}
const ignore = new Set('and the with this that from under scene story sound audio music cinematic background effects only voice narration during into shot transition through using for over'.split(' '));
function meaningful(value:string){
 return new Set(tokens(value).filter(word=>word.length>2&&!ignore.has(word)));
}
function matchTerms(labels:Set<string>,text:string){
 const terms=meaningful(text);
 const direct=[...labels].filter(term=>terms.has(term));
 const relatedMatches=related.flatMap(group=>{
   const words=group.split(' ');
   const label=words.find(word=>labels.has(word));
   return label&&words.some(word=>terms.has(word))&&!words.some(word=>direct.includes(word))?[label]:[];
 });
 return {words:[...direct,...relatedMatches],weight:direct.length*4+relatedMatches.length*2};
}

/** Only use results returned by the creator catalog. Local draft matches are listening leads only. */
export function pickerRecommendations(items:CatalogAudioAsset[], focus:Focus, context:string, duration:number, current:string[], speech:boolean){
 if(!Number.isFinite(duration)||duration<=0)return [];
 const candidates=items.flatMap(asset=>{
   if(!asset.previewPath||asset.warnings?.length)return [];
   const reviewed=asset.metadata.manuallyReviewed;
   const draft=!reviewed&&asset.uatOnly;
   const tags=(reviewed??(draft?asset.suggested:null)) as Record<string,unknown>|undefined;
   if(!tags||tags.audibleSpeech===true||tags.speech===true||tags.speechReview==='Presence unresolved.')return [];
   const bed=asset.category==='music'||asset.category==='ambience';
   const length=asset.metadata.measured?.durationMs??0;
   if(!Number.isFinite(length)||length<=0||(!bed&&length>duration))return [];
   if(draft&&bed&&length<duration)return [];
   if(speech&&tags.instrumental===false)return [];
   const primary=focus[asset.category];
   const brief=primary+' '+context;
   if(asset.category==='ambience'&&/documentary|authentic location/i.test(brief)&&
      (asset.suggested as {origin?:string}|null)?.origin==='synthesized')return [];
   const scenario=draft&&Array.isArray(tags.scenarios)?tags.scenarios.find((label):label is string=>typeof label==='string'&&matchesScenario(label,brief)):undefined;
   if(speech&&bed&&draft&&tags.narrationCompatibility==='weak')return [];
   const labels=meaningful([asset.title,tags.moods,tags.genres,tags.cinematicTags,tags.atmosphere,tags.environment,
     tags.environmentType,tags.weather,tags.instrumentation,tags.subcategory,tags.storyTypes,tags.cinematicApplication,tags.pacing,tags.platforms,tags.placement,tags.emotionalProgression].flat().filter(v=>typeof v==='string').join(' '));
   const main=matchTerms(labels,primary), extra=matchTerms(labels,context);
   if(!scenario&&!main.weight&&(!bed||!extra.weight||primary.trim()))return [];
   const reasons=(main.weight?main:extra).words.slice(0,scenario?1:3);
   if(scenario)reasons.unshift(scenario);
   if(reviewed&&!reviewedFit(asset,brief.toLowerCase(),duration,speech))return [];
   const energy=tags.energy??tags.intensity;
   const fitsEnergy=energy==='low'?/slow|soft|calm|reflective|subtle/i.test(brief):energy==='high'&&/chase|rapid|energetic|fast/i.test(brief);
   const continuity=bed&&current.includes(asset.id);
   const score=(scenario?16:0)+main.weight*3+Math.min(extra.weight,6)+(fitsEnergy?2:0)+(continuity?5:0)+(reviewed?6:0)+(length>=duration&&bed?2:0);
   if(continuity)reasons.push('continues existing track');
   if(bed)reasons.push(length>=duration?'covers duration':'needs looping');
   if(speech&&bed)reasons.push(reviewed?'speech compatible':'check under speech');
   return [{asset,score,reason:reasons.join(' · '),draft:!!draft}];
 }).sort((a,b)=>b.score-a.score||a.asset.id.localeCompare(b.asset.id));
 const seen=new Set<string>();
 const distinct=candidates.filter(({asset})=>{
   if(seen.has(asset.category))return false;
   seen.add(asset.category);
   return true;
 });
 return [...distinct,...candidates.filter(item=>!distinct.includes(item))].slice(0,3);
}
