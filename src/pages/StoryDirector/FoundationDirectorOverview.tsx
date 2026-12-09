import {useState} from 'react';
import {ArrowRight,Sparkles,UserRound} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {foundationPreparation} from '@/lib/storyCore/contracts/visual-continuity';
import type {FoundationFocus} from './VisualFoundationWorkspace';

/** Navigation into existing reference preparation and scoped Director flows; never executes AI. */
export function FoundationDirectorOverview({direction,board,disabled,onReview,onPrepare,onRefine}:{direction:MasterStoryDraft;board:StoryProductionWorkspace;disabled:boolean;onReview:()=>void;onPrepare:()=>void;onRefine:(focus:FoundationFocus)=>void}){
 const plan=foundationPreparation(direction,board),characters=plan.subjects.filter(s=>s.kind==='character');
 const [selected,setSelected]=useState(characters[0]?.id??'');
 const character=characters.find(c=>c.id===selected)??characters[0];
 return <section className="vf-director-overview" aria-label="Visual Foundation assistant"><header><h3>Visual Foundation</h3><p>Manage reusable references here. Refine a character from its Cast card to change its appearance guidance.</p></header><div className="vf-director-reference-actions"><Button size="sm" variant="outline" onClick={onReview}><UserRound size={13}/>{characters.length?'Review cast & references':'Review references'}<ArrowRight size={12}/></Button><Button size="sm" variant="outline" disabled={disabled} onClick={onPrepare}><Sparkles size={13}/>Prepare references</Button><small>Reviews existing artwork first. Missing reference images require cost approval and visual review.</small></div>{character&&<div className="vf-director-character-entry"><label>Character<select aria-label="Foundation character target" value={character.id} onChange={e=>setSelected(e.target.value)}>{characters.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><Button className="sd-refine-action" size="sm" variant="outline" disabled={disabled||!character.shotIds.length} onClick={()=>onRefine({subjectId:character.id,name:character.name,kind:'character',shotIds:character.shotIds})}><Sparkles size={13}/>Refine appearance</Button><small>Uses this character’s {character.shotIds.length} applicable {character.shotIds.length===1?'shot':'shots'}. Review the estimate, then apply the proposed changes.</small></div>}</section>;
}
