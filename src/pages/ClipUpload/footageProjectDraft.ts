import {isClipOutputAspect,type ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
export interface FootageProjectDraft {version:1;title:string;aspect:ClipOutputAspect;sourceIds:string[]}
export function parseFootageProjectDraft(value:string|null):FootageProjectDraft|null {
  try {
    const draft=JSON.parse(value||'null');
    if(!draft||draft.version!==1||typeof draft.title!=='string'||!isClipOutputAspect(draft.aspect)||!Array.isArray(draft.sourceIds))return null;
    const sourceIds=draft.sourceIds.filter((id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id));
    return {version:1,title:draft.title.slice(0,200),aspect:draft.aspect,sourceIds:[...new Set<string>(sourceIds)].slice(0,20)};
  }catch{return null;}
}
