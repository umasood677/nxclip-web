import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {canAttachImageReference,imageReferenceCompatible,imageReferencePreviewKeys,imageReferenceQuery,selectedImageReferences,findImageReferenceSource} from './imageStoryReferences';
import {ImageStoryReferencesGallery} from './ImageStoryReferencesGallery';
import {ImageStoryReferenceCard} from './ImageStoryReferenceCard';
import {attachComposerSource,initialComposerInput,primaryComposerSource,referenceKey,removeComposerSource,type StorySourceOption} from './storyComposerContext';
import type {LibraryItem} from '@/services/contentLibraryApi';

const asset:LibraryItem={id:'owned',kind:'asset',source:{kind:'content',id:'owned'},title:'A portrait',mediaType:'image',contentKind:'image',studio:'uploads',origin:'upload',status:'generated',createdAt:'2026-12-16',mediaPath:'/content/owned/media',thumbnailPath:'/content/library/assets/owned/thumbnail',aspectRatio:'9:16'};
const source:StorySourceOption={id:'owned',title:asset.title,mediaType:'image',mediaPath:asset.mediaPath,reference:{kind:'content',id:'owned',version:1,contentHash:'a'.repeat(64),policy:'latest'}};
const noAction=()=>{throw Error('A rendering test must never invoke a provider or mutate attachments');};

