import type {StoryCreativeInput} from '@/lib/storyCore/contracts/planning';
export const suggestionFields = [['idea','Creative idea'],['motionDirection','Visual & motion direction'],['title','Story title'],['objective','Purpose'],['audience','Audience'],['style','Creative style']] as const;
export function directorInstruction(actions:string[],text:string):string {
 const focus=[...new Set(actions)].filter(Boolean);
 return [focus.length?'Creative focus: '+focus.join('; ')+'.':'',text.trim()?'Additional instructions: '+text.trim():'','Use my current creative idea, selected reference roles and Brand Kit context. Preserve explicit custom direction, identity and exact wording.'].filter(Boolean).join('\n');
}
export function suggestionChanges(current:StoryCreativeInput,candidate:StoryCreativeInput){
 return suggestionFields.filter(([key])=>current[key]!==candidate[key]).map(([key,label])=>({key,label,before:current[key],after:candidate[key]}));
}
