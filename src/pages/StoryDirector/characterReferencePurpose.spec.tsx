import React from 'react';
import {test} from 'node:test';import assert from 'node:assert/strict';import {renderToStaticMarkup} from 'react-dom/server';
import {CharacterReferencePurposeControl} from './CharacterReferencePurposeControl';
import {attachComposerSource,initialComposerInput,saveComposerDraft,readComposerDraft,planningComposerInput,type StorySourceOption} from './storyComposerContext';
const asset:StorySourceOption={id:'face',title:'Character image',mediaType:'image',reference:{kind:'content',id:'face',version:1,contentHash:'a'.repeat(64),policy:'pinned'}};
test('new character attachments require an explicit purpose and persist selection through refresh',()=>{
 let input=attachComposerSource(initialComposerInput(),asset,[asset],'character');assert.equal(input.context?.referenceRoles[0].characterPurpose,undefined);assert.throws(()=>planningComposerInput(input,'original',[asset]),/Choose a purpose/);
 input={...input,idea:'A personal journey',context:{...input.context!,referenceRoles:[{...input.context!.referenceRoles[0],characterPurpose:'facial_identity',characterName:'Elodie'}]}};
 const values=new Map<string,string>(),storage={setItem:(k:string,v:string)=>values.set(k,v),getItem:(k:string)=>values.get(k)??null};saveComposerDraft('owner',input,storage,[asset]);const restored=readComposerDraft('owner',storage)!;assert.equal(restored.context?.referenceRoles[0].characterPurpose,'facial_identity');assert.equal(restored.context?.referenceRoles[0].characterName,'Elodie');assert.equal(planningComposerInput(restored,'original',[asset]).context?.referenceRoles[0].characterPurpose,'facial_identity');
});
test('three visual choices show no preselection for legacy or incomplete references',()=>{
 const binding={kind:'content' as const,id:'face',role:'character' as const};const html=renderToStaticMarkup(<CharacterReferencePurposeControl binding={binding} disabled={false} onChange={()=>{}}/>);assert.equal((html.match(/aria-pressed="false"/g)??[]).length,3);assert.match(html,/Facial identity only/);assert.match(html,/Wardrobe only/);assert.match(html,/Full character appearance/);assert.match(html,/purpose unspecified/);
});
