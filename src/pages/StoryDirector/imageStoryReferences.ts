import type {LibraryItem,LibraryQuery,LibraryStudio} from '@/services/contentLibraryApi';
import type {StoryReference} from '@/lib/storyCore/contracts/model';
import {referenceKey,type StorySourceOption} from './storyComposerContext';

export interface ImageReferenceBrowse {
 studio:LibraryStudio;search:string;media?:'image'|'video';allAssets:boolean;
 collection?:LibraryItem;directionId?:string;purpose?:LibraryQuery['referencePurpose'];brandKitId?:string;
}
export function imageReferenceQuery(state:ImageReferenceBrowse):LibraryQuery {
 const collections=['story','ad'].includes(state.studio)&&!state.collection&&!state.allAssets&&!state.search&&!state.media;
 return {studio:state.studio,view:collections?'collections':'assets',category:'all',status:'all',q:state.search,sort:'newest',mediaType:state.media,projectId:state.collection?.project?.id,
  referenceContext:'image-story',referenceBrandKitId:state.brandKitId,referenceDirectionId:state.directionId,referencePurpose:state.purpose};
}
export function imageReferenceCompatible(item:LibraryItem,brandKitId?:string):boolean {
 return item.kind==='asset'&&['image','video'].includes(item.mediaType)&&!!item.mediaPath&&!['failed','processing'].includes(item.status)&&
  (item.source?.kind==='content'||item.source?.kind==='brand-asset'&&!!brandKitId);
}
export function canAttachImageReference(item:LibraryItem):boolean{return item.mediaType==='image'&&item.referenceCompatibility?.canAttach!==false;}
/** Membership is always canonical, never tied to a visible page or gallery index. */
export function selectedImageReferences(references:StoryReference[],sources:StorySourceOption[]){
 return references.filter(ref=>ref.kind!=='brand-kit').map(ref=>({ref,source:sources.find(source=>referenceKey(source.reference)===referenceKey(ref))}));
}
export function findImageReferenceSource(item:LibraryItem,sources:StorySourceOption[],brandKitId?:string):StorySourceOption {
 if(!imageReferenceCompatible(item,brandKitId)||!canAttachImageReference(item))throw Error('Image to Story accepts JPEG or PNG image references. Clips are available for preview only.');
 const source=sources.find(value=>value.reference.id===item.source?.id&&value.reference.kind===item.source?.kind);
 if(!source||!['image','clip'].includes(source.mediaType)||source.reference.kind==='brand-asset'&&source.brandKitId!==brandKitId)throw Error('This reference is unavailable or its Brand Kit is not selected. Refresh and choose it again.');
 return source;
}
export function imageReferencePreviewKeys(keys:string[],visible:ReadonlySet<string>,enabled:boolean){return new Set(enabled?keys.filter(key=>visible.has(key)).slice(0,3):[]);}
