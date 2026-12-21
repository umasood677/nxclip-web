import type {FoundationCandidate,FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import {foundationPortrait,isFoundationPortrait} from './foundationPortrait';

export type CharacterVisualSlide={key:string;label:string;candidate?:FoundationCandidate;variant?:FoundationSubject['variants'][number];variantIndex?:number};
export function characterVisualSlides(subject:FoundationSubject):CharacterVisualSlide[]{
 const face=foundationPortrait(subject.candidates),slides:CharacterVisualSlide[]=[];
 if(face)slides.push({key:'face:'+face.key,label:'Facial reference',candidate:face});
 subject.variants.forEach((variant,variantIndex)=>{
  const candidate=[...subject.candidates].reverse().find(value=>isFoundationPortrait(value)&&value.purpose!=='facial_identity'&&(value.generated||value.purpose==='wardrobe_only')&&value.shotIds?.some(id=>variant.shotIds.includes(id)));
  if(candidate)slides.push({key:'appearance:'+variant.key+':'+candidate.key,label:'Appearance '+(variantIndex+1),candidate,variant,variantIndex});
 });
 return slides.length?slides:[{key:'face-empty',label:'Facial reference'}];
}
