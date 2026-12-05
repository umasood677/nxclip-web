import {CHARACTER_REFERENCE_PURPOSES,characterReferenceConstraints} from '@/lib/storyCore/contracts/character-reference';
import {storyVisualTreatment,representativeConceptMoment} from '@/lib/storyCore/contracts/visual-treatment';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
const normalized=(text:string)=>text.trim().replace(/\s+/g,' ').toLowerCase();
/** Legacy cards can reuse a saved treatment without rewriting or regenerating their approved documents. */
export function directionCardSummary(direction:MasterStoryDraft,directions:MasterStoryDraft[]):string{
 const repeated=directions.filter(doc=>normalized(doc.narrative.concept)===normalized(direction.narrative.concept)).length>1;
 const text=(repeated?direction.narrative.treatment:direction.narrative.concept).trim().replace(/\s+/g,' ');
 if(text.length<=240)return text;
 return text.slice(0,237).replace(/\s+\S*$/,'')+'â€¦';
}

/** Categories come from saved typed execution, never from relabeling every on-screen action as acting. */
export function directionProductionDetails(direction:MasterStoryDraft):Array<[string,string]>{
 const unique=(values:(string|undefined)[])=>[...new Set(values.map(value=>value?.trim().replace(/\s+/g,' ')??'').filter(Boolean))].join(' Â· '),treatment=storyVisualTreatment(direction),moment=representativeConceptMoment(direction);
 return ([
 ['Creative rationale',direction.narrative.treatment],['Emotional objective',direction.narrative.emotion],
 ['Character reference purposes',characterReferenceConstraints(direction.input,direction.bible.characters).map(ref=>ref.characterName+' · '+(CHARACTER_REFERENCE_PURPOSES.find(p=>p.id===ref.purpose)?.label??'Existing purpose unspecified')+': '+ref.preserve).join(' · ')],['Wardrobe continuity',direction.bible.continuity.wardrobe],
 ['Character performance',unique([...direction.scenes.map(scene=>scene.emotion),...direction.shots.filter(shot=>shot.characters.length>0).map(shot=>shot.cinematography.action)])],
 ['Environment presentation',unique(direction.scenes.map(scene=>scene.environment))],
 ['Environmental action',unique(direction.shots.map(shot=>shot.cinematography.environmentAction))],
 ['On-screen action',unique(direction.shots.filter(shot=>!shot.characters.length&&!shot.cinematography.environmentAction).map(shot=>shot.cinematography.action))],
 ['Story genre',direction.bible.continuity.genre],['Artistic theme',direction.bible.continuity.artisticTheme??direction.bible.continuity.style],['Production medium',treatment.productionMedium],['Character appearance',treatment.characterRendering],['Environment rendering',treatment.environmentRendering],
 ['Visual restrictions',unique([...treatment.continuityConstraints,...treatment.visualRestrictions,...direction.shots.flatMap(shot=>shot.production.restrictions)])||'No additional visual exclusions.'],
 ['Lighting design',direction.bible.continuity.lighting],['Color treatment',direction.bible.continuity.palette],
 ['Cinematography & composition',unique(direction.shots.map(shot=>[shot.cinematography.framing,shot.cinematography.angle,shot.cinematography.camera].join(' / ')))],
 ['Motion choreography',unique(direction.shots.map(shot=>shot.cinematography.motion))],['Editing rhythm',direction.narrative.pacing],['Transitions',unique(direction.scenes.map(scene=>scene.transitionIntent))],['Audio direction',unique(direction.scenes.map(scene=>scene.audioIntent))],
 ['Concept moment',moment.shot.title+' Â· '+moment.rationale]
 ] as Array<[string,string|undefined]>).filter((row):row is [string,string]=>!!row[1]?.trim());
}