test('default uploads, explicit cross-studio search and project collections use existing paged library filters',()=>{
 const base={studio:'uploads' as const,search:'',allAssets:false};assert.deepEqual(imageReferenceQuery(base),{studio:'uploads',view:'assets',category:'all',status:'all',q:'',sort:'newest',mediaType:undefined,projectId:undefined,referenceContext:'image-story',referenceBrandKitId:undefined,referenceDirectionId:undefined,referencePurpose:undefined});
 assert.equal(imageReferenceQuery({...base,studio:'story'}).view,'collections');assert.equal(imageReferenceQuery({...base,studio:'ad'}).view,'collections');
 for(const studio of ['all','image','meme','clip','other'] as const)assert.equal(imageReferenceQuery({...base,studio}).view,'assets');
 assert.equal(imageReferenceQuery({...base,studio:'story',search:'Elijah'}).view,'assets');assert.equal(imageReferenceQuery({...base,studio:'story',media:'video'}).view,'assets');
 const query=imageReferenceQuery({...base,studio:'story',collection:{...asset,kind:'collection',project:{id:'project',title:'A story'}},directionId:'direction',purpose:'concept'});assert.equal(query.projectId,'project');assert.equal(query.referenceDirectionId,'direction');assert.equal(query.referencePurpose,'concept');
});
test('audio, collections, inaccessible files and incompatible native sources cannot be attached as references',()=>{
 assert.ok(imageReferenceCompatible(asset));assert.ok(imageReferenceCompatible({...asset,mediaType:'video',contentKind:'clip'}));
 for(const item of [{...asset,mediaType:'audio' as const},{...asset,kind:'collection' as const},{...asset,mediaPath:undefined},{...asset,status:'processing'},{...asset,source:{kind:'ad-creative' as const,id:'owned'}}])assert.ok(!imageReferenceCompatible(item));
 assert.ok(!imageReferenceCompatible({...asset,source:{kind:'brand-asset',id:'owned'}}));assert.ok(imageReferenceCompatible({...asset,source:{kind:'brand-asset',id:'owned'}},'selected-kit'));
});
test('attachment resolves the exact owner-checked canonical source instead of constructing a snapshot from library metadata',()=>{
 assert.equal(findImageReferenceSource(asset,[source]),source);assert.throws(()=>findImageReferenceSource(asset,[{...source,reference:{...source.reference,id:'somebody-else'}}]),/unavailable/);
 const branded={...asset,source:{kind:'brand-asset' as const,id:'owned'}};assert.throws(()=>findImageReferenceSource(branded,[{...source,brandKitId:'different-kit',reference:{...source.reference,kind:'brand-asset'}}],'selected-kit'),/unavailable/);
});
test('clips retain browsing and preview without advertising unsupported paid Image to Story attachment',()=>{
 const video={...asset,mediaType:'video' as const,contentKind:'clip' as const};assert.ok(imageReferenceCompatible(video));assert.ok(!canAttachImageReference(video));assert.throws(()=>findImageReferenceSource(video,[{...source,mediaType:'clip'}]),/preview only/);
 const html=renderToStaticMarkup(<ImageStoryReferenceCard item={video} selected={false} pending={false} disabled={false} visible previewing={false} onAttach={noAction} onPreview={noAction} onBrowse={noAction} reportRatio={noAction}/>);assert.ok(html.includes('Preview only'));assert.ok(html.includes('Preview A portrait'));assert.ok(!html.includes('Add reference A portrait'));
});
test('selection, original primary, full prompt and character purpose do not depend on gallery navigation or indexes',()=>{
 let input=attachComposerSource({...initialComposerInput('image'),idea:'Keep this complete original idea.'},source,[source],'character');input.context!.referenceRoles[0].characterPurpose='facial_identity';
 const other={...source,id:'second',reference:{...source.reference,id:'second'}},sources=[source,other];input=attachComposerSource(input,other,sources);const before=structuredClone(input);
 for(const studio of ['story','ad','uploads','all'] as const){imageReferenceQuery({studio,search:'unrelated',media:'video',allAssets:true});assert.deepEqual(selectedImageReferences(input.sources,sources).map(value=>referenceKey(value.ref)),['content:owned','content:second']);}
 assert.equal(primaryComposerSource(input,'image',sources)?.id,'owned');assert.deepEqual(input,before);
 const after=removeComposerSource(input,other.reference,sources);assert.equal(after.idea,input.idea);assert.equal(after.context?.referenceRoles[0].characterPurpose,'facial_identity');assert.equal(primaryComposerSource(after,'image',sources)?.id,'owned');
 const third={...source,id:'third',reference:{...source.reference,id:'third'}};input=attachComposerSource(input,third,[...sources,third]);assert.throws(()=>attachComposerSource(input,{...source,id:'fourth',reference:{...source.reference,id:'fourth'}},[...sources,third]),/up to 3 images/);
});
test('three concurrent previews remain bounded to visible clips and all stop when previews are disabled',()=>{
 const keys=['a','b','c','d','offscreen'],visible=new Set(['a','b','c','d']);assert.deepEqual([...imageReferencePreviewKeys(keys,visible,true)],['a','b','c']);assert.deepEqual([...imageReferencePreviewKeys(keys,visible,false)],[]);assert.deepEqual([...imageReferencePreviewKeys(keys,new Set(['d']),true)],['d']);
});
test('gallery stays inline with the same navigation, count, upload and filters, without rendering an audio option',()=>{
 const html=renderToStaticMarkup(<ImageStoryReferencesGallery references={[source.reference]} sources={[source]} disabled={false} uploadEpoch={0} onResolved={noAction} onSelect={noAction} onRemove={noAction} onUpload={noAction} onCancelReplacement={noAction}/>);
 for(const label of ['Image to Story references','My Uploads','Image Studio','Meme Studio','Clip Studio','Ad Studio','AI Story Engine','Other Content','Selected (','Upload image','Reference media filter','Search reference library','Refresh reference results'])assert.ok(html.includes(label),label);
 assert.ok(html.includes('isr-viewport'));assert.ok(!html.includes('role="dialog"'));assert.ok(!html.includes('<option value="audio"'));assert.ok(!html.includes('Load more'));
});
test('preview and attach are distinct controls, with green Added and direct canonical removal affordances',()=>{
 const html=renderToStaticMarkup(<ImageStoryReferenceCard item={asset} selected pending={false} disabled={false} visible previewing={false} onAttach={noAction} onPreview={noAction} onBrowse={noAction} reportRatio={noAction}/>);
 assert.ok(html.includes('aria-label="Preview A portrait"'));assert.ok(html.includes('aria-label="Remove reference A portrait"'));assert.ok(html.includes('is-added'));assert.ok(html.includes('Added'));assert.ok(!html.includes('<video'));
});
