import {characterReferenceConstraints} from '@/lib/storyCore/contracts/character-reference';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import type {StorySourceOption} from './storyComposerContext';

export type ReferenceRecovery={directionId:string;shotIds:string[];shotLabel:string;referenceId?:string;subjectId?:string;referenceLabel:string;message:string};
export function referenceRecoveryFromError(error:unknown,direction:MasterStoryDraft,board:StoryProductionWorkspace,shotIds:string[],sources:StorySourceOption[]):ReferenceRecovery|undefined{
 if(!error||typeof error!=='object')return;
 const value=error as {code?:unknown;statusCode?:unknown;message?:unknown;referenceId?:unknown};
 const message=Array.isArray(value.message)?value.message.join(' '):typeof value.message==='string'?value.message:'';
 if(value.code!=='STORY_REFERENCE_MEDIA_CHANGED'&&!(Number(value.statusCode)===409&&/selected media changed|source or continuity reference changed/i.test(message)))return;
 const selected=[...new Set(shotIds.filter(id=>direction.shots.some(shot=>shot.id===id)))];if(!selected.length)return;
 const referenceId=typeof value.referenceId==='string'?value.referenceId:undefined;
 const authority=referenceId?board.visualAuthorities?.find(item=>item.directionId===direction.id&&item.visual?.id===referenceId&&item.shotIds.some(id=>selected.includes(id))):undefined;
 const binding=referenceId?characterReferenceConstraints(direction.input,direction.bible.characters).find(item=>item.assetId===referenceId):undefined;
 const subjectId=authority?.subjectId??binding?.characterId;
 const subject=direction.bible.characters.find(item=>item.id===subjectId)??direction.bible.locations.find(item=>item.id===subjectId);
 const purpose=authority?.purpose==='wardrobe_only'?'wardrobe':authority?.purpose==='facial_identity'?'facial identity':authority?.purpose==='full_character_appearance'?'appearance':authority?.purpose==='environment'?'environment':'reference';
 const source=referenceId?sources.find(item=>item.reference.id===referenceId):undefined;
 return {directionId:direction.id,shotIds:selected,shotLabel:selected.length===1?direction.shots.find(shot=>shot.id===selected[0])!.title:`${selected.length} selected shots`,referenceId,subjectId,referenceLabel:subject?`${subject.name} · ${purpose}`:source?.title??'Source or continuity reference',message:'A saved reference needs review before generation can continue.'};
}
