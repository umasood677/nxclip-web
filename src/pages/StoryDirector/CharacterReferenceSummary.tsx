import {CHARACTER_REFERENCE_PURPOSES,characterReferenceConstraints} from '@/lib/storyCore/contracts/character-reference';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
export function CharacterReferenceSummary({story}:{story:MasterStoryDraft}){
 const references=characterReferenceConstraints(story.input,story.bible.characters);if(!references.length)return null;
 return <div className="sd-character-reference-summary"><h4>Character reference constraints</h4>{references.map(ref=><div key={ref.kind+ref.assetId}><strong>{ref.characterName} · {CHARACTER_REFERENCE_PURPOSES.find(p=>p.id===ref.purpose)?.label??'Purpose unspecified (existing reference)'}</strong><p>{ref.preserve}</p></div>)}<h4>Established wardrobe continuity</h4><p>{story.bible.continuity.wardrobe}</p></div>;
}
