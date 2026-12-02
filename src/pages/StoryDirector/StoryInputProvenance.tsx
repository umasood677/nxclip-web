import {productionStyleLabel,productionStyleSelection} from '@/lib/storyCore/contracts/production-style';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';

/** User intent and inferred production detail remain distinguishable after development. */
export function StoryInputProvenance({story}:{story:MasterStoryDraft}){
 const input=story.input;if(!input)return null;
 const inferred=(key:'title'|'motionDirection'|'style'|'objective'|'audience')=>input.context?.inferredFields?.includes(key);
 const original=input.context?.originalIdea??input.idea,auto=!input.style.trim()||input.style.trim().toLowerCase()==='auto';
 return <details className="sd-input-provenance"><summary>Your input & developed details</summary><dl>
  <dt>Original idea · your input</dt><dd>{original||'Image or product reference only'}</dd>
  {original!==input.idea&&<><dt>Working creative idea</dt><dd>{input.idea}</dd></>}
  <dt>Title</dt><dd>{story.title}<small>{input.title&&story.title===input.title&&!inferred('title')?'Your title':'AI-developed title'}</small></dd>
  {input.motionDirection&&<><dt>Motion & visual direction · {inferred('motionDirection')?'AI-developed':'your input'}</dt><dd>{input.motionDirection}</dd></>}
  {input.objective&&<><dt>Objective · {inferred('objective')?'AI-developed':'your input'}</dt><dd>{input.objective}</dd></>}
  {input.audience&&<><dt>Audience · {inferred('audience')?'AI-developed':'your input'}</dt><dd>{input.audience}</dd></>}
  <dt>Visual production style</dt><dd>{productionStyleLabel(productionStyleSelection(story.bible.continuity),story.bible.continuity.productionMedium)}</dd><dt>Artistic theme</dt><dd>{story.bible.continuity.style}<small>{auto||inferred('style')?'AI-developed from your context':'Guided by your selected style: '+input.style}</small></dd>
  {!!input.protectedCopy.length&&<><dt>Exact wording · protected</dt><dd>{input.protectedCopy.join(' · ')}</dd></>}
  {!!input.context?.additionalRestrictions.length&&<><dt>Additional restrictions · your input</dt><dd>{input.context.additionalRestrictions.join(' · ')}</dd></>}
 </dl></details>;
}
