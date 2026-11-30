import type {ContentDto} from '@/services/apiClient';
export function animationReady(project:ContentDto|null|undefined):boolean{
 if(!project?.storageKey||['processing','generation_failed','deleted'].includes(project.status)||['queued','processing','failed','cancelled'].includes(project.renderStatus??''))return false;
 // A first animation becomes the master Draft/idle; completed describes a later polish render.
 const generatedMaster=project.renderStatus==='idle'&&['i2v','ken_burns'].includes(project.clipEditSpec?.animate?.mode??'')&&!!project.renderJobId&&project.clipEditSpec?.extras?.lastCompletedRenderJobId===project.renderJobId;
 return generatedMaster||project.renderStatus==='completed'||project.clipExportReady===true;
}
export function animationRequestQuery(previous:URLSearchParams,project:ContentDto):URLSearchParams{
 const next=new URLSearchParams(previous);next.delete('clip');next.delete('request');next.set(animationReady(project)?'clip':'request',project.id);
 if(project.clipEditSpec?.sourceContentId)next.set('asset',project.clipEditSpec.sourceContentId);
 return next;
}
