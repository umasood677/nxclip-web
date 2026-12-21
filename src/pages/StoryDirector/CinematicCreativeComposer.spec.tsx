import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {CinematicCreativeComposer,creativeIdeaWordCount} from './CinematicCreativeComposer';
import {StoryCreativeInputPanel,type StorySourceOption} from './StoryCreativeInputPanel';
import {initialComposerInput,attachComposerSource,saveComposerDraft,readComposerDraft,planningComposerInput} from './storyComposerContext';
import {INITIAL_STORY_LIMITS} from '@/lib/storyCore/contracts/planning';

const references:StorySourceOption[]=Array.from({length:3},(_,index)=>({id:`image-${index}`,title:`An extremely long original filename ${index}.jpg`,mediaType:'image',mediaPath:`/content/image-${index}/media`,reference:{kind:'content',id:`image-${index}`,version:1,contentHash:String(index).repeat(64),policy:'pinned'}}));
const noOperation=()=>{throw Error('Rendering must not change a draft or invoke a provider');};
const longIdea='An elegant woman walks through the neon city.\n\nShe sees a stranger in her reflection, and chooses her authentic self.\n\nKeep the supplied facial identity.';
function input(count=3,idea=longIdea){let value={...initialComposerInput('image'),idea,durationFrames:900,aspect:'16:9'};for(const asset of references.slice(0,count))value=attachComposerSource(value,asset,references,'reference');return value;}
const render=(value=input(),mode:'image'|'original'|'product'='image')=>renderToStaticMarkup(<MemoryRouter><StoryCreativeInputPanel mode={mode} input={value} sources={references} onChange={noOperation} limits={INITIAL_STORY_LIMITS} sourceState="ready" onReload={async()=>references} busy={false} canDevelop onDevelop={noOperation} onRefine={noOperation} onStartNew={noOperation}/></MemoryRouter>);

test('image creation exposes progress and ready review above artwork and the long editor',()=>{
 for(const busy of [true,false]){
  const html=renderToStaticMarkup(<MemoryRouter><StoryCreativeInputPanel mode="image" input={input()} sources={references} onChange={noOperation} limits={INITIAL_STORY_LIMITS} sourceState="ready" onReload={async()=>references} busy={busy} processingLabel="Validating story structure" canDevelop canOpenStory={!busy} developLabel={busy?'Creating Story':'Review Story'} onDevelop={noOperation} onRefine={noOperation}/></MemoryRouter>);
  assert.ok(html.indexOf('cc-operation-status')<html.indexOf('Visual inspiration'));
  assert.ok(html.includes(busy?'Story creation in progress':'Your story is ready'));
  assert.ok(html.includes(busy?'Validating story structure':'Review your story before continuing.'));
 }
});

test('image workflow presents actual attached artwork before the prompt, with bounded names and retained actions',()=>{
 const value=input(),before=structuredClone(value),html=render(value);
 assert.ok(html.indexOf('Visual inspiration')<html.indexOf('<textarea'));
 for(const label of ['Reference 1','Reference 2','Reference 3','Primary image','Add reference','Expand editor','Draft actions','References','Brand Kit','AI Director','Advanced'])assert.ok(html.includes(label),label);
 for(const asset of references){assert.ok(html.includes(`title="${asset.title}"`));assert.ok(html.includes(`Remove ${asset.title}`));assert.ok(html.includes(`Replace ${asset.title}`));assert.ok(html.includes(`Role for ${asset.title}`));}
 assert.equal((html.match(/sd-composer-attachment-image/g)||[]).length,3);assert.equal((html.match(/id="story-creative-idea"/g)||[]).length,1);assert.deepEqual(value,before);
});

test('empty, short and multiline ideas retain optional entry, exact prompt text and original validation limits',()=>{
 for(const idea of ['', 'A quiet discovery.',longIdea]){const html=render(input(1,idea));assert.ok(html.includes('What story do you see in these images?'));assert.ok(html.includes('maxLength="12000"'));assert.ok(!html.includes('required=""'));assert.ok(html.includes('Optional'));assert.ok(html.includes(`${creativeIdeaWordCount(idea)} ${creativeIdeaWordCount(idea)===1?'word':'words'}`));}
 assert.equal(creativeIdeaWordCount(''),0);assert.equal(creativeIdeaWordCount('Hello, world!'),2);assert.equal(creativeIdeaWordCount("Don't lose yourself."),3);
 const value=input(),storageMap=new Map<string,string>(),storage={getItem:(key:string)=>storageMap.get(key)??null,setItem:(key:string,value:string)=>storageMap.set(key,value)};
 saveComposerDraft('isolated-owner',value,storage,references);const reopened=readComposerDraft('isolated-owner',storage)!;assert.equal(reopened.idea,longIdea);assert.deepEqual(reopened.sources,value.sources);assert.equal(planningComposerInput(reopened,'image',references).idea,longIdea);
});

test('the same textarea supplies inline expansion controls with no prompt rewriting or separate editor modal',()=>{
 const html=renderToStaticMarkup(<CinematicCreativeComposer idea={longIdea} onChange={noOperation} disabled={false} modeControl={<span>AI-Assisted</span>} discardDisabled={false} referenceCount={0} references={null} onAddReference={noOperation} onDevelop={noOperation} ready={false}/>);
 assert.equal((html.match(/<textarea/g)||[]).length,1);assert.ok(html.includes('aria-expanded="false"'));assert.ok(html.includes('aria-controls="story-creative-idea"'));assert.ok(!html.includes('role="dialog"'));assert.ok(html.includes(longIdea));
});

test('image character purpose remains explicit, with exactly the existing three supported choices',()=>{
 const value=input(1);value.context!.referenceRoles[0]={...value.context!.referenceRoles[0],role:'character',characterPurposeRequired:true,characterName:'Protagonist'};
 const html=render(value);assert.ok(html.includes('is-compact'));assert.ok(html.includes('Choose purpose'));for(const label of ['Facial identity only','Wardrobe only','Full character appearance'])assert.ok(html.includes(label));assert.ok(html.includes('Character associated with reference'));
 assert.throws(()=>planningComposerInput(value,'image',references),/Choose a purpose/);
});

test('custom mode retains Advanced settings and other entry points keep their accepted composer',()=>{
 const value=input();value.context!.creativeControl='custom';const custom=render(value);assert.ok(custom.includes('Custom Direction'));assert.ok(custom.includes('Creative Preferences'));
 for(const mode of ['original','product'] as const){const html=render(input(),mode);assert.ok(!html.includes('cc-reference-strip'));assert.ok(!html.includes('Expand editor'));assert.ok(html.includes('sd-composer-writing'));assert.ok(html.includes(mode==='original'?'What story do you want to tell?':'Your product. Your story.'));}
});
