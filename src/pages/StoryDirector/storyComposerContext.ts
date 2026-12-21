import {characterReferenceIssues} from '@/lib/storyCore/contracts/character-reference';
import {isDirectorPreference} from './directorSuggestion';
import {PRODUCTION_STYLE_IDS,type ProductionStyleSelection,productionStyleSelection} from '@/lib/storyCore/contracts/production-style';
import {storyFingerprint,validateComposerContext,type StoryCreativeInput,type StoryComposerContext} from '@/lib/storyCore/contracts/planning';
import type {StoryReference} from '@/lib/storyCore/contracts/model';

export type CreationMode=StoryComposerContext['creationMode'];
export type ReferenceRole=StoryComposerContext['referenceRoles'][number]['role'];
export type StorySourceOption={id:string;title:string;mediaType:string;mediaPath?:string;brandKitId?:string;assetRole?:string;thumbnailPath?:string;aspectRatio?:string;originalFilename?:string;reference:StoryReference};
export const referenceKey=(r:Pick<StoryReference,'kind'|'id'>)=>r.kind+':'+r.id;
export function composerContext(input:StoryCreativeInput,mode:CreationMode):StoryComposerContext {
 return {...input.context,creationMode:mode,creativeControl:input.context?.creativeControl??'ai-assisted',originalIdea:input.context?.originalIdea??'',referenceRoles:input.context?.referenceRoles??[],additionalRestrictions:input.context?.additionalRestrictions??[]};
}
export function initialComposerInput(mode:CreationMode='original'):StoryCreativeInput {
 const input:StoryCreativeInput={title:'',idea:'',motionDirection:'',durationFrames:900,aspect:'9:16',style:'auto',productionStyle:{selectedId:'auto'},objective:'',audience:'',sources:[],protectedCopy:[],identityConstraints:[]};
 return {...input,context:composerContext(input,mode)};
}
export function customDirectionCount(input:StoryCreativeInput):number {
 return [...(['title','motionDirection','objective','audience'] as const).filter(key=>!input.context?.inferredFields?.includes(key)).map(key=>input[key]),...input.protectedCopy,...input.identityConstraints,...(input.context?.additionalRestrictions??[]).filter(value=>!isDirectorPreference(value))].filter(s=>s.trim()).length;
}
export function removeComposerSource(input:StoryCreativeInput,ref:Pick<StoryReference,'kind'|'id'>,assets:StorySourceOption[]):StoryCreativeInput {
 const c=composerContext(input,input.context?.creationMode??'original'),removed=new Set([referenceKey(ref)]);
 if(ref.kind==='brand-kit')for(const asset of assets)if(asset.brandKitId===ref.id)removed.add(referenceKey(asset.reference));
 if(ref.kind==='brand-kit'&&(c.brandKitId===ref.id||input.sources.filter(s=>s.kind==='brand-kit').length===1))for(const source of input.sources)if(source.kind==='brand-asset')removed.add(referenceKey(source));
 const sources=input.sources.filter(r=>!removed.has(referenceKey(r)));
 return {...input,sources,context:{...c,...(c.brandKitId===ref.id?{brandKitId:undefined}:{}),referenceRoles:c.referenceRoles.filter(r=>!removed.has(referenceKey(r)))}};
}
export function attachComposerSource(input:StoryCreativeInput,asset:StorySourceOption,assets:StorySourceOption[],role:ReferenceRole='reference',replace?:StoryReference):StoryCreativeInput {
 let next=input;const mode=input.context?.creationMode??'original';
 if(replace)next=removeComposerSource(next,replace,assets);
 if(asset.reference.kind==='brand-kit')for(const kit of next.sources.filter(r=>r.kind==='brand-kit'&&r.id!==asset.id))next=removeComposerSource(next,kit,assets);
 let c=composerContext(next,mode);
 if(asset.reference.kind==='brand-asset'&&asset.brandKitId!==c.brandKitId)throw Error('Choose this asset’s Brand Kit first.');
 if(next.sources.some(r=>referenceKey(r)===referenceKey(asset.reference)))return next;
 if(next.sources.length>=12||asset.mediaType==='image'&&next.sources.filter(r=>assets.find(a=>referenceKey(a.reference)===referenceKey(r))?.mediaType==='image').length>=3)throw Error('Choose up to 3 images and 12 references.');
 const inferred=asset.assetRole==='brand_model'?'character':['brand_product','product_image'].includes(asset.assetRole??'')?'product':mode==='product'&&role==='reference'&&asset.mediaType==='image'&&!next.sources.some(r=>assets.find(a=>referenceKey(a.reference)===referenceKey(r))?.mediaType==='image')?'product':role;
 c={...c,...(asset.reference.kind==='brand-kit'?{brandKitId:asset.id}:{}),referenceRoles:[...c.referenceRoles,{kind:asset.reference.kind,id:asset.id,role:inferred,...(inferred==='character'&&asset.mediaType==='image'?{characterPurposeRequired:true,characterName:'Main character'}:{})}]};
 return {...next,sources:[...next.sources,asset.reference],context:c};
}
export function primaryComposerSource(input:StoryCreativeInput,mode:CreationMode,assets:StorySourceOption[]):StorySourceOption|undefined {
 const c=composerContext(input,mode),selected=input.sources.map(ref=>assets.find(a=>referenceKey(a.reference)===referenceKey(ref))).filter((a):a is StorySourceOption=>a?.mediaType==='image');
 const role=(asset:StorySourceOption)=>c.referenceRoles.find(r=>referenceKey(r)===referenceKey(asset.reference))?.role??'reference';
 if(mode!=='product')return selected[0];
 return selected.find(a=>role(a)==='product'||['product_image','brand_product'].includes(a.assetRole??''))??selected.find(a=>role(a)==='reference'&&a.assetRole!=='brand_model');
}
export function planningComposerInput(input:StoryCreativeInput,mode:CreationMode,assets:StorySourceOption[]=[]):StoryCreativeInput {
 const issues=characterReferenceIssues(input);if(issues.length)throw Error(issues.join(' '));
 const c=composerContext(input,mode),primary=primaryComposerSource(input,mode,assets);
 if(mode==='product'&&primary)c.referenceRoles=[...c.referenceRoles.filter(r=>referenceKey(r)!==referenceKey(primary.reference)),{kind:primary.reference.kind,id:primary.id,role:'product'}];
 return {...input,...(productionStyleSelection(input)?{productionStyle:productionStyleSelection(input)}:{}),protectedCopy:input.protectedCopy.filter(s=>s.trim()),identityConstraints:input.identityConstraints.filter(s=>s.trim()),context:{...c,originalIdea:c.originalIdea||input.idea,additionalRestrictions:c.additionalRestrictions.filter(s=>s.trim())},idea:input.idea.trim()||(mode==='product'?'Develop an original story around the selected product. Preserve its identity, packaging, branding and approved copy.':mode==='image'?'Develop an original story from the selected primary image. Describe supported visible details and plausible motion without inventing identity or claims.':'')};
}
type Draft={owner:string;at:number;input:StoryCreativeInput;assets?:StorySourceOption[]};
/** Compare the submitted form after the same normalization used for its quote. */
export function recoveredComposerInput(draft:StoryCreativeInput|undefined,submitted:StoryCreativeInput,filled:StoryCreativeInput,mode:CreationMode,assets:StorySourceOption[]=[]):StoryCreativeInput {
 return draft&&storyFingerprint(planningComposerInput(draft,mode,assets))!==storyFingerprint(submitted)?draft:filled;
}
const draftKey='nxclip.story-composer.current.v1';
function draftStorage():Storage|undefined {try{return typeof window==='undefined'?undefined:window.sessionStorage;}catch{return undefined;}}
function checkedDraft(owner:string,storage:Pick<Storage,'getItem'>|undefined):Draft|undefined {
 const d=JSON.parse(storage?.getItem(draftKey)??'null') as Draft|null;
 if(!d||d.owner!==owner||!Number.isFinite(d.at)||d.at>Date.now()+60000||Date.now()-d.at>=24*60*60*1000)return;
 const i=d.input;if(!i||!['title','idea','motionDirection','aspect','style','objective','audience'].every(k=>typeof i[k as keyof StoryCreativeInput]==='string'&&(i[k as keyof StoryCreativeInput] as string).length<=12000)||!Number.isSafeInteger(i.durationFrames)||i.durationFrames<30||!Array.isArray(i.sources)||i.sources.length>12||i.sources.some(r=>!r||!['content','brand-kit','brand-asset'].includes(r.kind)||typeof r.id!=='string'||typeof r.contentHash!=='string')||![i.protectedCopy,i.identityConstraints].every(a=>Array.isArray(a)&&a.length<=50&&a.every(s=>typeof s==='string'&&s.length<=2000)))return;
 validateComposerContext(i);return d;
}
export function readComposerDraft(owner:string,storage:Pick<Storage,'getItem'>|undefined=draftStorage()):StoryCreativeInput|undefined {
 try{const draft=checkedDraft(owner,storage);if(draft)return structuredClone(draft.input);}catch{/* Draft storage never authorizes sources or provider requests. */}
}
export function readComposerSources(owner:string,storage:Pick<Storage,'getItem'>|undefined=draftStorage()):StorySourceOption[] {
 try{const d=checkedDraft(owner,storage);return (d?.assets??[]).filter(a=>a&&typeof a.title==='string'&&a.title.length<=2000&&['image','clip','brand-kit'].includes(a.mediaType)&&(!a.mediaPath||/^\/(content|brands)\//.test(a.mediaPath))&&d?.input.sources.some(r=>referenceKey(r)===referenceKey(a.reference)&&r.contentHash===a.reference.contentHash));}catch{return [];}
}
export function saveComposerDraft(owner:string,input:StoryCreativeInput,storage:Pick<Storage,'setItem'>|undefined=draftStorage(),sources:StorySourceOption[]=[]):void {
 if(!owner)return;try{const assets=sources.filter(a=>input.sources.some(r=>referenceKey(r)===referenceKey(a.reference)));storage?.setItem(draftKey,JSON.stringify({owner,at:Date.now(),input,assets} satisfies Draft));}catch{/* The current in-memory composer is still usable. */}
}
export function clearComposerDraft(storage:Pick<Storage,'removeItem'>|undefined=draftStorage()):void {try{storage?.removeItem(draftKey);}catch{}}

export function productionStyleFromQuery(value:string|null):ProductionStyleSelection|undefined{const id=PRODUCTION_STYLE_IDS.find(id=>id===value);return id?{selectedId:id}:undefined;}
