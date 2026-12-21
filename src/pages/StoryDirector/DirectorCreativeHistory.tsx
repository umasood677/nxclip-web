import {Check,History} from 'lucide-react';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {groupedDirectorHistory} from './directorPresentation';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {CreativeDiffDetails} from './CreativeDiffDetails';
import {historyCreativeDiff,currentCreativeImpact} from './creativeDiff';
import './creativeDiff.css';
export function DirectorCreativeHistory({story,workspace}:{story:MasterStoryDraft;workspace?:StoryProductionWorkspace}){
 const groups=groupedDirectorHistory(story),latest=groups[0];if(!latest)return null;
 const details=(group:typeof latest)=><><CreativeDiffDetails entries={historyCreativeDiff(group.changes,story)} status="applied" impact={group===latest?currentCreativeImpact(story,group.changes,workspace):[]}/><small>Revision {group.latest.appliedRevision??story.version} · {new Date(group.latest.appliedAt).toLocaleString()}</small></>;
 return <section className="dc-improvements" aria-label="Creative improvement history"><header><h3>Latest improvement</h3><span><Check size={11}/>Applied</span></header><article className="dc-latest"><strong>{latest.title}</strong><p>{latest.target}</p><small>{latest.changes.length} related {latest.changes.length===1?'change':'changes'} saved</small><details><summary>View changes</summary>{details(latest)}</details></article><details className="dc-history"><summary><History size={12}/>Improvement history <span>{groups.length} recent</span></summary>{groups.map(group=><details key={group.key}><summary><strong>{group.title}</strong><small>{group.target}</small></summary>{details(group)}</details>)}</details></section>;
}
