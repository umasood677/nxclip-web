import {resolveRefinementIntent} from '@/lib/storyCore/contracts/refinement-policy';
import {directorAudioPolicy} from '@/lib/storyCore/contracts/director-audio';
import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryDirectorRequest} from '@/lib/storyCore/contracts/director';
import {productionStyleChanges,productionStyleSelection,type ProductionStyleSelection} from '@/lib/storyCore/contracts/production-style';
import {DIRECTOR_GUIDANCE} from './directorGuidance';
import {narrationLineRefinementInstruction,type NarrationLineTarget} from './narrationLineRefinement';
import {narrationTimingRepairInstruction,type NarrationTimingResolution} from '@/lib/storyCore/contracts/audio';
export type DirectorCategory='Story'|'Audio'|'Motion'|'Performance'|'Visual';
export const DIRECTOR_CATEGORIES:DirectorCategory[]=['Story','Audio','Motion','Performance','Visual'];
const audio=['Audio guidance','Improve narration','Add emotional depth to voice','Add character dialogue','Change voice treatment','Improve sound design','Make narration more cinematic','Shorten dialogue','Remove narration'];
const motion=['Camera Movement','Environmental Motion','Cinematic Movement','Motion Realism','Animation Pacing','Motion guidance','Refine motion','Pacing','Transitions'];
const performance=['Character Performance','Emotional Expression','Character performance','Emotional depth'];
export function directorCategory(action:string):DirectorCategory{return ['Improve storytelling','Narrative clarity','Narrative continuity','Cinematic storytelling'].includes(action)?'Story':audio.includes(action)||/audio|narration|dialogue|voice|sound/i.test(action)?'Audio':motion.includes(action)?'Motion':performance.includes(action)?'Performance':'Visual';}
export function directorObjectiveLabel(action:string){const label=({'Make narration more cinematic':'Cinematic narration','Add emotional depth to voice':'Emotional voice delivery','Add character dialogue':'Character dialogue','Change voice treatment':'Voice treatment','Improve sound design':'Sound design','Audio guidance':'Audio direction'} as Record<string,string>)[action]??action;return label.replace(/\s([A-Z])/g,(_,letter:string)=>' '+letter.toLowerCase());}

export function directorObjectives(stage:'production'|'storyboard'|'directions',foundation?:'character'|'environment'|'product'|string):string[]{
 if(stage==='production')return ['Improve narration','Make narration more cinematic','Add emotional depth to voice','Add character dialogue','Change voice treatment','Improve sound design','Shorten dialogue','Remove narration','Audio guidance','Camera Movement','Environmental Motion','Cinematic Movement','Motion Realism','Animation Pacing','Character Performance','Emotional Expression','Visual Continuity'];
 if(foundation==='character')return ['Character appearance','Wardrobe design','Character performance','Visual consistency','Emotional depth','Lighting and colour'];
 if(foundation==='environment')return ['Environment design','Visual consistency','Spatial continuity','Lighting and colour','Motion guidance','Narrative continuity'];
 if(foundation==='product')return ['Visual composition','Visual consistency','Lighting and colour'];
 if(foundation)return ['Visual composition','Cinematography','Character performance','Emotional depth','Environment continuity','Narrative clarity','Spatial continuity','Lighting and colour','Motion guidance','Pacing','Transitions','Audio guidance'];
 if(stage==='storyboard')return ['Visual composition','Cinematography','Character performance','Emotional depth','Wardrobe continuity','Environment continuity','Narrative clarity','Spatial continuity','Cinematic storytelling','Lighting and colour','Motion guidance','Pacing','Transitions',...audio];
 return ['Visual direction','Cinematography','Emotional depth','Refine motion','Continuity','Pacing','Transitions'];
}
/** Compose at the existing authorization boundary. The editable draft is never rewritten. */
export function composeDirectorGuidance({actions,guidance,line,timing}:{actions:string[];guidance:string;line?:NarrationLineTarget;timing?:NarrationTimingResolution}){
 return [...actions.map(action=>`${action}. ${DIRECTOR_GUIDANCE[action]??''}`),guidance.trim(),line?narrationLineRefinementInstruction(line):timing?narrationTimingRepairInstruction(timing):''].filter(Boolean).join('\n\n');
}
export function directorNarrationTargets(scope:'story'|'scene'|'shot'|'shots',shotId:string,sceneId:string,line?:NarrationLineTarget,timing?:NarrationTimingResolution){
 const lineTarget=line&&(scope==='scene'&&sceneId===line.sceneId||scope==='shot'&&shotId===line.shotId)?line:undefined;
 const timingTarget=!lineTarget&&timing&&(scope==='scene'&&sceneId===timing.sceneId||scope==='shot'&&sceneId===timing.sceneId)?timing:undefined;
 return {lineTarget,timingTarget};
}

/** Same immutable request contract, isolated so scope and authorization inputs can be verified provider-free. */
export function buildDirectorRefinementRequest({document,scope,instruction,style,line,timing,narrationMode,requestId=crypto.randomUUID()}:{document:MasterStoryDraft;scope:NonNullable<StoryDirectorRequest['scope']>;instruction:string;style?:ProductionStyleSelection;line?:NarrationLineTarget;timing?:NarrationTimingResolution;narrationMode?:NonNullable<StoryDirectorRequest['audioRefinement']>['narrationMode'];requestId?:string}):StoryDirectorRequest{
 if(!document.input)throw Error('Reopen the saved creative input before refinement.');
 const request:StoryDirectorRequest={userId:document.ownerId,projectId:document.projectId,storyId:document.id,requestId,action:'refine',current:document,expectedHash:storyFingerprint(document),input:document.input,scope,instruction,
  ...(line?{narrationLineRefinement:{lineId:line.lineId}}:timing?{narrationTimingRepair:{lineId:timing.lineId}}:{}),
  ...(style&&(!instruction.trim()||productionStyleChanges(productionStyleSelection(document.bible.continuity),style))?{productionStyle:style}:{})};
 const structured=narrationMode==='by-scene'||narrationMode==='by-shot';
 if(structured&&(style||line||timing||!resolveRefinementIntent(instruction,scope).allowedProperties.every(property=>property==='audio')))throw Error('Choose narration-only planning before changing its shot or scene structure.');
 const audioRefinement=structured?{focus:'narration' as const,timing:'redistribute' as const}:!line&&!timing?directorAudioPolicy(request):undefined,mode=narrationMode==='fixed-slots'&&/\b(?:remove|delete)\b[^.!\n]{0,80}\bnarration\b/i.test(instruction)?undefined:narrationMode;return {...request,...(audioRefinement?{audioRefinement:{...audioRefinement,...(mode?{narrationMode:mode}:{}),...(mode==='delivery-only'?{timing:'locked' as const}:{})}}:{})};
}

export const canonicalDirectorObjective=(action:string)=>action==='Refine audio direction'?'Audio guidance':action;
