import type {StoryCreativeInput} from '@/lib/storyCore/contracts/planning';
export const suggestionFields = [['idea','Creative idea'],['motionDirection','Visual & motion direction'],['title','Story title'],['objective','Purpose'],['audience','Audience'],['style','Creative style']] as const;
export function directorInstruction(actions:string[],text:string):string {
 const focus=[...new Set(actions)].filter(Boolean);
 return [focus.length?'Creative focus: '+focus.join('; ')+'.':'',text.trim()?'Additional instructions: '+text.trim():'','Use my current creative idea, selected reference roles and Brand Kit context. Preserve explicit custom direction, identity and exact wording.'].filter(Boolean).join('\n');
}
export function suggestionChanges(current:StoryCreativeInput,candidate:StoryCreativeInput){
 return suggestionFields.filter(([key])=>current[key]!==candidate[key]).map(([key,label])=>({key,label,before:current[key],after:candidate[key]}));
}

/** Bounded planning preferences travel through the existing approved creative-context contract. */
export const DIRECTOR_FOCUS=[
 {id:'storytelling',label:'Storytelling',instruction:'Build a clear opening, meaningful progression and a satisfying ending.'},
 {id:'visual',label:'Visual direction',instruction:'Develop coherent composition, lighting and atmosphere consistent with the selected production style.'},
 {id:'cinematography',label:'Cinematography',instruction:'Use purposeful framing and cinematic camera choices that serve the narrative.'},
 {id:'emotion',label:'Emotional depth',instruction:'Show believable emotional progression through actions and character reactions.'},
 {id:'motion',label:'Motion',instruction:'Plan motivated subject and camera movement, avoiding movement for its own sake.'},
 {id:'continuity',label:'Continuity',instruction:'Maintain consistent characters, environments, products and visual details across scenes and shots.'},
 {id:'pacing',label:'Pacing',instruction:'Balance scene and shot durations to support the requested story length.'},
] as const;
export type DirectorFocusId=typeof DIRECTOR_FOCUS[number]['id'];
const prefix='Director focus [';
export function isDirectorPreference(value:string):boolean{return DIRECTOR_FOCUS.some(focus=>value.startsWith(prefix+focus.id+']: '));}
