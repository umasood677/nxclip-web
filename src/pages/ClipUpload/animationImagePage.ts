import type {ContentDto} from '@/services/apiClient';
export const ANIMATION_IMAGE_PAGE_SIZE=8;
export function appendAnimationImages(existing:ContentDto[],incoming:ContentDto[]){
 const images=incoming.filter(item=>['image','meme'].includes(item.contentType)&&Boolean(item.storageKey)&&!['deleted','pending_upload','generation_failed'].includes(item.status));
 return [...new Map([...existing,...images].map(item=>[item.id,item])).values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.id.localeCompare(a.id));
}
export function assertImageCursor(cursor:string|undefined,next:string|undefined,seen:ReadonlySet<string>){
 if(next&&(next===cursor||seen.has(next)))throw Error('More images could not load. Please try again.');
}
