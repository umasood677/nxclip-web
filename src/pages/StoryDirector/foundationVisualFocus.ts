import type {FoundationCandidate,FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import type {FoundationFocus} from './VisualFoundationWorkspace';

export function identityRefinementFocus(subject:FoundationSubject,candidate?:FoundationCandidate):FoundationFocus{
 return {subjectId:subject.id,name:subject.name+' · Facial identity',kind:'character',shotIds:[...subject.shotIds],variation:'Facial identity reference',purpose:'facial_identity',referenceId:candidate?.reference.id};
}
export function appearanceRefinementFocus(subject:FoundationSubject,variant:FoundationSubject['variants'][number],index:number,candidate?:FoundationCandidate):FoundationFocus{
 return {subjectId:subject.id,name:subject.name+' · Appearance '+(index+1),kind:'character',shotIds:[...variant.shotIds],variation:'Appearance '+(index+1)+' · '+variant.label,purpose:'wardrobe_only',referenceId:candidate?.reference.id};
}
export function foundationRefinementGuidance(context:FoundationFocus){
 const protection=context.purpose==='facial_identity'?'Refine facial-reference guidance only. Preserve the selected facial identity and all planned costumes; replacing the source image requires an explicit reference choice.':context.purpose==='wardrobe_only'?'Refine only this appearance in its listed shots. Preserve the selected facial identity and all other appearance variants.':'Preserve all other character identities, wardrobe and approved references.';
 return 'Selected visual target: '+context.name+'. '+(context.kind==='character'?'Appearance':'Visual design')+' context: '+(context.variation??'approved subject context')+'. '+protection+(context.referenceId?' Selected source image: '+context.referenceId+'.':'');
}
