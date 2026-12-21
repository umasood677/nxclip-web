import {storyboardAffectedVisuals} from '@/lib/storyCore/contracts/storyboard';
import {LoaderCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {storySpokenLines} from '@/lib/storyCore/contracts/audio-hierarchy';
import {storyFingerprint} from '@/lib/storyCore/contracts/planning';
import {resolveNarrationTiming} from '@/lib/storyCore/contracts/audio';
import {creativeFieldName,creativeTarget} from './directorPresentation';
import {creativeDiffEntries} from './creativeDiff';
import {CreativeDiffDetails} from './CreativeDiffDetails';
import {StoryEngineNotice} from './StoryEngineNotice';
import './creativeDiff.css';
import {directorChangeStale,relatedDirectorChanges,type DirectorChange} from './storyDirectorReview';
export function CreativeProposalReview({story,candidate,changes,validBase,disabled,applying,onApply,onDiscard,onLocate,error,workspace,hadChanges=false,reason}:{story:MasterStoryDraft;candidate:MasterStoryDraft;changes:DirectorChange[];validBase:boolean;disabled:boolean;applying:boolean;onApply:(rows:DirectorChange[])=>void;onDiscard:()=>void;onLocate:(scope:DirectorChange['scope'],id:string)=>void;error?:string;workspace?:StoryProductionWorkspace;hadChanges?:boolean;reason?:string}){
 if(!changes.length)return <section className="dc-proposal" aria-label="Refinement result"><header><h3>{hadChanges?'All reviewed changes applied':'No changes proposed'}</h3></header><StoryEngineNotice tone={hadChanges?'success':'info'}>{hadChanges?'The reviewed changes are in your draft. Save the story to keep them.':'The AI returned no content changes to apply. Your story is unchanged. No automatic retry was made.'}</StoryEngineNotice>{reason&&!hadChanges&&<details className="dc-unchanged-reason"><summary>AI explanation</summary><p>{reason}</p></details>}<Button variant="ghost" disabled={disabled||applying} onClick={onDiscard}>Close</Button></section>;
 const groups:DirectorChange[][]=[],used=new Set<string>();for(const row of changes){if(used.has(row.key))continue;const linked=relatedDirectorChanges(story,candidate,[row]).filter(value=>changes.some(change=>change.key===value.key));linked.forEach(value=>used.add(value.key));groups.push(linked);}
 const beforeLines=storySpokenLines(story),afterLines=storySpokenLines(candidate),changedLineIds=new Set(beforeLines.filter(line=>storyFingerprint(line)!==storyFingerprint(afterLines.find(value=>value.lineId===line.lineId)??null)).map(line=>line.lineId));
 const affectedVoices=workspace?.voiceTracks?.filter(track=>track.directionId===story.id&&track.status==='completed'&&track.audio&&changedLineIds.has(track.lineId)).length??0;
 const audioOnly=changes.every(row=>/^(audioPlan(?:\.|$)|audioIntent|narration|dialogue|soundCues|audioTransitionGuidance)/.test(row.field));
 const visualImpact=audioOnly?0:storyboardAffectedVisuals(story,candidate).filter(id=>workspace?.shots.some(shot=>shot.directionId===story.id&&shot.shotId===id&&shot.visual)).length;
 const estimate=(rows:DirectorChange[])=>{const ids=new Set(rows.map(row=>row.targetId));const lines=afterLines.filter(line=>ids.has(line.sceneId)||line.shotIds.some(id=>ids.has(id)));return lines.flatMap(line=>{try{return [`${(resolveNarrationTiming(candidate,line.lineId).estimatedSpeechMs/1000).toFixed(1)}s estimated speech`];}catch{return [];}});};
 return <section className="dc-proposal" aria-label="Review creative improvements" aria-busy={applying}><header><h3>Proposed improvements</h3><p>{changes.length} related {changes.length===1?'change':'changes'} · review before applying</p></header>
  <div className="dc-impact">{audioOnly?<p>Sound plan only. Voice generation has a separate cost review.</p>:<p>Review the affected production properties before applying.</p>}{visualImpact>0&&<p className="dc-review-needed">{visualImpact} existing {visualImpact===1?'visual is':'visuals are'} affected. Review artwork impact before replacing media.</p>}{affectedVoices>0&&<p className="dc-review-needed">{affectedVoices} saved {affectedVoices===1?'voice recording needs':'voice recordings need'} review after this change.</p>}</div>
  <footer className="dc-apply"><Button variant="ghost" disabled={disabled||applying} onClick={onDiscard}>Discard</Button><Button disabled={disabled||applying||!validBase||!changes.length||changes.some(row=>directorChangeStale(story,row))} onClick={()=>onApply(changes)}>{applying?<><LoaderCircle size={12} className="animate-spin"/>Saving…</>:`Apply all remaining (${changes.length})`}</Button></footer>
  {error&&<p className="sd-review-apply-error" role="alert">{error}</p>}{!validBase&&<p role="alert">This proposal belongs to an earlier version. Review a fresh refinement.</p>}
  {groups.map(rows=><details className="dc-proposal-group" key={rows[0].key}><summary><strong>{rows.some(row=>row.field==='narrationTiming')?'Narration and timing':creativeFieldName(rows[0].field,story)}</strong><span>{[...new Set(rows.map(row=>creativeTarget(story,row.scope,row.targetId)))].join(' · ')}</span></summary><div><CreativeDiffDetails entries={creativeDiffEntries(rows,story,candidate)} status="pending"/>{estimate(rows).length>0&&<small>{[...new Set(estimate(rows))].join(' · ')}</small>}<div className="dc-group-actions"><button type="button" disabled={disabled||applying} onClick={()=>onLocate(rows[0].scope,rows[0].targetId)}>Locate</button><Button variant="outline" disabled={disabled||applying||!validBase||rows.some(row=>directorChangeStale(story,row))} onClick={()=>onApply(rows)}>{rows.length>1?'Apply related narration changes':'Apply this change'}</Button></div></div></details>)}
 </section>;
}
