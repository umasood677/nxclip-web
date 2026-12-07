import type {StoryCreativeInput} from '@/lib/storyCore/contracts/planning';
import {referenceKey,type StorySourceOption} from './storyComposerContext';

export function isStorySourceConflict(error:unknown){const value=error as {code?:string;message?:string};return value?.code==='STORY_SOURCE_CHANGED'||/selected source changed|selected reference changed/i.test(value?.message??'');}
/** Called only after explicit review. Never drops an unavailable or differently owned source. */
export function applyReviewedStorySources(input:StoryCreativeInput,assets:StorySourceOption[]):StoryCreativeInput {
 const sources=input.sources.map(ref=>{const asset=assets.find(a=>referenceKey(a.reference)===referenceKey(ref));if(!asset)throw Error('One reference is unavailable. Remove or replace it in References before continuing.');return asset.reference;});
 return {...input,sources};
}
