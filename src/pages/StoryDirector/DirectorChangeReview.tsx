import {normalizeCreativeValue} from '@/lib/storyCore/contracts/refinement-policy';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {storyFingerprint,type MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {changeText,directorChangeStale,directorChanges,recentDirectorEdits,type DirectorChange} from './storyDirectorReview';
import './directorChangeReview.css';
export function DirectorChangeReview({story,candidate,expectedBaseHash,resolved,disabled=false,onApply,onDiscard,onLocate,instruction}:{story:MasterStoryDraft;candidate:MasterStoryDraft;expectedBaseHash:string;instruction?:string;disabled?:boolean;resolved:string[];onApply:(rows:DirectorChange[])=>void;onDiscard:()=>void;onLocate:(scope:DirectorChange['scope'],id:string)=>void}){
 const [original]=useState(()=>directorChanges(story,candidate)),[validBase]=useState(()=>storyFingerprint(story)===expectedBaseHash);
 const changes=original.filter(row=>!resolved.includes(row.key));
 const concise=(value:unknown)=>{const text=changeText(value);return text.length>170?text.slice(0,167)+'…':text;};
 return <section className="sd-director-change-review" aria-label="Review Director changes"><header><h3>Proposed improvements</h3><small>{story.upstream.some(ref=>ref.kind==='story-version')?'Direction':'Story'}: {story.title} · Revision {story.version} → {candidate.version} · Proposed</small><span>{changes.length} proposed changes · review individually or apply all</span></header>{!validBase&&<p role="alert">This saved proposal belongs to an earlier story version. Request a fresh refinement before applying changes.</p>}{changes.length===0?<p>No remaining content changes. Version and reference bookkeeping are excluded.</p>:changes.map(row=><article key={row.key}><header><strong>{row.label.replace('narrative.','').replace('cinematography.','').replace('continuity.','')}</strong><button type="button" onClick={()=>onLocate(row.scope,row.targetId)}>Locate</button></header>{['sequence','timing'].includes(row.field)&&<small>Related structure and timing are reviewed together to keep the canonical timeline valid.</small>}<div className="sd-change-summary"><small>Current</small><p>{concise(row.before)}</p><small>Proposed</small><p>{concise(row.after)}</p></div><details><summary>Compare full change</summary><div className="sd-review-before"><b>Current</b><p>{changeText(row.before)}</p></div><div className="sd-review-after"><b>Suggested</b><p>{changeText(row.after)}</p></div></details><Button variant="outline" disabled={disabled||!validBase||directorChangeStale(story,row)} onClick={()=>onApply([row])}>Apply this change</Button>{directorChangeStale(story,row)&&<small>This detail changed; request a fresh suggestion.</small>}</article>)}<details hidden={!instruction}><summary>Original instruction</summary><p>{instruction}</p></details><footer><Button variant="ghost" disabled={disabled} onClick={onDiscard}>Discard remaining</Button><Button disabled={disabled||!validBase||!changes.length||changes.some(row=>directorChangeStale(story,row))} onClick={()=>onApply(changes)}>Apply all remaining ({changes.length})</Button></footer></section>;
}
function HistoryValue({value}:{value:string}){
 return <div className="sd-history-value">{value.split('\n').filter(line=>line.trim()).map((line,index)=>{const match=line.match(/^((?:Scene|Shot) \d+.*?)\s+—\s+(.*)$/)??line.match(/^((?:Scene|Shot) \d+):\s*(.*)$/);return match?<section key={index}><h4>{match[1].trim()}</h4><p>{match[2]}</p></section>:<p key={index}>{line}</p>;})}</div>;
}
export function DirectorAppliedChanges({story,scope='story',targetId=story.id,compact=false,onLocate}:{story:MasterStoryDraft;scope?:'story'|'scene'|'shot';targetId?:string;compact?:boolean;onLocate?:(scope:DirectorChange['scope'],id:string)=>void}){
 const history=recentDirectorEdits(story,scope,targetId),same=(before:string,after:string)=>normalizeCreativeValue(before)===normalizeCreativeValue(after),edits=history.filter(edit=>edit.field!=='sequence'&&!same(edit.before,edit.after)),legacy=history.filter(edit=>edit.field==='sequence'||same(edit.before,edit.after));if(!history.length)return null;
 return <details className="sd-applied-changes" open={!compact}>
  <summary>{edits.length?`Director improvements · ${edits.length} recent`:'Director history'}</summary>
  <small className="sd-history-context">{story.title} · Revision {story.version}</small>
  {edits.map(edit=><article key={edit.id}>
   <header><h4>{edit.label}</h4>{onLocate&&<button type="button" onClick={()=>onLocate(edit.scope,edit.targetId)}>Locate</button>}</header>
   <div className="sd-history-meta"><span>{edit.appliedRevision?`Revision ${edit.appliedRevision}`:'Earlier revision'} · Applied</span><time dateTime={edit.appliedAt}>{new Date(edit.appliedAt).toLocaleString()}</time></div>
   <HistoryValue value={edit.after}/>
   <details className="sd-history-comparison"><summary>Before & instruction</summary><h5>Before</h5><HistoryValue value={edit.before}/>{edit.instruction&&<><h5>Your instruction</h5><HistoryValue value={edit.instruction}/></>}</details>
  </article>)}
  {legacy.length>0&&<details className="sd-history-archive"><summary>Earlier records ({legacy.length})</summary><p>These records contain earlier summaries, rather than individual property changes.</p>{legacy.map(edit=><details key={edit.id} className="sd-history-record"><summary>{edit.label}</summary><time dateTime={edit.appliedAt}>{new Date(edit.appliedAt).toLocaleString()}</time><h5>Before</h5><HistoryValue value={edit.before}/><h5>Applied summary</h5><HistoryValue value={edit.after}/>{edit.instruction&&<details><summary>Original instruction</summary><HistoryValue value={edit.instruction}/></details>}</details>)}</details>}
 </details>;
}
