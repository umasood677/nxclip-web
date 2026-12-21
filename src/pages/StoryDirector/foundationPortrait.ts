import type {FoundationCandidate} from '@/lib/storyCore/contracts/visual-continuity';

export function foundationReferenceApproved(candidate:FoundationCandidate|undefined){
 return !!candidate?.authorityId&&candidate.established;
}
export function foundationReferenceAction(candidate:FoundationCandidate|undefined){
 return !candidate?'choose':foundationReferenceApproved(candidate)?'preview':'approve';
}

/** Available/recommended images are not a selected foundation portrait. */
export function isFoundationPortrait(candidate:FoundationCandidate){
 return !!candidate.foundationId||!!candidate.authorityId&&candidate.established;
}
export function foundationPortrait(candidates:FoundationCandidate[]){
 const available=[...candidates].reverse().filter(isFoundationPortrait);
 return available.find(candidate=>candidate.purpose==='facial_identity')??available.find(candidate=>!candidate.generated&&candidate.purpose!=='wardrobe_only');
}
