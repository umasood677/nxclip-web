import type {StoryCreativeInput} from '@/lib/storyCore/contracts/planning';
import {composerContext} from './storyComposerContext';

import {DIRECTOR_FOCUS,isDirectorPreference,type DirectorFocusId} from './directorSuggestion';
export {DIRECTOR_FOCUS,isDirectorPreference,type DirectorFocusId} from './directorSuggestion';
const prefix='Director focus [';
export function selectedDirectorFocus(input:StoryCreativeInput):DirectorFocusId[]{return DIRECTOR_FOCUS.filter(focus=>input.context?.additionalRestrictions?.some(value=>value.startsWith(prefix+focus.id+']: '))).map(focus=>focus.id);}
export function withDirectorFocus(input:StoryCreativeInput,ids:readonly DirectorFocusId[]):StoryCreativeInput{
 const context=composerContext(input,input.context?.creationMode??'original');
 const personal=context.additionalRestrictions.filter(value=>!isDirectorPreference(value));
 const preferences=DIRECTOR_FOCUS.filter(focus=>ids.includes(focus.id)).map(focus=>prefix+focus.id+']: '+focus.instruction);
 if(personal.length+preferences.length>50)throw Error('Use up to 50 combined creative preferences and boundaries.');
 return {...input,context:{...context,additionalRestrictions:[...personal,...preferences]}};
}
