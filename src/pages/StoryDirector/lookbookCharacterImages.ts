import type {FoundationSubject} from '@/lib/storyCore/contracts/visual-continuity';
import {characterVisualSlides} from './characterVisualSlides';
import {foundationReferenceApproved} from './foundationPortrait';

/** Every prepared look is represented explicitly; suggestions never substitute for a look. */
export function lookbookCharacterImages(subjects:FoundationSubject[]){
 return subjects.filter(subject=>subject.kind==='character').flatMap(subject=>characterVisualSlides(subject).flatMap(slide=>slide.candidate?[{
  reference:slide.candidate.reference,label:subject.name,title:slide.label,approved:foundationReferenceApproved(slide.candidate),appearance:!!slide.variant,
  focus:{subjectId:subject.id,name:subject.name+' · '+slide.label,kind:'character' as const,shotIds:slide.variant?.shotIds??subject.shotIds},
 }]:[]));
}
